"use client";

import { useEffect } from "react";

/**
 * 注册 PWA Service Worker（只在生产环境注册，避免 dev 下的 HMR 缓存问题）。
 * 「添加到主屏幕」后由 manifest 提供 standalone 全屏体验。
 */
export function ServiceWorkerRegistrar() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return;
    if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return;

    const register = () => {
      navigator.serviceWorker.register("/sw.js").catch((error) => {
        console.warn("[pwa] Service Worker 注册失败", error);
      });
    };

    if (document.readyState === "complete") register();
    else window.addEventListener("load", register, { once: true });

    return () => {
      window.removeEventListener("load", register);
    };
  }, []);

  return null;
}
