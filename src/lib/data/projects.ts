"use client";

import type { Project, ProjectInput } from "@/lib/types";
import { readonlyClient, authed, toDataError, unwrap } from "./client";

const TABLE = "projects";

export async function listProjects(): Promise<Project[]> {
  const supabase = readonlyClient();
  if (!supabase) return [];
  const { data, error } = await supabase
    .from(TABLE)
    .select("*")
    .order("featured", { ascending: false })
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: false });
  return unwrap(data as Project[] | null, error, "读取作品失败");
}

export async function createProject(input: ProjectInput): Promise<Project> {
  const { supabase, userId } = await authed();
  const { data, error } = await supabase
    .from(TABLE)
    .insert({ ...input, owner_id: userId })
    .select("*")
    .single();
  return unwrap(data as Project | null, error, "新建作品失败");
}

export async function updateProject(id: string, patch: Partial<ProjectInput>): Promise<Project> {
  const { supabase, userId } = await authed();
  const { data, error } = await supabase
    .from(TABLE)
    .update(patch)
    .eq("id", id)
    .eq("owner_id", userId)
    .select("*")
    .single();
  return unwrap(data as Project | null, error, "保存作品失败");
}

export async function deleteProject(id: string): Promise<void> {
  const { supabase, userId } = await authed();
  const { error } = await supabase.from(TABLE).delete().eq("id", id).eq("owner_id", userId);
  if (error) throw toDataError(error, "删除作品失败");
}
