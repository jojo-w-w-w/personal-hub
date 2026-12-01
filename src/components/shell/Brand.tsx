"use client";

import Link from "next/link";
import { APP_NAME } from "@/lib/constants";
import { cn, initials } from "@/lib/utils";

/** 侧栏 / 顶栏共用的品牌标识（渐变方块 + 名称） */
export function Brand({
  name,
  compact = false,
  className,
}: {
  name?: string | null;
  compact?: boolean;
  className?: string;
}) {
  return (
    <Link
      href="/"
      className={cn("group flex items-center gap-2.5 no-underline", className)}
      aria-label={`${APP_NAME} 首页`}
    >
      <span
        className="grid size-9 shrink-0 place-items-center rounded-xl text-sm font-bold text-white shadow-sm"
        style={{
          backgroundImage:
            "linear-gradient(135deg, var(--accent), color-mix(in oklab, var(--accent) 55%, #22d3ee))",
        }}
      >
        {initials(name ?? "H")}
      </span>
      {compact ? null : (
        <span className="min-w-0">
          <span className="block truncate text-[13.5px] font-semibold leading-tight text-[var(--text)]">
            {name?.trim() || APP_NAME}
          </span>
          <span className="block truncate text-[10.5px] leading-tight text-[var(--muted)]">
            个人综合中台
          </span>
        </span>
      )}
    </Link>
  );
}
