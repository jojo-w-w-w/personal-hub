import Link from "next/link";
import type { Metadata } from "next";
import { ArrowLeft, DatabaseZap, Radio, ShieldCheck } from "lucide-react";

import { LoginForm } from "./LoginForm";
import { Brand } from "@/components/shell/Brand";
import { SetupNotice } from "@/components/ui/primitives";
import { APP_DESCRIPTION, APP_NAME_CN } from "@/lib/constants";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "登录",
  description: "使用邮箱与密码登录个人综合中台。",
};

const HIGHLIGHTS = [
  {
    icon: Radio,
    title: "多端秒级同步",
    body: "电脑、iPad、手机同时在线，待办与文章的改动通过 Realtime 立刻推到其他设备。",
  },
  {
    icon: DatabaseZap,
    title: "数据自有",
    body: "全部内容存放在你自己的 Supabase Postgres，行级权限保证只有你能读写私有数据。",
  },
  {
    icon: ShieldCheck,
    title: "访客只读",
    body: "未登录访客仅能浏览主页、公开作品、公开文章与公开工具箱。",
  },
];

function readConfig() {
  const url = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").trim();
  const key = (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "").trim();
  return { configured: url.startsWith("http") && key.length > 20 };
}

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const params = await searchParams;
  const { configured } = readConfig();
  const nextPath = params.next && params.next.startsWith("/") ? params.next : "/dashboard";

  return (
    <div className="mx-auto w-full max-w-5xl px-1 py-2 sm:py-6">
      <Link
        href="/"
        className="mb-6 inline-flex items-center gap-1.5 text-sm text-[var(--text-muted)] transition-colors hover:text-[var(--text)]"
      >
        <ArrowLeft className="size-4" aria-hidden />
        返回主页
      </Link>

      <div className="grid gap-6 lg:grid-cols-[1.05fr_0.95fr] lg:items-start">
        <section className="hidden lg:block">
          <div className="glass-card p-7">
            <div className="flex items-center gap-3">
              <div className="grid size-11 place-items-center rounded-2xl bg-[linear-gradient(140deg,#6366f1,#22d3ee)] text-white shadow-lg shadow-indigo-500/25">
                <span className="text-lg font-semibold">H</span>
              </div>
              <div>
                <p className="text-sm font-semibold tracking-tight">{APP_NAME_CN}</p>
                <p className="text-xs text-[var(--text-muted)]">Personal Hub · 自托管中台</p>
              </div>
            </div>
            <h1 className="mt-6 text-2xl font-semibold leading-snug tracking-tight">
              一个入口，收拢你的
              <span className="bg-[linear-gradient(120deg,#6366f1,#22d3ee)] bg-clip-text text-transparent">
                {" "}
                待办、作品、知识
              </span>
              。
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-[var(--text-soft)]">{APP_DESCRIPTION}</p>

            <ul className="mt-6 space-y-4">
              {HIGHLIGHTS.map((item) => (
                <li key={item.title} className="flex gap-3">
                  <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent)]">
                    <item.icon className="size-4" aria-hidden />
                  </span>
                  <div>
                    <p className="text-sm font-medium">{item.title}</p>
                    <p className="mt-0.5 text-xs leading-relaxed text-[var(--text-muted)]">{item.body}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="glass-card p-6 sm:p-7">
          <div className="mb-6 lg:hidden">
            <Brand compact />
          </div>
          <h2 className="text-xl font-semibold tracking-tight">登录你的中台</h2>
          <p className="mt-1.5 text-sm text-[var(--text-muted)]">
            使用 Supabase Auth 的邮箱 + 密码；没有账号可以在下面直接注册。
          </p>

          {!configured ? (
            <div className="mt-5">
              <SetupNotice
                title="还没连接 Supabase"
                body="请先在项目根目录的 .env.local 中填入下面两个变量，再重新运行 npm run dev。"
              />
            </div>
          ) : null}

          <LoginForm configured={configured} nextPath={nextPath} initialError={params.error} />
        </section>
      </div>
    </div>
  );
}
