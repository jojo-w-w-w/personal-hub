"use client";

import type { PostgrestError, SupabaseClient } from "@supabase/supabase-js";
import { requireSupabaseBrowserClient } from "@/lib/supabase/client";

/** 数据层统一错误：message 直接展示给用户，code 供 UI 判断（例如 42501 = RLS 拒绝）。 */
export class DataError extends Error {
  readonly code?: string;
  readonly hint?: string;
  constructor(message: string, code?: string, hint?: string) {
    super(message);
    this.name = "DataError";
    this.code = code;
    this.hint = hint;
  }
}

export function toDataError(error: PostgrestError | null, fallback = "操作失败，请稍后重试"): DataError {
  if (!error) return new DataError(fallback);
  const hint =
    error.code === "42P01"
      ? "数据表不存在：请先在 Supabase SQL Editor 执行 supabase/schema.sql"
      : error.code === "42501"
        ? "当前登录用户没有权限：请确认 RLS 策略已执行，且已登录自己的账号"
        : error.hint ?? undefined;
  return new DataError(error.message || fallback, error.code, hint);
}

export interface AuthedContext {
  supabase: SupabaseClient;
  userId: string;
}

/** 取得「已登录」的客户端；未登录 / 未配置时抛出可直接展示的错误。 */
export async function authed(): Promise<AuthedContext> {
  const supabase = requireSupabaseBrowserClient();
  const { data, error } = await supabase.auth.getSession();
  if (error) throw new DataError(error.message, "AUTH");
  const userId = data.session?.user.id;
  if (!userId) throw new DataError("请先登录再操作", "NO_SESSION", "登录后即可增删改自己的数据");
  return { supabase, userId };
}

/** 只读查询（访客也可用），返回 null 表示未配置 Supabase。 */
export function readonlyClient(): SupabaseClient | null {
  try {
    return requireSupabaseBrowserClient();
  } catch {
    return null;
  }
}

export function unwrap<T>(data: T | null, error: PostgrestError | null, fallback?: string): T {
  if (error) throw toDataError(error, fallback);
  if (data === null) throw new DataError(fallback ?? "没有拿到数据");
  return data;
}
