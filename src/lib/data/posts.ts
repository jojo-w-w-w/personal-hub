"use client";

import type { Post, PostInput } from "@/lib/types";
import { readonlyClient, authed, toDataError, unwrap } from "./client";

const TABLE = "posts";

/** 访客可见：公开文章。未配置 Supabase 时返回空数组（页面照常渲染）。 */
export async function listPublicPosts(): Promise<Post[]> {
  const supabase = readonlyClient();
  if (!supabase) return [];
  const { data, error } = await supabase
    .from(TABLE)
    .select("*")
    .eq("kind", "article")
    .eq("is_public", true)
    .order("updated_at", { ascending: false });
  return unwrap(data as Post[] | null, error, "读取公开文章失败");
}

/** 登录后：自己全部文章 + 复盘。 */
export async function listMyPosts(): Promise<Post[]> {
  const { supabase, userId } = await authed();
  const { data, error } = await supabase
    .from(TABLE)
    .select("*")
    .eq("owner_id", userId)
    .order("updated_at", { ascending: false });
  return unwrap(data as Post[] | null, error, "读取文章失败");
}

export async function getPostBySlug(slug: string): Promise<Post | null> {
  const supabase = readonlyClient();
  if (!supabase) return null;
  const { data, error } = await supabase.from(TABLE).select("*").eq("slug", slug).maybeSingle();
  if (error) throw toDataError(error, "读取文章失败");
  return (data as Post | null) ?? null;
}

export async function createPost(input: PostInput): Promise<Post> {
  const { supabase, userId } = await authed();
  const { data, error } = await supabase
    .from(TABLE)
    .insert({ ...input, owner_id: userId })
    .select("*")
    .single();
  return unwrap(data as Post | null, error, "新建文章失败");
}

export async function updatePost(id: string, patch: Partial<PostInput>): Promise<Post> {
  const { supabase, userId } = await authed();
  const { data, error } = await supabase
    .from(TABLE)
    .update(patch)
    .eq("id", id)
    .eq("owner_id", userId)
    .select("*")
    .single();
  return unwrap(data as Post | null, error, "保存文章失败");
}

export async function deletePost(id: string): Promise<void> {
  const { supabase, userId } = await authed();
  const { error } = await supabase.from(TABLE).delete().eq("id", id).eq("owner_id", userId);
  if (error) throw toDataError(error, "删除文章失败");
}
