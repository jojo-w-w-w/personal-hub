"use client";

/**
 * 图片处理：浏览器里压缩 → POST 到 /api/upload → 拿到公开 URL 再插进 Markdown。
 *
 * 为什么不把 base64 塞进正文：一屏 base64 没法阅读、每次保存都拖着几百 KB、
 * 多端同步和搜索都会被拖慢。所以正文里只留短 URL，原图存在 Supabase Storage。
 */

export interface PreparedImage {
  /** 压缩后的二进制，直接 POST */
  blob: Blob;
  mime: string;
  width: number;
  height: number;
  /** 压缩后字节数 */
  bytes: number;
  /** 原始字节数 */
  originalBytes: number;
  /** 安全文件名（含扩展名） */
  fileName: string;
}

/** 单张原图上限，超过直接拒绝，免得浏览器卡死 */
export const MAX_SOURCE_BYTES = 25 * 1024 * 1024;
/** 原图长边上限：截图文字要清楚，2000px 起步 */
const MAX_EDGE = 2000;
/** 短边下限，再小就不缩了 */
const MIN_EDGE = 900;
/** 超长截图按宽度缩放时的宽度 */
const TALL_WIDTH = 1400;
/** 服务端单文件上限 6MB，这里压到 1.6MB 以内保险 */
const TARGET_BYTES = 1.6 * 1024 * 1024;

const QUALITIES = [0.94, 0.88, 0.8];
const EDGE_STEPS = 5;

function canvasToBlob(canvas: HTMLCanvasElement, mime: string, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), mime, quality);
  });
}

function safeName(input: string): string {
  const base = input
    .replace(/\.[^.]+$/, "")
    .replace(/[\\/:*?"<>|\s]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40);
  return base || "image";
}

/** 优先 WebP（体积小、支持透明），不支持时退 JPEG（需铺白底） */
function canvasSupportsWebp(): boolean {
  try {
    const probe = document.createElement("canvas");
    probe.width = 1;
    probe.height = 1;
    return probe.toDataURL("image/webp").startsWith("data:image/webp");
  } catch {
    return false;
  }
}

async function decode(
  file: File,
): Promise<{ width: number; height: number; source: CanvasImageSource; done: () => void }> {
  if (typeof createImageBitmap === "function") {
    try {
      const bitmap = await createImageBitmap(file);
      return { width: bitmap.width, height: bitmap.height, source: bitmap, done: () => bitmap.close() };
    } catch {
      // 某些浏览器对 HEIC / SVG 不支持，走 <img> 兜底
    }
  }
  const url = URL.createObjectURL(file);
  const image = await new Promise<HTMLImageElement>((resolve, reject) => {
    const element = new Image();
    element.onload = () => resolve(element);
    element.onerror = () => reject(new Error("无法解码这张图片"));
    element.src = url;
  });
  return { width: image.naturalWidth, height: image.naturalHeight, source: image, done: () => URL.revokeObjectURL(url) };
}

function draw(
  source: CanvasImageSource,
  width: number,
  height: number,
  opaque: boolean,
): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  const context = canvas.getContext("2d");
  if (!context) throw new Error("浏览器不支持 Canvas 绘图");
  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = "high";
  if (opaque) {
    // JPEG 没有透明通道，铺白底避免黑块
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, canvas.width, canvas.height);
  }
  context.drawImage(source, 0, 0, canvas.width, canvas.height);
  return canvas;
}

/**
 * 压缩单张图片。尽量保住清晰度：先降画质，再缩尺寸。
 */
export async function prepareImage(file: File): Promise<PreparedImage> {
  if (!file.type.startsWith("image/")) {
    throw new Error(`${file.name || "这个文件"} 不是图片`);
  }
  if (file.size > MAX_SOURCE_BYTES) {
    throw new Error(
      `${file.name || "这张图"} 有 ${(file.size / 1024 / 1024).toFixed(1)}MB，请先压到 25MB 以内`,
    );
  }

  const decoded = await decode(file);
  const longest = Math.max(decoded.width, decoded.height) || 1;

  // 小图、动图直接原样上传：二次编码只会更糊，GIF 还会丢掉动画帧
  const keepOriginal =
    file.type === "image/gif" || (longest <= MAX_EDGE && file.size <= 700 * 1024);
  if (keepOriginal) {
    decoded.done();
    return {
      blob: file,
      mime: file.type || "image/png",
      width: decoded.width,
      height: decoded.height,
      bytes: file.size,
      originalBytes: file.size,
      fileName: `${safeName(file.name || "image")}-${Date.now().toString(36)}.${file.type === "image/gif" ? "gif" : file.type === "image/png" ? "png" : "jpg"}`,
    };
  }
  // 超长截图（长宽比 > 1.8）按宽度缩放，否则整张压成长条看不清正文
  const isTall = decoded.height > decoded.width * 1.8;
  const basis = isTall ? Math.max(1, decoded.width) : longest;
  let edge = Math.min(isTall ? TALL_WIDTH : MAX_EDGE, basis);

  const mime = canvasSupportsWebp() ? "image/webp" : "image/jpeg";
  const opaque = mime === "image/jpeg";
  let best: { blob: Blob; width: number; height: number } | null = null;

  try {
    for (let step = 0; step < EDGE_STEPS; step += 1) {
      const scale = Math.min(1, edge / basis);
      const width = Math.max(1, Math.round(decoded.width * scale));
      const height = Math.max(1, Math.round(decoded.height * scale));
      const canvas = draw(decoded.source, width, height, opaque);

      let smallest: Blob | null = null;
      for (const quality of QUALITIES) {
        const blob = await canvasToBlob(canvas, mime, quality);
        if (!blob) continue;
        if (!smallest || blob.size < smallest.size) smallest = blob;
        if (blob.size <= TARGET_BYTES) break;
      }
      if (smallest) {
        best = { blob: smallest, width, height };
        if (smallest.size <= TARGET_BYTES) break;
      }
      // 原图本来就小于目标尺寸时不必再缩
      if (scale === 1 && (!smallest || smallest.size <= TARGET_BYTES * 1.2)) break;
      const next = Math.round(edge * 0.8);
      if (next < MIN_EDGE) break;
      edge = next;
    }
  } finally {
    decoded.done();
  }

  if (!best) throw new Error("图片压缩失败，换一张试试");

  const ext = mime === "image/webp" ? "webp" : "jpg";
  return {
    blob: best.blob,
    mime,
    width: best.width,
    height: best.height,
    bytes: best.blob.size,
    originalBytes: file.size,
    fileName: `${safeName(file.name || "image")}-${Date.now().toString(36)}.${ext}`,
  };
}

/** 上传到 Supabase Storage（服务端用 service_role 写入，桶自动创建） */
export async function uploadPreparedImage(image: PreparedImage): Promise<string> {
  const form = new FormData();
  form.append("file", image.blob, image.fileName);

  const response = await fetch("/api/upload", { method: "POST", body: form });
  const payload = (await response.json().catch(() => null)) as { url?: string; error?: string } | null;

  if (!response.ok || !payload?.url) {
    throw new Error(payload?.error || `图片上传失败（HTTP ${response.status}）`);
  }
  return payload.url;
}

/** 生成 Markdown 图片片段 */
export function markdownForImage(url: string, alt: string): string {
  const label = alt.replace(/[[\]]/g, "").trim() || "图片";
  return `![${label}](${url})`;
}

/** 人类可读的体积 */
export function humanBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes}B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)}KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)}MB`;
}
