"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { ColorMode, ThemeStyle } from "@/lib/types";

const STYLE_KEY = "hub-theme-style";
const MODE_KEY = "hub-color-mode";

interface ThemeContextValue {
  style: ThemeStyle;
  mode: ColorMode;
  resolvedMode: "light" | "dark";
  setStyle: (style: ThemeStyle) => void;
  setMode: (mode: ColorMode) => void;
  /** 云端 profile 加载后同步一次（localStorage 无记录时才覆盖） */
  applyFromProfile: (style: string, mode: string) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

const STYLES: ThemeStyle[] = ["aurora", "warm", "minimal"];
const MODES: ColorMode[] = ["light", "dark", "system"];

function readStyle(): ThemeStyle {
  if (typeof window === "undefined") return "aurora";
  const raw = window.localStorage.getItem(STYLE_KEY);
  return STYLES.includes(raw as ThemeStyle) ? (raw as ThemeStyle) : "aurora";
}

function readMode(): ColorMode {
  if (typeof window === "undefined") return "system";
  const raw = window.localStorage.getItem(MODE_KEY);
  return MODES.includes(raw as ColorMode) ? (raw as ColorMode) : "system";
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [style, setStyleState] = useState<ThemeStyle>("aurora");
  const [mode, setModeState] = useState<ColorMode>("system");
  const [systemDark, setSystemDark] = useState(false);

  // 首次挂载：读取本地偏好（localStorage / matchMedia 只在浏览器可用）
  /* eslint-disable react-hooks/set-state-in-effect -- 挂载后才能读到浏览器存储与系统配色 */
  useEffect(() => {
    setStyleState(readStyle());
    setModeState(readMode());
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    setSystemDark(media.matches);
    const handler = (event: MediaQueryListEvent) => setSystemDark(event.matches);
    media.addEventListener("change", handler);
    return () => media.removeEventListener("change", handler);
  }, []);
  /* eslint-enable react-hooks/set-state-in-effect */

  const resolvedMode: "light" | "dark" =
    mode === "system" ? (systemDark ? "dark" : "light") : mode;

  // 应用到 <html>：data-style 控制背景质感，data-mode 控制配色
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.style = style;
    root.dataset.mode = resolvedMode;
    root.style.colorScheme = resolvedMode;
  }, [style, resolvedMode]);

  const setStyle = useCallback((next: ThemeStyle) => {
    setStyleState(next);
    try {
      window.localStorage.setItem(STYLE_KEY, next);
    } catch {
      /* 隐私模式下忽略 */
    }
  }, []);

  const setMode = useCallback((next: ColorMode) => {
    setModeState(next);
    try {
      window.localStorage.setItem(MODE_KEY, next);
    } catch {
      /* 隐私模式下忽略 */
    }
  }, []);

  const applyFromProfile = useCallback((remoteStyle: string, remoteMode: string) => {
    try {
      const hasLocalStyle = window.localStorage.getItem(STYLE_KEY);
      const hasLocalMode = window.localStorage.getItem(MODE_KEY);
      if (!hasLocalStyle && STYLES.includes(remoteStyle as ThemeStyle)) {
        setStyleState(remoteStyle as ThemeStyle);
      }
      if (!hasLocalMode && MODES.includes(remoteMode as ColorMode)) {
        setModeState(remoteMode as ColorMode);
      }
    } catch {
      /* 忽略 */
    }
  }, []);

  const value = useMemo<ThemeContextValue>(
    () => ({ style, mode, resolvedMode, setStyle, setMode, applyFromProfile }),
    [style, mode, resolvedMode, setStyle, setMode, applyFromProfile],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme 必须在 <ThemeProvider> 内使用");
  return ctx;
}
