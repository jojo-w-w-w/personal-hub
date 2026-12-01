"use client";

import type { Task, TaskDraft, TaskInput } from "@/lib/types";
import { DataError, authed, toDataError, unwrap } from "./client";

const TABLE = "tasks";

export async function listTasks(): Promise<Task[]> {
  const { supabase, userId } = await authed();
  const { data, error } = await supabase
    .from(TABLE)
    .select("*")
    .eq("owner_id", userId)
    .order("due_at", { ascending: true, nullsFirst: false })
    .order("created_at", { ascending: false });
  return unwrap(data as Task[] | null, error, "读取待办失败");
}

export async function createTask(input: TaskInput): Promise<Task> {
  const { supabase, userId } = await authed();
  const { data, error } = await supabase
    .from(TABLE)
    .insert({ ...input, owner_id: userId })
    .select("*")
    .single();
  return unwrap(data as Task | null, error, "新建待办失败");
}

export async function createTasks(drafts: TaskDraft[], source: TaskInput["source"] = "ai"): Promise<Task[]> {
  if (drafts.length === 0) return [];
  const { supabase, userId } = await authed();
  const rows = drafts.map((draft) => ({
    owner_id: userId,
    title: draft.title.slice(0, 200),
    notes: draft.notes ?? null,
    due_at: draft.due_at ?? null,
    priority: draft.priority ?? "normal",
    source: draft.source ?? source,
    tags: draft.tags ?? [],
    status: "todo" as const,
  }));
  const { data, error } = await supabase.from(TABLE).insert(rows).select("*");
  return unwrap(data as Task[] | null, error, "批量创建待办失败");
}

export async function updateTask(id: string, patch: Partial<TaskInput>): Promise<Task> {
  const { supabase, userId } = await authed();
  const payload: Record<string, unknown> = { ...patch };
  if (patch.status === "done") payload.completed_at = new Date().toISOString();
  if (patch.status && patch.status !== "done") payload.completed_at = null;

  const { data, error } = await supabase
    .from(TABLE)
    .update(payload)
    .eq("id", id)
    .eq("owner_id", userId)
    .select("*")
    .single();
  return unwrap(data as Task | null, error, "更新待办失败");
}

export async function deleteTask(id: string): Promise<void> {
  const { supabase, userId } = await authed();
  const { error } = await supabase.from(TABLE).delete().eq("id", id).eq("owner_id", userId);
  if (error) throw toDataError(error, "删除待办失败");
}

/** 星标 Top 3：pinned 与 sort 无关，最多 3 条由 UI 约束。 */
export async function setTaskPinned(id: string, pinned: boolean): Promise<void> {
  const { supabase, userId } = await authed();
  const { error } = await supabase.from(TABLE).update({ pinned }).eq("id", id).eq("owner_id", userId);
  if (error) throw toDataError(error, "置顶失败");
}

/** 一键导入已完成待办到复盘：返回近 N 天完成的待办。 */
export async function listRecentlyDoneTasks(days = 7): Promise<Task[]> {
  const { supabase, userId } = await authed();
  const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();
  const { data, error } = await supabase
    .from(TABLE)
    .select("*")
    .eq("owner_id", userId)
    .eq("status", "done")
    .gte("completed_at", since)
    .order("completed_at", { ascending: false });
  return unwrap(data as Task[] | null, error, "读取已完成待办失败");
}

export function assertTaskShape(task: Task | null): Task {
  if (!task) throw new DataError("待办不存在或已被删除");
  return task;
}
