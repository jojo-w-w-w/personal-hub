"use client";

import type { ComponentType, ReactNode } from "react";
import { AlertTriangle, Inbox, Loader2, Sparkles } from "lucide-react";

import { SUPABASE_SETUP_STEPS } from "@/lib/supabase/config";
import { cn } from "@/lib/utils";

/** 允许传 lucide 图标组件（LucideIcon），也允许直接传 JSX。 */
export type IconInput = ReactNode | ComponentType<{ size?: number | string; className?: string }>;

const FORWARD_REF = Symbol.for("react.forward_ref");
const MEMO = Symbol.for("react.memo");

function IconSlot({
  icon,
  size = 16,
  className,
}: {
  icon?: IconInput;
  size?: number;
  className?: string;
}) {
  if (!icon) return null;

  // lucide 图标是 forwardRef 对象（不是函数也不是 JSX），需要单独识别，
  // 否则会把 ReactNode 里的元素误当成组件渲染，触发 "Element type is invalid"。
  const meta = icon as { $$typeof?: symbol };
  const isComponent =
    typeof icon === "function" || meta.$$typeof === FORWARD_REF || meta.$$typeof === MEMO;

  if (isComponent) {
    const Component = icon as ComponentType<{ size?: number; className?: string }>;
    return <Component size={size} className={className} aria-hidden />;
  }
  return <>{icon}</>;
}

/* ------------------------------------------------------------------ */
/* Supabase 未配置提示                                                  */
/* ------------------------------------------------------------------ */

export function SetupNotice({
  title,
  body,
  compact = false,
  className,
}: {
  /** 覆盖默认标题（不同模块可写更贴切的说明） */
  title?: string;
  /** 覆盖默认说明 */
  body?: string;
  compact?: boolean;
  className?: string;
}) {
  return (
    <div className={cn("glass-card border-amber-300/40 p-4 sm:p-5", className)}>
      <div className="flex items-start gap-3">
        <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-full bg-amber-400/15 text-amber-600">
          <AlertTriangle size={16} aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold">
            {title ?? "还没连上 Supabase，当前是可浏览的空壳"}
          </p>
          {body ? (
            <p className="mt-1 text-xs leading-relaxed text-[var(--muted)]">{body}</p>
          ) : compact ? (
            <p className="mt-1 text-xs text-[var(--muted)]">
              填好 .env.local 后刷新即可看到真实数据与实时同步。
            </p>
          ) : (
            <ol className="mt-2 space-y-1 text-xs leading-relaxed text-[var(--muted)]">
              {SUPABASE_SETUP_STEPS.map((step, index) => (
                <li key={step} className="flex gap-2">
                  <span className="font-mono text-[var(--accent)]">{index + 1}.</span>
                  <span>{step}</span>
                </li>
              ))}
            </ol>
          )}
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 空状态 / 加载态                                                      */
/* ------------------------------------------------------------------ */

export function EmptyState({
  title,
  description,
  body,
  action,
  icon,
  compact = false,
  className,
}: {
  title: string;
  description?: string;
  /** description 的别名，便于不同模块用同一套文案字段 */
  body?: string;
  action?: ReactNode;
  icon?: IconInput;
  compact?: boolean;
  className?: string;
}) {
  const text = description ?? body;
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center gap-3 px-4 text-center",
        compact ? "py-6" : "py-10",
        className,
      )}
    >
      <span className="grid size-11 place-items-center rounded-2xl bg-[var(--surface-2)] text-[var(--muted)]">
        <IconSlot icon={icon} size={18} />
        {icon ? null : <Inbox size={18} aria-hidden />}
      </span>
      <div>
        <p className="text-sm font-medium">{title}</p>
        {text ? (
          <p className="mt-1 max-w-sm text-xs leading-relaxed text-[var(--muted)]">{text}</p>
        ) : null}
      </div>
      {action}
    </div>
  );
}

export function LoadingRows({ rows = 3, className }: { rows?: number; className?: string }) {
  return (
    <div className={cn("space-y-2", className)} aria-busy="true" aria-live="polite">
      {Array.from({ length: rows }).map((_, index) => (
        <div key={index} className="skeleton h-14 w-full" />
      ))}
    </div>
  );
}

export function InlineSpinner({ label }: { label?: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-xs text-[var(--muted)]">
      <Loader2 size={13} className="animate-spin" aria-hidden />
      {label}
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* 分段切换 / 标签 / 统计                                               */
/* ------------------------------------------------------------------ */

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  ariaLabel = "切换视图",
  className,
}: {
  options: Array<{ value: T; label: string }>;
  value: T;
  onChange: (next: T) => void;
  ariaLabel?: string;
  className?: string;
}) {
  return (
    <div className={cn("segmented", className)} role="tablist" aria-label={ariaLabel}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          role="tab"
          aria-selected={value === option.value}
          data-active={value === option.value}
          onClick={() => onChange(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

export function TagPill({
  active,
  children,
  onClick,
}: {
  active?: boolean;
  children: ReactNode;
  onClick?: () => void;
}) {
  const className = cn("tag", onClick && "cursor-pointer");
  if (!onClick) return <span className={className}>{children}</span>;
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(className, active && "tag-active")}
    >
      {children}
    </button>
  );
}

export function StatCard({
  label,
  value,
  hint,
  tone = "default",
  icon,
  onClick,
}: {
  label: string;
  value: ReactNode;
  hint?: string;
  tone?: "default" | "accent" | "warn" | "ok";
  icon?: IconInput;
  onClick?: () => void;
}) {
  const content = (
    <>
      <span className="stat-label inline-flex items-center gap-1.5">
        <IconSlot icon={icon} size={13} />
        {label}
      </span>
      <strong className="stat-value" data-tone={tone}>
        {value}
      </strong>
      {hint ? <span className="text-[11px] text-[var(--muted)]">{hint}</span> : null}
    </>
  );
  if (onClick) {
    return (
      <button type="button" onClick={onClick} className="stat text-left">
        {content}
      </button>
    );
  }
  return <div className="stat">{content}</div>;
}

export function SectionTitle({
  title,
  hint,
  right,
  action,
  icon,
}: {
  title: string;
  hint?: string;
  right?: ReactNode;
  /** right 的别名 */
  action?: ReactNode;
  icon?: IconInput;
}) {
  const trailing = right ?? action;
  return (
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0">
        <h2 className="flex items-center gap-2 text-[15px] font-semibold">
          <span className="text-[var(--accent)]">
            <IconSlot icon={icon ?? <Sparkles size={15} aria-hidden />} size={15} />
          </span>
          <span className="truncate">{title}</span>
        </h2>
        {hint ? <p className="mt-0.5 text-xs text-[var(--muted)]">{hint}</p> : null}
      </div>
      {trailing ? <div className="shrink-0">{trailing}</div> : null}
    </div>
  );
}
