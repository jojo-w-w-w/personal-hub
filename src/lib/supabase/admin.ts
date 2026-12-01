import { createClient } from "@supabase/supabase-js";
import type { SupabaseClient } from "@supabase/supabase-js";
import { SUPABASE_URL } from "./config";

/**
 * ⚠️ 仅供服务端 Route Handler 使用（当前只有 /api/ingest）。
 * service_role 拥有绕过 RLS 的权限，绝不能出现在任何客户端组件里。
 */
export function createSupabaseAdminClient(): SupabaseClient | null {
  const serviceRoleKey = (process.env.SUPABASE_SERVICE_ROLE_KEY ?? "").trim();
  if (!SUPABASE_URL.startsWith("http") || serviceRoleKey.length < 20) return null;

  return createClient(SUPABASE_URL, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

/**
 * 入库时需要归属用户 id：
 * 1) 优先 OWNER_USER_ID
 * 2) 否则取 profiles 表里的第一条（单用户个人站，通常只有一行）
 */
export async function resolveOwnerUserId(
  admin: SupabaseClient,
): Promise<string | null> {
  const explicit = (process.env.OWNER_USER_ID ?? "").trim();
  if (explicit) return explicit;

  const { data, error } = await admin
    .from("profiles")
    .select("id")
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();

  if (error) return null;
  return (data as { id?: string } | null)?.id ?? null;
}
