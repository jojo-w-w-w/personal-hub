import https from "node:https";
import { NextResponse } from "next/server";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import { SUPABASE_URL, isSupabaseConfigured } from "@/lib/supabase/config";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** 图片桶：公开读，写入只走本路由（service_role 绕过 RLS，无需建策略） */
const BUCKET = (process.env.IMAGE_BUCKET ?? "").trim() || "post-images";
/** 服务端兜底上限；客户端已压到 1.6MB 左右 */
const MAX_BYTES = 6 * 1024 * 1024;
const ALLOWED = new Set(["image/webp", "image/jpeg", "image/png", "image/gif", "image/avif"]);

const EXT: Record<string, string> = {
  "image/webp": "webp",
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/gif": "gif",
  "image/avif": "avif",
};

interface StorageReply {
  status: number;
  text: string;
}

/**
 * 直接调 Supabase Storage 的 REST 接口。
 * 不用 supabase-js 的 storage 客户端：它内部走 fetch/undici，在部分网络环境下
 * 到 /storage/v1 的连接会被重置（ECONNRESET），换成 node:https 更稳。
 */
function storageRequest(
  method: string,
  path: string,
  body?: Buffer,
  contentType?: string,
): Promise<StorageReply> {
  const base = new URL(SUPABASE_URL);
  const key = (process.env.SUPABASE_SERVICE_ROLE_KEY ?? "").trim();

  return new Promise((resolve) => {
    const headers: Record<string, string | number> = {
      apikey: key,
      Authorization: `Bearer ${key}`,
      accept: "application/json",
    };
    if (body) {
      headers["content-type"] = contentType ?? "application/json";
      headers["content-length"] = body.length;
    }

    const request = https.request(
      { host: base.hostname, port: 443, path, method, headers },
      (response) => {
        let text = "";
        response.on("data", (chunk) => {
          text += chunk;
        });
        response.on("end", () => resolve({ status: response.statusCode ?? 0, text }));
      },
    );

    request.on("error", (error) => resolve({ status: 0, text: String(error) }));
    request.setTimeout(25000, () => {
      request.destroy();
      resolve({ status: 0, text: "timeout" });
    });

    if (body) request.write(body);
    request.end();
  });
}

/** 桶只需创建一次，进程内缓存 */
let bucketReady: Promise<string | null> | null = null;

async function ensureBucket(): Promise<string | null> {
  if (!bucketReady) {
    bucketReady = (async () => {
      const list = await storageRequest("GET", "/storage/v1/bucket");
      if (list.status !== 200) return `读取存储桶列表失败（HTTP ${list.status}）`;
      if (list.text.includes(`"${BUCKET}"`)) return null;

      const create = await storageRequest(
        "POST",
        "/storage/v1/bucket",
        Buffer.from(
          JSON.stringify({ id: BUCKET, name: BUCKET, public: true, file_size_limit: MAX_BYTES }),
        ),
        "application/json",
      );
      if (create.status === 200 || create.status === 201) return null;
      if (/already exists|duplicate/i.test(create.text)) return null;
      return `创建存储桶失败（HTTP ${create.status}）：${create.text.slice(0, 160)}`;
    })().catch((error) => {
      bucketReady = null;
      return `存储桶初始化异常：${String(error).slice(0, 160)}`;
    });
  }
  return bucketReady;
}

function stamp(): string {
  const now = new Date();
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${now.getUTCFullYear()}-${pad(now.getUTCMonth() + 1)}-${pad(now.getUTCDate())}`;
}

function randomId(): string {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
}

export async function POST(request: Request) {
  if (!isSupabaseConfigured) {
    return NextResponse.json(
      {
        error:
          "还没配置 Supabase：请填 NEXT_PUBLIC_SUPABASE_URL 与 NEXT_PUBLIC_SUPABASE_ANON_KEY",
      },
      { status: 503 },
    );
  }
  if ((process.env.SUPABASE_SERVICE_ROLE_KEY ?? "").trim().length < 20) {
    return NextResponse.json(
      {
        error:
          "服务端缺少 SUPABASE_SERVICE_ROLE_KEY，无法写入存储桶。请在 Vercel 环境变量里补上后重新部署。",
      },
      { status: 503 },
    );
  }

  // 必须是登录用户，避免公开接口被当成免费图床
  let userId: string | null = null;
  try {
    const supabase = await createSupabaseServerClient();
    const { data } = await supabase.auth.getUser();
    userId = data.user?.id ?? null;
  } catch {
    userId = null;
  }
  if (!userId) {
    return NextResponse.json({ error: "请先登录再上传图片" }, { status: 401 });
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json(
      { error: "没收到图片（请求体不是 multipart/form-data）" },
      { status: 400 },
    );
  }

  const file = form.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return NextResponse.json({ error: "没有收到图片文件" }, { status: 400 });
  }
  if (file.size > MAX_BYTES) {
    return NextResponse.json(
      { error: `图片 ${(file.size / 1024 / 1024).toFixed(1)}MB，超过 6MB 上限` },
      { status: 413 },
    );
  }

  const mime = (file.type || "image/webp").toLowerCase();
  if (!ALLOWED.has(mime)) {
    return NextResponse.json({ error: `不支持 ${mime} 格式` }, { status: 415 });
  }

  const bucketError = await ensureBucket();
  if (bucketError) {
    return NextResponse.json({ error: bucketError }, { status: 500 });
  }

  const ext = EXT[mime] ?? "webp";
  const safeName =
    (file.name || "image")
      .replace(/\.[^.]+$/, "")
      .replace(/[^\w-]+/g, "-")
      .slice(0, 40) || "image";
  const objectPath = `${stamp()}/${randomId()}-${safeName}.${ext}`;

  const bytes = Buffer.from(await file.arrayBuffer());
  const upload = await storageRequest(
    "POST",
    `/storage/v1/object/${BUCKET}/${objectPath}`,
    bytes,
    mime,
  );

  if (upload.status !== 200 && upload.status !== 201) {
    return NextResponse.json(
      { error: `上传失败（HTTP ${upload.status}）：${upload.text.slice(0, 160)}` },
      { status: 500 },
    );
  }

  return NextResponse.json({
    url: `${SUPABASE_URL}/storage/v1/object/public/${BUCKET}/${objectPath}`,
    path: objectPath,
    bucket: BUCKET,
    bytes: file.size,
  });
}
