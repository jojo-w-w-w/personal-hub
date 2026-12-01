import type { TaskDraft, TaskPriority } from "@/lib/types";

/**
 * 内置中文时间解析器（无 LLM 时的降级方案，也可作为 /api/extract 的兜底）。
 *
 * 支持：
 *   今晚22:00 / 明天下午3点 / 本周五 / 下周一 / 3天后 / 2小时后 / 12月5日 / 5号 / 周末 / 月底
 *   #标签、紧急/稍后 之类的优先级词、多任务拆分（换行、分号、顿号加日期）
 *
 * 全部是纯函数，服务端（/api/extract）与浏览器（AI 收集箱）共用。
 */

const WEEKDAY_INDEX: Record<string, number> = {
  一: 1,
  二: 2,
  三: 3,
  四: 4,
  五: 5,
  六: 6,
  日: 0,
  天: 0,
  七: 0,
};

const PERIOD_HOUR: Array<{ pattern: RegExp; hour: number }> = [
  { pattern: /凌晨/, hour: 5 },
  { pattern: /早上|早晨|清晨|上午/, hour: 9 },
  { pattern: /中午|正午/, hour: 12 },
  { pattern: /下午|午后/, hour: 15 },
  { pattern: /傍晚|黄昏/, hour: 18 },
  { pattern: /今晚|晚上|夜里|夜间/, hour: 21 },
];

interface ParsedTime {
  hour: number;
  minute: number;
  matched: string;
}

interface ParsedDay {
  date: Date;
  /** 是否只给了「相对/绝对日期」而没有具体时刻 */
  hasExplicitTime: boolean;
  matched: string;
}

function startOfDay(d: Date): Date {
  const copy = new Date(d);
  copy.setHours(0, 0, 0, 0);
  return copy;
}

function atHour(base: Date, hour: number, minute = 0): Date {
  const copy = startOfDay(base);
  copy.setHours(hour, minute, 0, 0);
  return copy;
}

function defaultHourFor(text: string): number {
  for (const p of PERIOD_HOUR) {
    if (p.pattern.test(text)) return p.hour;
  }
  return 9;
}

/** 12 小时制 + 时段词 → 24 小时制 */
function normalizeHour(rawHour: number, text: string): number {
  const isAfternoon = /下午|傍晚|晚上|今晚|夜里|夜间|午后|黄昏/.test(text);
  const isNoon = /中午|正午/.test(text);
  if (rawHour > 23) return 23;
  if (rawHour === 12) return isNoon || isAfternoon ? 12 : 9;
  if (isAfternoon && rawHour < 12) return rawHour + 12;
  if (isNoon && rawHour < 11) return rawHour + 12;
  return rawHour;
}

function parseTime(text: string): ParsedTime | null {
  // 22:00 / 22：00 / 22:00:00
  const colon = text.match(/(^|\D)(\d{1,2})\s*[:：]\s*(\d{2})(?!\d)/);
  if (colon) {
    const hour = normalizeHour(Number(colon[2]), text);
    const minute = Math.min(59, Number(colon[3]));
    return { hour, minute, matched: colon[0].trim() };
  }

  // 3点 / 3点半 / 3点20 / 下午3点
  const diǎn = text.match(/(^|\D)(\d{1,2})\s*点\s*(半|\d{1,2}\s*分?)?/);
  if (diǎn) {
    const hour = normalizeHour(Number(diǎn[2]), text);
    let minute = 0;
    if (diǎn[3]) {
      minute = diǎn[3].startsWith("半")
        ? 30
        : Math.min(59, Number(diǎn[3].replace(/[^\d]/g, "")) || 0);
    }
    return { hour, minute, matched: diǎn[0].trim() };
  }

  // 晚上 / 今晚（没有具体点数）
  for (const p of PERIOD_HOUR) {
    if (p.pattern.test(text) && /今晚|明晚|晚上|下午|上午|早上|中午|傍晚|凌晨/.test(text)) {
      return { hour: p.hour, minute: 0, matched: p.pattern.exec(text)?.[0] ?? "" };
    }
  }
  return null;
}

function parseDay(text: string, now: Date): ParsedDay | null {
  const today = startOfDay(now);

  // N 天后 / N 周后 / N 小时后 / N 分钟后
  const relative = text.match(/(\d{1,2})\s*(天|日|周|个?星期|小时|钟头|分钟)\s*(后|之后|以后|内)/);
  if (relative) {
    const n = Number(relative[1]);
    const unit = relative[2];
    const d = new Date(now);
    if (unit === "天" || unit === "日") d.setDate(d.getDate() + n);
    else if (unit.includes("周") || unit.includes("星期")) d.setDate(d.getDate() + n * 7);
    else if (unit === "小时" || unit === "钟头") d.setHours(d.getHours() + n);
    else d.setMinutes(d.getMinutes() + n);
    return { date: d, hasExplicitTime: false, matched: relative[0] };
  }

  // 今天 / 明天 / 后天 / 大后天（今明后可带 早/晚/白天）
  const namedDays: Array<{ re: RegExp; offset: number }> = [
    { re: /(大后天|大后儿)/, offset: 3 },
    { re: /(后天)/, offset: 2 },
    { re: /(明天|明日|明早|明晚|明儿)/, offset: 1 },
    { re: /(今天|今日|今晚|今早|今夜|今儿)/, offset: 0 },
  ];
  for (const item of namedDays) {
    const m = text.match(item.re);
    if (m) {
      const d = new Date(today);
      d.setDate(d.getDate() + item.offset);
      return { date: d, hasExplicitTime: false, matched: m[0] };
    }
  }

  // 本周五 / 这周五 / 下周一 / 周三 / 星期五 / 礼拜天
  const week = text.match(/(本周|这周|这个周|下周|下个周|下星期|周|星期|礼拜)\s*([一二三四五六日天七])/);
  if (week) {
    const prefix = week[1] ?? "";
    const target = WEEKDAY_INDEX[week[2]];
    if (target !== undefined) {
      const current = today.getDay();
      const mondayOffset = current === 0 ? -6 : 1 - current;
      let diff = target - current;
      const isNextWeek = /下周|下个周|下星期/.test(prefix);
      if (isNextWeek) {
        const daysToNextMonday = ((8 - current) % 7) || 7;
        diff = daysToNextMonday + (target === 0 ? 6 : target - 1);
      } else {
        // 本周 / 本周内：同一天或之后的最近一次，已过则顺延一周
        if (diff < 0) diff += 7;
      }
      const d = new Date(today);
      d.setDate(d.getDate() + diff + (mondayOffset - mondayOffset)); // 显式保持可读
      return { date: d, hasExplicitTime: false, matched: week[0] };
    }
  }

  // 12月5日 / 12-5 / 5号 / 5日
  const monthDay = text.match(/(\d{1,2})\s*月\s*(\d{1,2})\s*[日号]?/);
  if (monthDay) {
    const month = Math.min(12, Number(monthDay[1])) - 1;
    const day = Math.min(31, Number(monthDay[2]));
    const d = new Date(now.getFullYear(), month, day);
    if (d.getTime() < today.getTime()) d.setFullYear(d.getFullYear() + 1);
    return { date: d, hasExplicitTime: false, matched: monthDay[0] };
  }
  const dayOnly = text.match(/(^|\D)(\d{1,2})\s*[日号](?![\d:：])/);
  if (dayOnly) {
    const day = Math.min(31, Number(dayOnly[2]));
    const d = new Date(now.getFullYear(), now.getMonth(), day);
    if (d.getTime() < today.getTime()) d.setMonth(d.getMonth() + 1);
    return { date: d, hasExplicitTime: false, matched: dayOnly[0].trim() };
  }

  // 周末 / 月底 / 月底前
  if (/周末/.test(text)) {
    const d = new Date(today);
    const diff = (6 - today.getDay() + 7) % 7 || 6;
    d.setDate(d.getDate() + diff);
    return { date: d, hasExplicitTime: false, matched: "周末" };
  }
  if (/月底/.test(text)) {
    const d = new Date(now.getFullYear(), now.getMonth() + 1, 0);
    if (d.getTime() < today.getTime()) d.setMonth(d.getMonth() + 1);
    return { date: d, hasExplicitTime: false, matched: "月底" };
  }

  return null;
}

function parsePriority(text: string): TaskPriority {
  if (/(紧急|重要|马上|立刻|务必|优先|!!|！！)/.test(text)) return "high";
  if (/(不急|有空|随手|低优先|随便)/.test(text)) return "low";
  return "normal";
}

function extractTags(text: string): { tags: string[]; rest: string } {
  const tags: string[] = [];
  const rest = text.replace(/#([^\s#，。；;、]+)/g, (_, tag: string) => {
    tags.push(tag);
    return " ";
  });
  return { tags, rest };
}

/** 去掉解析痕迹，得到干净的标题 */
function cleanTitle(raw: string, matched: string[]): string {
  let title = raw;
  for (const token of matched) {
    if (!token) continue;
    title = title.split(token).join(" ");
  }
  return title
    .replace(/^[\s\-•*·]+/, "")
    .replace(/^\d+[.、)]\s*/, "")
    .replace(/(今天|明天|后天|本周|这周|下周|周末|月底|之前|以前|前|要|请|记得|安排)/g, (m) =>
      /(今天|明天|后天|本周|这周|下周|周末|月底)/.test(m) ? m : " ",
    )
    .replace(/[，,。;；:：]+$/g, "")
    .replace(/\s{2,}/g, " ")
    .trim();
}

function splitSegments(input: string): string[] {
  return input
    .split(/\r?\n|;|；|。|\|/)
    .map((s) => s.trim())
    .filter(Boolean);
}

/** 解析单条任务 */
export function parseSingleTask(raw: string, now = new Date()): TaskDraft | null {
  const text = raw.trim();
  if (!text) return null;

  const { tags, rest } = extractTags(text);
  const dayInfo = parseDay(rest, now);
  const timeInfo = parseTime(rest);
  const priority = parsePriority(rest);

  const matched = [dayInfo?.matched ?? "", timeInfo?.matched ?? ""];

  let dueAt: string | null = null;
  if (dayInfo) {
    const base = new Date(dayInfo.date);
    const hour = timeInfo?.hour ?? defaultHourFor(rest);
    const minute = timeInfo?.minute ?? 0;
    const candidate = atHour(base, hour, minute);
    // 只给了时刻且已过点 → 顺延到明天
    if (!dayInfo.matched && candidate.getTime() < now.getTime()) {
      candidate.setDate(candidate.getDate() + 1);
    }
    dueAt = candidate.toISOString();
  } else if (timeInfo) {
    const candidate = atHour(now, timeInfo.hour, timeInfo.minute);
    if (candidate.getTime() < now.getTime()) candidate.setDate(candidate.getDate() + 1);
    dueAt = candidate.toISOString();
  }

  const title = cleanTitle(rest, matched);
  if (!title) return null;

  return {
    title: title.slice(0, 160),
    due_at: dueAt,
    priority,
    tags,
    source: "ai",
  };
}

export interface QuickParseResult {
  drafts: TaskDraft[];
  /** 原始输入被拆成的片段数，用于 UI 展示「已拆成 N 条」 */
  segments: number;
}

/** 批量解析（多任务拆分） */
export function parseQuickInput(input: string, now = new Date()): QuickParseResult {
  const segments = splitSegments(input);
  const drafts: TaskDraft[] = [];
  for (const segment of segments) {
    const draft = parseSingleTask(segment, now);
    if (draft) drafts.push(draft);
  }
  return { drafts, segments: segments.length };
}

/** 给 UI 用的一句话摘要 */
export function describeDraft(draft: TaskDraft): string {
  const bits: string[] = [];
  if (draft.due_at) {
    const d = new Date(draft.due_at);
    bits.push(
      `${d.getMonth() + 1}/${d.getDate()} ${`${d.getHours()}`.padStart(2, "0")}:${`${d.getMinutes()}`.padStart(2, "0")}`,
    );
  } else {
    bits.push("无截止");
  }
  if (draft.priority === "high") bits.push("高优先");
  if (draft.tags?.length) bits.push(draft.tags.map((t) => `#${t}`).join(" "));
  return bits.join(" · ");
}
