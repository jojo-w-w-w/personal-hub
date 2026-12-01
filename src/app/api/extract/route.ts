import { NextResponse } from "next/server";
import { z } from "zod";

import { parseQuickInput } from "@/lib/parse/quick-parse";
import { HUB_OFFSET_LABEL, nowForPrompt } from "@/lib/timezone";
import type { TaskDraft, TaskPriority } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const requestSchema = z.object({
  text: z.string().trim().min(1, "文本不能为空").max(4000, "文本过长（上限 4000 字）"),
});

const llmTaskSchema = z.object({
  title: z.string().trim().min(1).max(200),
  due_at: z.string().nullable().optional(),
  priority: z.enum(["low", "normal", "high"]).nullable().optional(),
  tags: z.array(z.string()).max(8).optional(),
});

const llmPayloadSchema = z.object({
  tasks: z.array(llmTaskSchema).max(20),
});

const LLM_BASE_URL = (process.env.LLM_BASE_URL ?? "https://api.openai.com/v1").replace(/\/$/, "");
const LLM_MODEL = process.env.LLM_MODEL ?? "gpt-4o-mini";
const LLM_API_KEY = (process.env.LLM_API_KEY ?? "").trim();

const SYSTEM_PROMPT = `你是中文个人待办解析器。把用户的一段通知或速记拆成若干条任务。
要求：
1. 只输出 JSON，不要解释，格式：{"tasks":[{"title":"…","due_at":"ISO8601 或 null","priority":"low|normal|high","tags":["…"]}]}
2. 用户身处中国，所有时间一律按北京时间（Asia/Shanghai，固定 UTC+8）理解；due_at 必须带时区偏移，形如 2026-12-02T19:00:00+08:00，禁止输出不带时区的裸时间。
3. 明确是"今晚 22:00""明天下午 3 点""本周五""3 天后"这类相对说法时，务必基于下面给出的北京时间换算成绝对时间。
4. 没提到的时间就填 null；没提到优先级用 normal。
5. 一条任务只保留动作与对象，去掉"提醒我""记得"等口头语。`;

interface NormalizedResult {
  mode: "llm" | "local";
  drafts: TaskDraft[];
  model?: string;
}

/**
 * 把大模型返回的时间归一化成 UTC ISO 字符串。
 * 关键：不带时区的裸时间（如 2026-12-02T19:00:00）必须按东八区解释，
 * 否则在 Vercel（UTC+0）的运行时会被当成 UTC 19:00，北京时间就错成次日 03:00。
 */
function normalizeDue(value: string | null | undefined): string | null {
  if (!value) return null;
  const raw = value.trim();
  if (!raw) return null;

  const hasZone = /(?:[zZ]|[+-]\d{2}:?\d{2})$/.test(raw);
  const candidate = hasZone
    ? raw
    : `${raw}${HUB_OFFSET_LABEL}`;

  const date = new Date(candidate);
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString();
}

function localFallback(text: string): NormalizedResult {
  const { drafts } = parseQuickInput(text);
  return { mode: "local", drafts };
}

async function callLlm(text: string, nowIso: string): Promise<NormalizedResult | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12_000);
  try {
    const response = await fetch(`${LLM_BASE_URL}/chat/completions`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${LLM_API_KEY}`,
      },
      body: JSON.stringify({
        model: LLM_MODEL,
        temperature: 0.1,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: `${SYSTEM_PROMPT}\n当前时间：${nowIso}` },
          { role: "user", content: text },
        ],
      }),
      signal: controller.signal,
    });

    if (!response.ok) return null;
    const payload = (await response.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const raw = payload.choices?.[0]?.message?.content;
    if (!raw) return null;

    const parsed = llmPayloadSchema.safeParse(JSON.parse(raw.replace(/^```json|```$/g, "").trim()));
    if (!parsed.success) return null;

    const drafts: TaskDraft[] = parsed.data.tasks.map((task) => ({
      title: task.title,
      due_at: normalizeDue(task.due_at),
      priority: (task.priority ?? "normal") as TaskPriority,
      tags: (task.tags ?? []).map((tag) => tag.replace(/^#/, "")),
      notes: null,
    }));

    if (drafts.length === 0) return null;
    return { mode: "llm", drafts, model: LLM_MODEL };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/** GET 用于前端探测当前解析模式 */
export async function GET() {
  return NextResponse.json({
    mode: LLM_API_KEY ? "llm" : "local",
    model: LLM_API_KEY ? LLM_MODEL : null,
  });
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "请求体必须是 JSON" }, { status: 400 });
  }

  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "参数不合法" },
      { status: 400 },
    );
  }

  const text = parsed.data.text;
  const nowIso = nowForPrompt(new Date());

  if (LLM_API_KEY) {
    const llm = await callLlm(text, nowIso);
    if (llm) return NextResponse.json(llm);
  }

  return NextResponse.json(localFallback(text));
}
