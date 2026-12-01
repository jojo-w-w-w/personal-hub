import { NextResponse } from "next/server";
import { z } from "zod";

import { parseQuickInput } from "@/lib/parse/quick-parse";
import { createSupabaseAdminClient, resolveOwnerUserId } from "@/lib/supabase/admin";
import type { TaskDraft } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * 外部推送入口（飞书 / 邮箱 / QQ / n8n）。
 *
 * curl -X POST https://your-app.vercel.app/api/ingest \
 *   -H "content-type: application/json" \
 *   -H "x-ingest-secret: $INGEST_SECRET" \
 *   -d '{"text":"明天下午3点和设计师过一下首页 #产品","source":"feishu"}'
 */
const bodySchema = z.object({
  text: z.string().trim().min(1, "text 不能为空").max(4000),
  source: z.enum(["manual", "feishu", "email", "qq", "n8n", "ai"]).optional(),
  title: z.string().trim().max(200).optional(),
});

export async function POST(request: Request) {
  const expected = (process.env.INGEST_SECRET ?? "").trim();
  const provided = request.headers.get("x-ingest-secret")?.trim() ?? "";

  if (!expected) {
    return NextResponse.json(
      { error: "服务端未配置 INGEST_SECRET，请先在 .env.local 里填写" },
      { status: 503 },
    );
  }
  if (provided !== expected) {
    return NextResponse.json({ error: "x-ingest-secret 校验失败" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "请求体必须是 JSON" }, { status: 400 });
  }

  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "参数不合法" },
      { status: 400 },
    );
  }

  const admin = createSupabaseAdminClient();
  if (!admin) {
    return NextResponse.json(
      { error: "服务端缺少 NEXT_PUBLIC_SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY" },
      { status: 503 },
    );
  }

  const ownerId = await resolveOwnerUserId(admin);
  if (!ownerId) {
    return NextResponse.json(
      { error: "无法确定归属用户：请设置 OWNER_USER_ID 或先登录一次以创建 profile" },
      { status: 409 },
    );
  }

  const source = parsed.data.source ?? "n8n";
  const { drafts } = parseQuickInput(parsed.data.text);
  if (parsed.data.title && drafts.length === 0) {
    drafts.push({ title: parsed.data.title, due_at: null, priority: "normal", tags: [] });
  }

  if (drafts.length === 0) {
    return NextResponse.json({ error: "没有解析出可入库的任务" }, { status: 422 });
  }

  const rows = drafts.map((draft: TaskDraft) => ({
    owner_id: ownerId,
    title: draft.title,
    notes: draft.notes ?? null,
    status: "todo" as const,
    priority: draft.priority ?? "normal",
    due_at: draft.due_at ?? null,
    source,
    tags: draft.tags ?? [],
    pinned: false,
  }));

  const { data: inserted, error: insertError } = await admin
    .from("tasks")
    .insert(rows)
    .select("id, title, due_at, source");

  if (insertError) {
    await admin.from("inbox_logs").insert({
      owner_id: ownerId,
      source,
      raw_text: parsed.data.text,
      parsed: drafts,
      task_ids: [],
      status: "error",
      error: insertError.message,
    });
    return NextResponse.json({ error: insertError.message }, { status: 500 });
  }

  const tasks = (inserted ?? []) as Array<{ id: string; title: string; due_at: string | null }>;

  await admin.from("inbox_logs").insert({
    owner_id: ownerId,
    source,
    raw_text: parsed.data.text,
    parsed: drafts,
    task_ids: tasks.map((task) => task.id),
    status: "ok",
    error: null,
  });

  return NextResponse.json({ ok: true, created: tasks.length, tasks, drafts });
}

export async function GET() {
  return NextResponse.json({
    endpoint: "/api/ingest",
    method: "POST",
    headers: { "x-ingest-secret": "INGEST_SECRET" },
    body: { text: "明天下午3点过一下首页 #产品", source: "feishu|email|qq|n8n" },
  });
}
