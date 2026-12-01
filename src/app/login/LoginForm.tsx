"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, KeyRound, Loader2, LogIn, Mail, UserPlus } from "lucide-react";

import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

type Mode = "signin" | "signup" | "reset";

const MODE_LABEL: Record<Mode, string> = {
  signin: "登录",
  signup: "注册",
  reset: "重置密码",
};

function translateAuthError(message: string): string {
  const text = message.toLowerCase();
  if (text.includes("invalid login credentials")) return "邮箱或密码不正确。";
  if (text.includes("email not confirmed")) return "邮箱尚未确认，请先点开确认邮件（或在 Supabase 里关闭邮箱确认）。";
  if (text.includes("password should be at least")) return "密码至少 6 位。";
  if (text.includes("user already registered")) return "该邮箱已注册，直接登录即可。";
  if (text.includes("rate limit") || text.includes("too many")) return "请求过于频繁，请稍后再试。";
  if (text.includes("invalid email")) return "邮箱格式不正确。";
  return message;
}

export function LoginForm({
  configured,
  nextPath,
  initialError,
}: {
  configured: boolean;
  nextPath: string;
  initialError?: string;
}) {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(initialError ?? null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [submitting, setSubmitting] = useState(false);

  const busy = submitting || pending;

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setNotice(null);

    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      setError("Supabase 尚未配置，无法登录。请先填写 .env.local。");
      return;
    }
    if (!email.trim()) {
      setError("请填写邮箱。");
      return;
    }

    setSubmitting(true);
    try {
      if (mode === "reset") {
        const { error: resetError } = await supabase.auth.resetPasswordForEmail(email.trim(), {
          redirectTo: `${window.location.origin}/login`,
        });
        if (resetError) throw resetError;
        setNotice("重置邮件已发送，请到邮箱里点开链接设置新密码。");
        return;
      }

      if (mode === "signup") {
        if (password.length < 6) {
          setError("密码至少 6 位。");
          return;
        }
        const { data, error: signUpError } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            emailRedirectTo: `${window.location.origin}/auth/confirm?next=${encodeURIComponent(nextPath)}`,
          },
        });
        if (signUpError) throw signUpError;
        if (data.session) {
          setNotice("注册成功，正在进入工作台…");
          startTransition(() => {
            router.replace(nextPath);
            router.refresh();
          });
        } else {
          setNotice("注册成功！请到邮箱点开确认链接后再登录。");
          setMode("signin");
        }
        return;
      }

      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (signInError) throw signInError;

      setNotice("登录成功，正在进入…");
      startTransition(() => {
        router.replace(nextPath);
        router.refresh();
      });
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "操作失败，请稍后再试。";
      setError(translateAuthError(message));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mt-5">
      <div className="segmented mb-4" role="tablist" aria-label="登录或注册">
        {(["signin", "signup"] as const).map((item) => (
          <button
            key={item}
            type="button"
            role="tab"
            aria-selected={mode === item}
            data-active={mode === item}
            onClick={() => {
              setMode(item);
              setError(null);
              setNotice(null);
            }}
          >
            {MODE_LABEL[item]}
          </button>
        ))}
      </div>

      <form className="space-y-4" onSubmit={handleSubmit} noValidate>
        <div>
          <label className="label" htmlFor="email">
            邮箱
          </label>
          <div className="relative">
            <Mail
              className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[var(--text-muted)]"
              aria-hidden
            />
            <input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              inputMode="email"
              className="field pl-9"
              placeholder="you@example.com"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              disabled={!configured || busy}
              required
            />
          </div>
        </div>

        {mode !== "reset" ? (
          <div>
            <label className="label" htmlFor="password">
              密码
            </label>
            <div className="relative">
              <KeyRound
                className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[var(--text-muted)]"
                aria-hidden
              />
              <input
                id="password"
                name="password"
                type="password"
                autoComplete={mode === "signup" ? "new-password" : "current-password"}
                className="field pl-9"
                placeholder="至少 6 位"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                disabled={!configured || busy}
                required
                minLength={6}
              />
            </div>
          </div>
        ) : null}

        {error ? (
          <p
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-[color-mix(in_srgb,var(--danger)_35%,transparent)] bg-[color-mix(in_srgb,var(--danger)_10%,transparent)] px-3 py-2 text-xs leading-relaxed text-[var(--danger)]"
          >
            <AlertTriangle className="mt-0.5 size-3.5 shrink-0" aria-hidden />
            <span>{error}</span>
          </p>
        ) : null}

        {notice ? (
          <p
            role="status"
            className="rounded-xl border border-[color-mix(in_srgb,var(--ok)_35%,transparent)] bg-[color-mix(in_srgb,var(--ok)_10%,transparent)] px-3 py-2 text-xs leading-relaxed text-[var(--ok)]"
          >
            {notice}
          </p>
        ) : null}

        <button type="submit" className={cn("btn btn-primary w-full", busy && "opacity-70")} disabled={!configured || busy}>
          {busy ? (
            <Loader2 className="size-4 animate-spin" aria-hidden />
          ) : mode === "signup" ? (
            <UserPlus className="size-4" aria-hidden />
          ) : (
            <LogIn className="size-4" aria-hidden />
          )}
          {busy ? "处理中…" : MODE_LABEL[mode]}
        </button>
      </form>

      <div className="mt-4 flex items-center justify-between text-xs text-[var(--text-muted)]">
        <button
          type="button"
          className="transition-colors hover:text-[var(--text)]"
          onClick={() => {
            setMode(mode === "reset" ? "signin" : "reset");
            setError(null);
            setNotice(null);
          }}
        >
          {mode === "reset" ? "← 返回登录" : "忘记密码？"}
        </button>
        <span>数据仅存于你的 Supabase</span>
      </div>

      <p className="mt-5 text-[11px] leading-relaxed text-[var(--text-muted)]">
        {configured
          ? "首次使用请先「注册」；若 Supabase 项目开启了邮箱确认，需要先点开确认邮件。"
          : "配置完成后注册第一个账号，再到 Supabase 执行 schema.sql 即可开始使用。"}
      </p>
    </div>
  );
}
