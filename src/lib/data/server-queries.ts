/**
 * 服务端只读查询层。
 *
 * 为什么单独放在这里：`src/lib/data/*` 是「浏览器端数据层」（标记了 "use client"，
 * 走 createBrowserClient + Auth 会话）。Server Component 不能调用客户端模块里的函数，
 * 所以首屏数据统一用这里的函数在服务端取好，再作为 props 传给客户端组件。
 *
 * 这里只做读；写操作仍然全部走客户端数据层（带 Realtime 与乐观更新）。
 */

import type { Post, Profile, Project, Task, Workflow } from "@/lib/types";
import { createSupabaseServerClientOrNull } from "@/lib/supabase/server";

export async function getServerUser() {
  const supabase = await createSupabaseServerClientOrNull();
  if (!supabase) return null;
  const { data } = await supabase.auth.getUser();
  return data.user ?? null;
}

export async function fetchPublicProfile(): Promise<Profile | null> {
  const supabase = await createSupabaseServerClientOrNull();
  if (!supabase) return null;
  const { data, error } = await supabase
    .from("profiles")
    .select("*")
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();
  if (error) return null;
  return (data as Profile | null) ?? null;
}

export async function fetchPublicProjects(): Promise<Project[]> {
  const supabase = await createSupabaseServerClientOrNull();
  if (!supabase) return [];
  const { data, error } = await supabase
    .from("projects")
    .select("*")
    .order("featured", { ascending: false })
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: false });
  if (error) return [];
  return (data as Project[] | null) ?? [];
}

export async function fetchPublicPosts(): Promise<Post[]> {
  const supabase = await createSupabaseServerClientOrNull();
  if (!supabase) return [];
  const { data, error } = await supabase
    .from("posts")
    .select("*")
    .eq("kind", "article")
    .eq("is_public", true)
    .order("updated_at", { ascending: false });
  if (error) return [];
  return (data as Post[] | null) ?? [];
}

export async function fetchMyPosts(userId: string): Promise<Post[]> {
  const supabase = await createSupabaseServerClientOrNull();
  if (!supabase) return [];
  const { data, error } = await supabase
    .from("posts")
    .select("*")
    .eq("owner_id", userId)
    .order("updated_at", { ascending: false });
  if (error) return [];
  return (data as Post[] | null) ?? [];
}

export async function fetchPublicWorkflows(): Promise<Workflow[]> {
  const supabase = await createSupabaseServerClientOrNull();
  if (!supabase) return [];
  const { data, error } = await supabase
    .from("workflows")
    .select("*")
    .eq("is_public", true)
    .order("updated_at", { ascending: false });
  if (error) return [];
  return (data as Workflow[] | null) ?? [];
}

export async function fetchMyWorkflows(userId: string): Promise<Workflow[]> {
  const supabase = await createSupabaseServerClientOrNull();
  if (!supabase) return [];
  const { data, error } = await supabase
    .from("workflows")
    .select("*")
    .eq("owner_id", userId)
    .order("updated_at", { ascending: false });
  if (error) return [];
  return (data as Workflow[] | null) ?? [];
}

/** 最近 N 天完成的待办，供复盘「一键导入」使用 */
export async function fetchRecentlyDoneTasks(userId: string, days = 7): Promise<Task[]> {
  const supabase = await createSupabaseServerClientOrNull();
  if (!supabase) return [];
  const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();
  const { data, error } = await supabase
    .from("tasks")
    .select("*")
    .eq("owner_id", userId)
    .eq("status", "done")
    .gte("completed_at", since)
    .order("completed_at", { ascending: false });
  if (error) return [];
  return (data as Task[] | null) ?? [];
}
