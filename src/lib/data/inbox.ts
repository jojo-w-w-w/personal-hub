"use client";

import type { InboxLog, TaskDraft, TaskSource } from "@/lib/types";
import { authed, toDataError, unwrap } from "./client";

const TABLE = "inbox_logs";

export async function listInboxLogs(limit = 12): Promise<InboxLog[]> {
  const { supabase, userId } = await authed();
  const { data, error } = await supabase
    .from(TABLE)
    .select("*")
    .eq("owner_id", userId)
    .order("created_at", { ascending: false })
    .limit(limit);
  return unwrap(data as InboxLog[] | null, error, "读取收集箱日志失败");
}

/** 浏览器端（AI 收集箱本地解析）也留一条日志，数据源弹窗里能看到完整链路。 */
export async function logInbox(input: {
  source: TaskSource;
  raw_text: string;
  parsed: TaskDraft[];
  task_ids: string[];
  status?: "ok" | "error";
  error?: string | null;
}): Promise<void> {
  const { supabase, userId } = await authed();
  const { error } = await supabase.from(TABLE).insert({
    owner_id: userId,
    source: input.source,
    raw_text: input.raw_text,
    parsed: input.parsed,
    task_ids: input.task_ids,
    status: input.status ?? "ok",
    error: input.error ?? null,
  });
  if (error) throw toDataError(error, "写入收集箱日志失败");
}
