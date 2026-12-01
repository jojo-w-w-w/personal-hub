"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useAuth } from "@/components/providers/AuthProvider";
import { useTheme } from "@/components/providers/ThemeProvider";
import { saveThemePref } from "@/lib/data/profile";
import { SideNav } from "./SideNav";
import { TopBar } from "./TopBar";
import { MobileTabBar } from "./MobileTabBar";
import { ThemePanel } from "./ThemePanel";
import { AccountDialog } from "./AccountDialog";

/**
 * 全站响应式外壳：
 *   >=1024px  PC：固定 240px 毛玻璃左侧栏 + 居中 1080px 主区
 *   768–1023  iPad：吸顶精简栏 + 横向导航 + 双栏卡片
 *   <768      手机：精简标题栏 + 底部 4 Tab（含 iOS 安全区）
 */
export function AppShell({ children }: { children: ReactNode }) {
  const { style, mode, applyFromProfile } = useTheme();
  const { user, profile } = useAuth();
  const [themeOpen, setThemeOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const appliedRemote = useRef(false);

  // 云端偏好首次到达时应用（仅在本地没有记录时生效）
  useEffect(() => {
    if (appliedRemote.current || !profile) return;
    appliedRemote.current = true;
    applyFromProfile(profile.theme_pref, profile.color_mode);
  }, [profile, applyFromProfile]);

  // 外观变化 → 防抖写回 profiles.theme_pref / color_mode
  useEffect(() => {
    if (!user || !profile) return;
    if (profile.theme_pref === style && profile.color_mode === mode) return;
    const timer = window.setTimeout(() => {
      void saveThemePref(user.id, { theme_pref: style, color_mode: mode });
    }, 900);
    return () => window.clearTimeout(timer);
  }, [style, mode, user, profile]);

  return (
    <div className="relative min-h-dvh">
      <div className="app-bg" data-style={style} aria-hidden="true" />

      <SideNav onOpenTheme={() => setThemeOpen(true)} onOpenAccount={() => setAccountOpen(true)} />
      <TopBar onOpenTheme={() => setThemeOpen(true)} onOpenAccount={() => setAccountOpen(true)} />

      <main id="main" className="shell-main">
        <div className="container-max py-4 md:py-6 lg:py-7">{children}</div>
      </main>

      <MobileTabBar />
      <ThemePanel open={themeOpen} onClose={() => setThemeOpen(false)} />
      <AccountDialog open={accountOpen} onClose={() => setAccountOpen(false)} />
    </div>
  );
}
