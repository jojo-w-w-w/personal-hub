import type { DueTone } from "@/lib/utils";

/** 截止时间紧迫度 → 文本色 / 底色 */
export const DUE_TONE_CLASS: Record<DueTone, string> = {
  overdue: "text-[var(--danger)]",
  soon: "text-[var(--warn)]",
  today: "text-[var(--accent)]",
  later: "text-[var(--text-muted)]",
  none: "text-[var(--text-muted)]",
};

export const DUE_DOT_CLASS: Record<DueTone, string> = {
  overdue: "bg-[var(--danger)]",
  soon: "bg-[var(--warn)]",
  today: "bg-[var(--accent)]",
  later: "bg-[var(--text-muted)]",
  none: "bg-[var(--border-strong)]",
};

/** 7 天时间轴用的浅色块 */
export const DUE_TILE_CLASS: Record<DueTone, string> = {
  overdue:
    "border-[color-mix(in_srgb,var(--danger)_28%,transparent)] bg-[color-mix(in_srgb,var(--danger)_8%,var(--surface))]",
  soon: "border-[color-mix(in_srgb,var(--warn)_28%,transparent)] bg-[color-mix(in_srgb,var(--warn)_8%,var(--surface))]",
  today:
    "border-[color-mix(in_srgb,var(--accent)_30%,transparent)] bg-[color-mix(in_srgb,var(--accent)_8%,var(--surface))]",
  later: "border-[var(--border)] bg-[var(--surface)]",
  none: "border-[var(--border)] bg-[var(--surface)]",
};

export const PRIORITY_CLASS: Record<string, string> = {
  high: "text-[var(--danger)]",
  normal: "text-[var(--text-muted)]",
  low: "text-[var(--text-muted)]",
};
