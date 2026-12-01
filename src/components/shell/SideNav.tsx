"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogIn, Palette, ShieldCheck, Sparkles } from "lucide-react";
import { MODULES, isActiveModule } from "@/lib/modules";
import { useAuth } from "@/components/providers/AuthProvider";
import { useTheme } from "@/components/providers/ThemeProvider";
import { initials } from "@/lib/utils";
import { Brand } from "./Brand";

interface SideNavProps {
  onOpenTheme: () => void;
  onOpenAccount: () => void;
}

/** PC 端（>=1024px）固定 240px 毛玻璃左侧栏 */
export function SideNav({ onOpenTheme, onOpenAccount }: SideNavProps) {
  const pathname = usePathname();
  const { user, profile } = useAuth();
  const { resolvedMode } = useTheme();

  return (
    <aside className="shell-sidebar" aria-label="主导航">
      <div className="px-1.5 pb-4">
        <Brand name={profile?.display_name} />
      </div>

      <nav className="flex flex-col gap-0.5">
        {MODULES.map((item) => {
          const active = isActiveModule(item.href, pathname);
          const Icon = item.icon;
          const locked = item.requiresAuth && !user;
          return (
            <Link
              key={item.key}
              href={item.href}
              prefetch={true}
              data-active={active}
              aria-current={active ? "page" : undefined}
              className="nav-item"
            >
              <Icon size={17} className="shrink-0" />
              <span className="flex-1 truncate">{item.label}</span>
              {locked ? (
                <span className="badge" title="需要登录">
                  登录
                </span>
              ) : null}
            </Link>
          );
        })}
      </nav>

      <div className="mt-4 rounded-xl border border-[var(--border)] bg-[var(--surface-soft)] p-3">
        <p className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--text-soft)]">
          <Sparkles size={12} className="text-[var(--accent)]" />
          多端实时同步
        </p>
        <p className="mt-1 text-[10.5px] leading-relaxed text-[var(--muted)]">
          待办与知识库走 Supabase Realtime，电脑改完，iPad 与手机秒级跟上。
        </p>
      </div>

      <div className="mt-auto flex flex-col gap-1 pt-4">
        <button type="button" onClick={onOpenTheme} className="nav-item w-full">
          <Palette size={17} className="shrink-0" />
          <span className="flex-1 truncate text-left">背景与外观</span>
          <span className="badge">
            {resolvedMode === "dark" ? "深色" : "浅色"}
          </span>
        </button>

        {user ? (
          <button type="button" onClick={onOpenAccount} className="nav-item w-full">
            <span
              className="grid size-6 shrink-0 place-items-center rounded-full text-[10px] font-bold text-white"
              style={{ background: "linear-gradient(135deg, var(--accent), #22d3ee)" }}
            >
              {initials(profile?.display_name ?? user.email ?? "U")}
            </span>
            <span className="flex-1 truncate text-left">
              {profile?.display_name ?? user.email?.split("@")[0] ?? "我的账号"}
            </span>
            <ShieldCheck size={13} className="text-[var(--ok)]" />
          </button>
        ) : (
          <Link href="/login" prefetch={true} className="nav-item w-full">
            <LogIn size={17} className="shrink-0" />
            <span className="flex-1 truncate">登录进入工作台</span>
          </Link>
        )}
      </div>
    </aside>
  );
}
