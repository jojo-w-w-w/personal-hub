import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import type { SupabaseClient, User } from "@supabase/supabase-js";
import {
  SUPABASE_ANON_KEY,
  SUPABASE_URL,
  SupabaseNotConfiguredError,
  isSupabaseConfigured,
} from "./config";

/**
 * 服务端（Server Component / Route Handler）Supabase 客户端，走 Cookie 鉴权。
 * 每次请求新建，保证拿到的是当前请求的会话。
 */
export async function createSupabaseServerClient(): Promise<SupabaseClient> {
  if (!isSupabaseConfigured) throw new SupabaseNotConfiguredError();
  const cookieStore = await cookies();

  return createServerClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, options);
          }
        } catch {
          // 在 Server Component 里调用 set 会抛错；会话刷新由 middleware 负责。
        }
      },
    },
  });
}

/** 未配置时返回 null 的版本，用于「公开页面照常渲染」。 */
export async function createSupabaseServerClientOrNull(): Promise<SupabaseClient | null> {
  if (!isSupabaseConfigured) return null;
  try {
    return await createSupabaseServerClient();
  } catch {
    return null;
  }
}

/** 当前登录用户，未配置 / 未登录返回 null。 */
export async function getCurrentUser(): Promise<User | null> {
  const supabase = await createSupabaseServerClientOrNull();
  if (!supabase) return null;
  try {
    const { data, error } = await supabase.auth.getUser();
    if (error) return null;
    return data.user ?? null;
  } catch {
    return null;
  }
}
