"use client";

import type { Profile, ProfileInput } from "@/lib/types";
import { readonlyClient, authed, toDataError, unwrap } from "./client";
import type { User } from "@supabase/supabase-js";

const TABLE = "profiles";

/**
 * 访客读名片：单用户站点，取最新一行即可。
 * 没有记录时返回 null，页面显示「等待初始化」而不是报错。
 */
export async function getPublicProfile(): Promise<Profile | null> {
  const supabase = readonlyClient();
  if (!supabase) return null;
  const { data, error } = await supabase
    .from(TABLE)
    .select("*")
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();
  if (error) throw toDataError(error, "读取名片失败");
  return (data as Profile | null) ?? null;
}

export async function getMyProfile(): Promise<Profile | null> {
  const { supabase, userId } = await authed();
  const { data, error } = await supabase.from(TABLE).select("*").eq("id", userId).maybeSingle();
  if (error) throw toDataError(error, "读取名片失败");
  return (data as Profile | null) ?? null;
}

/** 首次登录自动建档，后续登录直接命中。 */
export async function ensureProfile(user: User): Promise<Profile | null> {
  const supabase = readonlyClient();
  if (!supabase) return null;

  const { data: existing, error: readError } = await supabase
    .from(TABLE)
    .select("*")
    .eq("id", user.id)
    .maybeSingle();
  if (readError) throw toDataError(readError, "读取名片失败");
  if (existing) return existing as Profile;

  const fallbackName = user.email?.split("@")[0] ?? "我";
  const { data, error } = await supabase
    .from(TABLE)
    .insert({
      id: user.id,
      display_name: fallbackName,
      headline: "把生活和工作收进一个中台",
      bio: null,
      now_items: [],
      links: [],
      theme_pref: "aurora",
      color_mode: "system",
    })
    .select("*")
    .maybeSingle();

  if (error) {
    // 并发下可能已被另一个标签页创建，静默重读
    if (error.code === "23505") return getMyProfile();
    throw toDataError(error, "初始化名片失败");
  }
  return (data as Profile | null) ?? null;
}

export async function updateProfile(patch: ProfileInput): Promise<Profile> {
  const { supabase, userId } = await authed();
  const { data, error } = await supabase
    .from(TABLE)
    .update(patch)
    .eq("id", userId)
    .select("*")
    .single();
  return unwrap(data as Profile | null, error, "保存名片失败");
}

/** 外观偏好单独存，避免和名片表单互相覆盖。 */
export async function saveThemePref(
  userId: string,
  patch: Pick<ProfileInput, "theme_pref" | "color_mode">,
): Promise<void> {
  const supabase = readonlyClient();
  if (!supabase) return;
  const { error } = await supabase.from(TABLE).update(patch).eq("id", userId);
  if (error && error.code !== "PGRST116") {
    // 主题保存失败不该打断使用，仅记录
    console.warn("[profile] 保存外观偏好失败", error.message);
  }
}
