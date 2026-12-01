"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { MOBILE_TABS, isActiveModule } from "@/lib/modules";
import { useAuth } from "@/components/providers/AuthProvider";

/** 手机（<768px）：底部 4 Tab 固定导航，高度含 iOS 安全区 */
export function MobileTabBar() {
  const pathname = usePathname();
  const { user } = useAuth();

  return (
    <nav className="shell-tabbar" aria-label="底部导航">
      {MOBILE_TABS.map((item) => {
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
            className="tabbar-item relative"
          >
            <Icon size={20} strokeWidth={active ? 2.4 : 1.9} />
            <span>{item.shortLabel}</span>
            {locked ? (
              <span
                className="absolute right-[22%] top-1.5 size-1.5 rounded-full bg-[var(--warn)]"
                aria-label="需要登录"
              />
            ) : null}
          </Link>
        );
      })}
    </nav>
  );
}
