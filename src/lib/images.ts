"use client";

/**
 * 图片处理：把用户选/贴/拖进来的图片压缩成可内嵌的 data URL。
 *
 * 为什么默认内嵌而不是直传对象存储：
 *  - 个人站点单张图几万到几十万字节，内嵌后文章 Markdown 自带图片，导出 .md / .doc 直接可用；
 *  - 不依赖用户先建 Storage bucket 与策略，开箱即用。
 * 配了 NEXT_PUBLIC_IMAGE_BUCKET 时优先上传到 Supabase Storage，失败自动回退内嵌。
 */

export interface PreparedImage {
  /** 可直接塞进 Markdown 的 data URL（image/webp 或 image/jpeg） */
  dataUrl: string;
  mime: string;
  width: number;
  height: number;
  /** 压缩后字节数 */
  bytes: number;
  /** 原始字节数 */
  originalBytes: number;
  /** 安全文件名（不含扩展名） */
  name: string;
  /** 压缩后仍然偏大（内嵌会拖慢同步） */
  oversize: boolean;
}

/** 单张原图上限，超过直接拒绝，免得浏览器卡死 */
export const MAX_SOURCE_BYTES = 20 * 1024 * 1024;
/** 长边上限 */
const MAX_EDGE = 1440;
/** 短边下限，再小就不压缩了 */
const MIN_EDGE = 520;
/** 目标字节数 */
const TARGET_BYTES = 300 * 1024;
/** 超过这个尺寸就提示用户 */
const WARN_BYTES = 900 * 1024;

const QUALITIES = [0.86, 0.74, 0.62];
const EDGE_STEPS = 6;

function canvasToBlob(
  canvas: HTMLCanvasElement,
  mime: string,
  quality: number,
): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), mime, quality);
  });
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ""));
    reader.onerror = () => reject(reader.error ?? new Error("读取图片失败"));
    reader.readAsDataURL(blob);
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
      return {
        width: bitmap.width,
        height: bitmap.height,
        source: bitmap,
        done: () => bitmap.close(),
      };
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
  return {
    width: image.naturalWidth,
    height: image.naturalHeight,
    source: image,
    done: () => URL.revokeObjectURL(url),
  };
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
 * 压缩单张图片。失败时抛错，由调用方提示。
 */
export async function prepareImage(file: File): Promise<PreparedImage> {
  if (!file.type.startsWith("image/")) {
    throw new Error(`${file.name || "这个文件"} 不是图片`);
  }
  if (file.size > MAX_SOURCE_BYTES) {
    throw new Error(
      `${file.name || "这张图"} 有 ${(file.size / 1024 / 1024).toFixed(1)}MB，请先压到 20MB 以内`,
    );
  }

  const decoded = await decode(file);
  const longest = Math.max(decoded.width, decoded.height) || 1;
  // 超长截图（长宽比 > 1.8）按宽度缩放，否则整张压成长条看不清正文
  const isTall = decoded.height > decoded.width * 1.8;
  const basis = isTall ? Math.max(1, decoded.width) : longest;
  let edge = Math.min(isTall ? 1100 : MAX_EDGE, basis);

  let best: { blob: Blob; dataUrl: string; width: number; height: number } | null = null;
  const mime: "image/webp" | "image/jpeg" = canvasSupportsWebp() ? "image/webp" : "image/jpeg";
  const opaque = mime === "image/jpeg";

  try {
    for (let step = 0; step < EDGE_STEPS; step += 1) {
      const scale = Math.min(1, edge / basis);
      const width = Math.max(1, Math.round(decoded.width * scale));
      const height = Math.max(1, Math.round(decoded.height * scale));
      const canvas = draw(decoded.source, width, height, opaque);

      let smallest: { blob: Blob; dataUrl: string } | null = null;
      for (const quality of QUALITIES) {
        const blob = await canvasToBlob(canvas, mime, quality);
        if (!blob) continue;
        if (!smallest || blob.size < smallest.blob.size) {
          smallest = { blob, dataUrl: await blobToDataUrl(blob) };
        }
        if (blob.size <= TARGET_BYTES) break;
      }
      if (smallest) {
        best = { ...smallest, width, height };
        if (smallest.blob.size <= TARGET_BYTES) break;
      }
      const next = Math.round(edge * 0.78);
      if (next < MIN_EDGE) break;
      edge = next;
    }
  } finally {
    decoded.done();
  }

  if (!best) throw new Error("图片压缩失败，换一张试试");

  return {
    dataUrl: best.dataUrl,
    mime,
    width: best.width,
    height: best.height,
    bytes: best.blob.size,
    originalBytes: file.size,
    name: `${safeName(file.name || "image")}-${Date.now().toString(36)}`,
    oversize: best.blob.size > WARN_BYTES,
  };
}

/**
 * 有对象存储就上传并返回公开地址，否则返回 null（调用方回退 data URL）。
 * 只读 env，不在模块顶层访问 window。
 */
export async function uploadPreparedImage(image: PreparedImage): Promise<string | null> {
  const bucket = process.env.NEXT_PUBLIC_IMAGE_BUCKET;
  if (!bucket) return null;
  try {
    const { getSupabaseBrowserClient } = await import("@/lib/supabase/client");
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return null;
    const blob = await (await fetch(image.dataUrl)).blob();
    const day = new Date().toISOString().slice(0, 10);
    const path = `${day}/${image.name}`;
    const { error } = await supabase.storage.from(bucket).upload(path, blob, {
      contentType: image.mime,
      cacheControl: "31536000",
      upsert: false,
    });
    if (error) return null;
    return supabase.storage.from(bucket).getPublicUrl(path).data.publicUrl ?? null;
  } catch {
    return null;
  }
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
