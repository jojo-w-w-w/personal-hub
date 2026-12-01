/**
 * Supabase 连接配置：集中读取环境变量并给出「未配置」的友好提示。
 * 所有客户端工厂都以此为准，保证没填 .env.local 时页面不白屏。
 */

export const SUPABASE_URL = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").trim();
export const SUPABASE_ANON_KEY = (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "").trim();

export const isSupabaseConfigured =
  SUPABASE_URL.startsWith("http") && SUPABASE_ANON_KEY.length > 20;

export const SUPABASE_SETUP_STEPS = [
  "在项目根目录复制 .env.example 为 .env.local",
  "填入 NEXT_PUBLIC_SUPABASE_URL 与 NEXT_PUBLIC_SUPABASE_ANON_KEY（Supabase 控制台 → Project Settings → API）",
  "在 Supabase SQL Editor 执行 supabase/schema.sql",
  "重新运行 npm run dev",
] as const;

export const SUPABASE_NOT_CONFIGURED_MESSAGE =
  "尚未连接 Supabase：请在 .env.local 填写 NEXT_PUBLIC_SUPABASE_URL 与 NEXT_PUBLIC_SUPABASE_ANON_KEY。";

/** 数据层统一抛出这个错误，UI 捕获后展示配置引导而不是崩溃。 */
export class SupabaseNotConfiguredError extends Error {
  readonly code = "SUPABASE_NOT_CONFIGURED";
  constructor(message = SUPABASE_NOT_CONFIGURED_MESSAGE) {
    super(message);
    this.name = "SupabaseNotConfiguredError";
  }
}

export function isSetupError(error: unknown): error is SupabaseNotConfiguredError {
  return (
    error instanceof SupabaseNotConfiguredError ||
    (typeof error === "object" &&
      error !== null &&
      (error as { code?: string }).code === "SUPABASE_NOT_CONFIGURED")
  );
}
