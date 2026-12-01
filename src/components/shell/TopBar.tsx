"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogIn, Palette, Sparkles } from "lucide-react";
import { MODULES, isActiveModule, moduleForPath } from "@/lib/modules";
import { useAuth } from "@/components/providers/AuthProvider";
import { useTheme } from "@/components/providers/ThemeProvider";
import { initials } from "@/lib/utils";
import { Brand } from "./Brand";

interface TopBarProps {
  onOpenTheme: () => void;
  onOpenAccount: () => void;
}

/** iPad / 手机：吸顶精简栏（品牌 + 当前模块 + 两个操作），平板额外显示横向导航条 */
export function TopBar({ onOpenTheme, onOpenAccount }: TopBarProps) {
  const pathname = usePathname();
  const { user, profile } = useAuth();
  const { resolvedMode } = useTheme();
  const current = moduleForPath(pathname);

  return (
    <header className="shell-topbar">
      <div className="flex h-[var(--nav-h)] items-center gap-2 px-3.5">
        <Brand name={profile?.display_name} compact />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[13px] font-semibold leading-tight">
            {current?.label ?? "个人综合中台"}
          </p>
          <p className="truncate text-[10.5px] leading-tight text-[var(--muted)]">
            {current?.tagline ?? "个人综合中台"}
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenTheme}
          className="icon-btn"
          aria-label={`切换背景与外观，当前${resolvedMode === "dark" ? "深色" : "浅色"}`}
          title="背景与外观"
        >
          <Palette size={17} />
        </button>

        {user ? (
          <button
            type="button"
            onClick={onOpenAccount}
            className="grid size-9 place-items-center rounded-full text-[11px] font-bold text-white"
            style={{ background: "linear-gradient(135deg, var(--accent), #22d3ee)" }}
            aria-label="账号"
          >
            {initials(profile?.display_name ?? user.email ?? "U")}
          </button>
        ) : (
          <Link href="/login" prefetch={true} className="btn btn-sm" aria-label="登录">
            <LogIn size={14} />
            登录
          </Link>
        )}
      </div>

      {/* 平板：顶部横向导航（手机用底部 Tab，不重复渲染） */}
      <nav className="nav-strip hidden px-3.5 pb-2 md:flex lg:hidden" aria-label="主导航">
        {MODULES.map((item) => {
          const active = isActiveModule(item.href, pathname);
          const Icon = item.icon;
          return (
            <Link
              key={item.key}
              href={item.href}
              prefetch={true}
              data-active={active}
              className="nav-item"
              aria-current={active ? "page" : undefined}
            >
              <Icon size={15} />
              {item.label}
              {item.requiresAuth && !user ? <Sparkles size={11} className="opacity-60" /> : null}
            </Link>
          );
        })}
      </nav>
    </header>
  );
}
