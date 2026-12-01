"use client";

import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  SUPABASE_ANON_KEY,
  SUPABASE_URL,
  SupabaseNotConfiguredError,
  isSupabaseConfigured,
} from "./config";

let cached: SupabaseClient | null = null;

/**
 * 浏览器端 Supabase 客户端（单例）。
 * createBrowserClient 会把会话写进 cookie，服务端 / middleware 才能读到登录态。
 * 未配置环境变量时返回 null，让 UI 走「配置引导」而不是白屏。
 */
export function getSupabaseBrowserClient(): SupabaseClient | null {
  if (!isSupabaseConfigured) return null;
  if (!cached) {
    cached = createBrowserClient(SUPABASE_URL, SUPABASE_ANON_KEY);
  }
  return cached;
}

/** 需要一定存在客户端的地方（数据层）使用，未配置时抛出可被 UI 识别的错误。 */
export function requireSupabaseBrowserClient(): SupabaseClient {
  const client = getSupabaseBrowserClient();
  if (!client) throw new SupabaseNotConfiguredError();
  return client;
}
