/** 极简 clsx：过滤假值后拼接类名。 */
export function cn(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(" ");
}

/* ------------------------------------------------------------------ */
/* 日期                                                                */
/* ------------------------------------------------------------------ */

export const MINUTE = 60 * 1000;
export const HOUR = 60 * MINUTE;
export const DAY = 24 * HOUR;

export function startOfDay(d: Date | string | number): Date {
  const date = new Date(d);
  date.setHours(0, 0, 0, 0);
  return date;
}

export function endOfDay(d: Date | string | number): Date {
  const date = new Date(d);
  date.setHours(23, 59, 59, 999);
  return date;
}

export function addDays(d: Date | string | number, days: number): Date {
  const date = new Date(d);
  date.setDate(date.getDate() + days);
  return date;
}

export function isSameDay(a: Date | string, b: Date | string): boolean {
  const da = new Date(a);
  const db = new Date(b);
  return (
    da.getFullYear() === db.getFullYear() &&
    da.getMonth() === db.getMonth() &&
    da.getDate() === db.getDate()
  );
}

/** YYYY-MM-DD（本地时区），用于分组与 <input type="date"> */
export function dayKey(d: Date | string): string {
  const date = new Date(d);
  const m = `${date.getMonth() + 1}`.padStart(2, "0");
  const day = `${date.getDate()}`.padStart(2, "0");
  return `${date.getFullYear()}-${m}-${day}`;
}

/** datetime-local 需要的 YYYY-MM-DDTHH:mm（本地时区） */
export function toDateTimeInput(d: Date | string | null | undefined): string {
  if (!d) return "";
  const date = new Date(d);
  if (Number.isNaN(date.getTime())) return "";
  const hh = `${date.getHours()}`.padStart(2, "0");
  const mm = `${date.getMinutes()}`.padStart(2, "0");
  return `${dayKey(date)}T${hh}:${mm}`;
}

/** 把 datetime-local 的值转成 ISO 字符串 */
export function fromDateTimeInput(value: string): string | null {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString();
}

const DATE_FMT = new Intl.DateTimeFormat("zh-CN", {
  month: "long",
  day: "numeric",
  weekday: "short",
});

const TIME_FMT = new Intl.DateTimeFormat("zh-CN", {
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

export function formatDate(d: Date | string | null | undefined): string {
  if (!d) return "未设置";
  return DATE_FMT.format(new Date(d));
}

export function formatTime(d: Date | string | null | undefined): string {
  if (!d) return "";
  return TIME_FMT.format(new Date(d));
}

export function formatDateTime(d: Date | string | null | undefined): string {
  if (!d) return "未设置";
  return `${formatDate(d)} ${formatTime(d)}`;
}

/** 今天 / 明天 / 后天 / 具体日期 */
export function friendlyDay(d: Date | string | null | undefined, now = new Date()): string {
  if (!d) return "无截止";
  const date = new Date(d);
  const diff = Math.round(
    (startOfDay(date).getTime() - startOfDay(now).getTime()) / DAY,
  );
  if (diff === 0) return "今天";
  if (diff === 1) return "明天";
  if (diff === 2) return "后天";
  if (diff === -1) return "昨天";
  if (diff < 0) return `逾期 ${Math.abs(diff)} 天`;
  if (diff < 7) return `${new Intl.DateTimeFormat("zh-CN", { weekday: "short" }).format(date)}`;
  return new Intl.DateTimeFormat("zh-CN", { month: "numeric", day: "numeric" }).format(date);
}

export type DueTone = "overdue" | "soon" | "today" | "later" | "none";

/** 截止时间的紧迫度，用颜色区分红 / 橙 / 蓝 / 灰 */
export function dueState(
  dueAt: string | null | undefined,
  now = new Date(),
): { tone: DueTone; label: string } {
  if (!dueAt) return { tone: "none", label: "无截止" };
  const due = new Date(dueAt);
  const diff = due.getTime() - now.getTime();
  if (diff < 0) return { tone: "overdue", label: `逾期 · ${friendlyDay(due, now)}` };
  if (diff <= 48 * HOUR) return { tone: "soon", label: `${friendlyDay(due, now)} ${formatTime(due)}` };
  if (isSameDay(due, now)) return { tone: "today", label: `${formatTime(due)}` };
  return { tone: "later", label: `${friendlyDay(due, now)} ${formatTime(due)}` };
}

/** 未来 7 天（含今天）的时间轴列 */
export function nextSevenDays(now = new Date()): Date[] {
  return Array.from({ length: 7 }, (_, i) => startOfDay(addDays(now, i)));
}

export function weekRangeLabel(now = new Date()): string {
  const start = startOfDay(now);
  const end = addDays(start, 6);
  const fmt = new Intl.DateTimeFormat("zh-CN", { month: "numeric", day: "numeric" });
  return `${fmt.format(start)} – ${fmt.format(end)}`;
}

/* ------------------------------------------------------------------ */
/* 文本                                                                */
/* ------------------------------------------------------------------ */

export function slugify(input: string): string {
  const base = input
    .trim()
    .toLowerCase()
    .replace(/[\s/\\]+/g, "-")
    .replace(/[^\p{L}\p{N}-]+/gu, "")
    .replace(/-{2,}/g, "-")
    .replace(/^-|-$/g, "");
  return base || `note-${Date.now().toString(36)}`;
}

export function excerptOf(markdown: string, max = 96): string {
  const plain = markdown
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/[#>*_`~|-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return plain.length > max ? `${plain.slice(0, max)}…` : plain;
}

/** 正文字数：剔除图片、代码块与 Markdown 符号，避免内嵌图片把数字撑到几十万 */
export function contentLength(markdown: string): number {
  const plain = markdown
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/[#>*_`~|]/g, "")
    .replace(/\s+/g, "");
  return plain.length;
}

export function initials(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) return "H";
  const first = Array.from(trimmed)[0];
  return /[a-zA-Z]/.test(first) ? first.toUpperCase() : first;
}

export function plural(n: number, unit: string): string {
  return `${n}${unit}`;
}

export function clamp(n: number, min: number, max: number): number {
  return Math.min(Math.max(n, min), max);
}

/** 文件名安全化：去掉 Windows / macOS 非法字符 */
export function safeFileName(input: string, fallback = "note"): string {
  const cleaned = input
    .replace(/[\\/:*?"<>|]+/g, "-")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 60);
  return cleaned || fallback;
}
