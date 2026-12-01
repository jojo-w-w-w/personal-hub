import { NextResponse } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";

import { createSupabaseServerClient } from "@/lib/supabase/server";

/**
 * 邮箱确认 / 魔法链接回调。
 * Supabase 可能回传 `code`（PKCE）或 `token_hash` + `type`（OTP），两种都支持。
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const tokenHash = url.searchParams.get("token_hash");
  const type = url.searchParams.get("type") as EmailOtpType | null;
  const rawNext = url.searchParams.get("next") ?? "/dashboard";
  const next = rawNext.startsWith("/") ? rawNext : "/dashboard";

  try {
    const supabase = await createSupabaseServerClient();

    if (code) {
      const { error } = await supabase.auth.exchangeCodeForSession(code);
      if (error) throw error;
    } else if (tokenHash && type) {
      const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
      if (error) throw error;
    } else {
      return NextResponse.redirect(`${url.origin}/login?error=${encodeURIComponent("确认链接无效或已过期")}`);
    }

    return NextResponse.redirect(`${url.origin}${next}`);
  } catch (cause) {
    const message = cause instanceof Error ? cause.message : "邮箱确认失败";
    return NextResponse.redirect(`${url.origin}/login?error=${encodeURIComponent(message)}`);
  }
}
