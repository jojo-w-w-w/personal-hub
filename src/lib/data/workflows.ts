"use client";

import type { Workflow, WorkflowInput } from "@/lib/types";
import { readonlyClient, authed, toDataError, unwrap } from "./client";

const TABLE = "workflows";

/** 访客可见：公开工具箱条目。 */
export async function listPublicWorkflows(): Promise<Workflow[]> {
  const supabase = readonlyClient();
  if (!supabase) return [];
  const { data, error } = await supabase
    .from(TABLE)
    .select("*")
    .eq("is_public", true)
    .order("updated_at", { ascending: false });
  return unwrap(data as Workflow[] | null, error, "读取工具失败");
}

export async function listMyWorkflows(): Promise<Workflow[]> {
  const { supabase, userId } = await authed();
  const { data, error } = await supabase
    .from(TABLE)
    .select("*")
    .eq("owner_id", userId)
    .order("updated_at", { ascending: false });
  return unwrap(data as Workflow[] | null, error, "读取工具失败");
}

export async function createWorkflow(input: WorkflowInput): Promise<Workflow> {
  const { supabase, userId } = await authed();
  const { data, error } = await supabase
    .from(TABLE)
    .insert({ ...input, owner_id: userId })
    .select("*")
    .single();
  return unwrap(data as Workflow | null, error, "新建工具失败");
}

export async function updateWorkflow(id: string, patch: Partial<WorkflowInput>): Promise<Workflow> {
  const { supabase, userId } = await authed();
  const { data, error } = await supabase
    .from(TABLE)
    .update(patch)
    .eq("id", id)
    .eq("owner_id", userId)
    .select("*")
    .single();
  return unwrap(data as Workflow | null, error, "保存工具失败");
}

export async function deleteWorkflow(id: string): Promise<void> {
  const { supabase, userId } = await authed();
  const { error } = await supabase.from(TABLE).delete().eq("id", id).eq("owner_id", userId);
  if (error) throw toDataError(error, "删除工具失败");
}
