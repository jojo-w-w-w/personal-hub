import type { TaskDraft, TaskPriority } from "@/lib/types";
import {
  addZonedDays,
  formatZonedShort,
  instantOf,
  zonedParts,
  zonedToday,
  zonedWeekday,
  type CivilDate,
} from "@/lib/timezone";

/**
 * 内置中文时间解析器（无 LLM 时的降级方案，也可作为 /api/extract 的兜底）。
 *
 * 时区：全部按东八区（Asia/Shanghai / UTC+8）计算「今天」「明天」「本周五」和目标时刻，
 * 再换算成绝对时刻的 ISO 字符串入库。这样无论跑在本地（UTC+8）还是 Vercel（UTC+0），
 * 「明天 19:00」都稳定落成北京时间 19:00。
 *
 * 支持：
 *   今晚22:00 / 明天下午3点 / 本周五 / 下周一 / 3天后 / 2小时后 / 12月5日 / 5号 / 周末 / 月底 / 年底
 *   显式年份：2027年1月1日 / 2027年 / 27年6月1日 / 明年3月5日 / 后年1月 / 5年后
 *   中文数字小时：八点 / 九点半 / 十点一刻 / 晚上八点二十 / 下午两点
 *   #标签、紧急/稍后 之类的优先级词、多任务拆分（换行、分号、顿号加日期）
 *
 * 全部是纯函数，服务端（/api/extract、/api/ingest）与浏览器（AI 收集箱）共用。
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
  { pattern: /今晚|晚上|夜里|夜间|明晚/, hour: 21 },
];

const PERIOD_WORDS = "凌晨|早上|早晨|清晨|上午|中午|正午|下午|午后|傍晚|黄昏|今早|今晚|今夜|今儿|明早|明晚|晚上|夜里|夜间";

/** 阿拉伯数字或中文数字（零〇一二两三四五六七八九十，最多三位） */
const NUM_PATTERN = "(?:\\d{1,2}|[零〇一二两三四五六七八九十]{1,3})";

const CN_DIGITS: Record<string, number> = {
  零: 0,
  〇: 0,
  一: 1,
  二: 2,
  两: 2,
  三: 3,
  四: 4,
  五: 5,
  六: 6,
  七: 7,
  八: 8,
  九: 9,
};

/** 中文数字 → 数值：八=8、十=10、十五=15、二十=20、二十三=23。无法识别返回 null。 */
function cnNumber(raw: string): number | null {
  const text = raw.trim();
  if (!text) return null;
  if (/^\d+$/.test(text)) return Number(text);
  if (!/^[零〇一二两三四五六七八九十]+$/.test(text)) return null;

  let total = 0;
  let current = 0;
  for (const char of text) {
    if (char === "十") {
      total += (current === 0 ? 1 : current) * 10;
      current = 0;
    } else if (char in CN_DIGITS) {
      current = CN_DIGITS[char];
    } else {
      return null;
    }
  }
  return total + current;
}

interface ParsedTime {
  hour: number;
  minute: number;
  matched: string;
}

interface ParsedDayCivil {
  kind: "civil";
  date: CivilDate;
  matched: string;
}

interface ParsedDayInstant {
  kind: "instant";
  instant: Date;
  matched: string;
}

type ParsedDay = ParsedDayCivil | ParsedDayInstant;

function defaultHourFor(text: string): number {
  for (const p of PERIOD_HOUR) {
    if (p.pattern.test(text)) return p.hour;
  }
  return 9;
}

/** 12 小时制 + 时段词 → 24 小时制 */
function normalizeHour(rawHour: number, text: string): number {
  const isAfternoon = /下午|傍晚|晚上|今晚|明晚|夜里|夜间|午后|黄昏/.test(text);
  const isNoon = /中午|正午/.test(text);
  if (rawHour > 23) return 23;
  if (rawHour === 12) return isNoon || isAfternoon ? 12 : 9;
  if (isAfternoon && rawHour < 12) return rawHour + 12;
  if (isNoon && rawHour < 11) return rawHour + 12;
  return rawHour;
}

/** 取某个位置之前紧邻的时段词（用于把「晚上」一起从标题里剥掉） */
function leadingPeriod(text: string, index: number): string {
  const head = text.slice(0, index);
  const match = head.match(new RegExp(`(${PERIOD_WORDS})$`));
  return match?.[1] ?? "";
}

function parseTime(text: string): ParsedTime | null {
  // 22:00 / 22：00 / 22:00:30 / 晚上8:30
  const colon = text.match(/(^|\D)(\d{1,2})\s*[:：]\s*(\d{2})(?!\d)/);
  if (colon) {
    const hour = normalizeHour(Number(colon[2]), text);
    const minute = Math.min(59, Number(colon[3]));
    // colon[0] 可能带一个前置非数字字符（如「天19:00」里的「天」），只取真正的时间部分
    const timeOnly = colon[0].slice(colon[1].length).trim();
    const period = leadingPeriod(text, (colon.index ?? 0) + colon[1].length);
    return { hour, minute, matched: `${period}${timeOnly}`.trim() };
  }

  // 3点 / 八点 / 九点半 / 十点一刻 / 晚上八点二十 / 下午两点
  const dian = text.match(
    new RegExp(
      `(${PERIOD_WORDS})?\\s*(${NUM_PATTERN})\\s*[点點]\\s*(半|一刻|三刻|整|${NUM_PATTERN}\\s*分?)?`,
    ),
  );
  if (dian) {
    const matchedText = dian[0].trim();
    const after = text.slice((dian.index ?? 0) + dian[0].length);
    // 「一点儿」「有点」这类不是时间
    if (/^[儿点]/.test(after) || /^有/.test(matchedText)) return null;

    const hourValue = cnNumber(dian[2]);
    if (hourValue === null) return null;

    let minute = 0;
    const tail = (dian[3] ?? "").trim();
    if (tail) {
      if (tail.startsWith("半")) minute = 30;
      else if (tail.startsWith("一刻")) minute = 15;
      else if (tail.startsWith("三刻")) minute = 45;
      else if (tail.startsWith("整")) minute = 0;
      else {
        const parsed = cnNumber(tail.replace(/分/g, ""));
        minute = parsed === null ? 0 : Math.min(59, parsed);
      }
    }

    const hasPeriodWord = new RegExp(PERIOD_WORDS).test(text);
    const parsedHour = normalizeHour(hourValue, text);
    // 口语里单说「两点/三点/五点」通常指下午（1–6 点）；有「凌晨/早上/上午」等词时保持原样
    const hour =
      !hasPeriodWord && hourValue >= 1 && hourValue <= 6 ? hourValue + 12 : parsedHour;

    return {
      hour,
      minute,
      // dian[0] 已包含时段词（如「晚上八点半」），不要再拼一次
      matched: matchedText,
    };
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
  const today = zonedToday(now);

  // N 天后 / N 周后 / N 小时后 / N 分钟后 / N 年后（数字或中文数字）
  const relative = text.match(
    new RegExp(`(${NUM_PATTERN})\\s*(天|日|周|个?星期|小时|钟头|分钟|年)\\s*(后|之后|以后|内)`),
  );
  if (relative) {
    const n = cnNumber(relative[1]);
    if (n !== null) {
      const unit = relative[2];
      if (unit === "小时" || unit === "钟头") {
        return {
          kind: "instant",
          instant: new Date(now.getTime() + n * 3_600_000),
          matched: relative[0],
        };
      }
      if (unit === "分钟") {
        return {
          kind: "instant",
          instant: new Date(now.getTime() + n * 60_000),
          matched: relative[0],
        };
      }
      if (unit === "年") {
        return {
          kind: "civil",
          date: { year: today.year + n, month: today.month, day: today.day },
          matched: relative[0],
        };
      }
      const days = unit.includes("周") || unit.includes("星期") ? n * 7 : n;
      return {
        kind: "civil",
        date: addZonedDays(today, days),
        matched: relative[0],
      };
    }
  }

  // 2027年1月1日 / 2027年1月 / 27年6月1日 / 明年3月5日 / 2027年
  // 注：显式年份优先于「今天/明天」等相对说法；「N年后」交给上面的相对分支，这里用后视排除。
  const yearExpr = text.match(
    /(?:(\d{2,4})|(今|明|后|去))年(?!\s*(?:后|之后|以后|内|前|里|中|间|底|初))(?:\s*(\d{1,2})\s*月)?(?:\s*(\d{1,2})\s*[日号])?/,
  );
  if (yearExpr) {
    const digits = yearExpr[1];
    const word = yearExpr[2];
    let year: number;
    if (digits) {
      const n = Number(digits);
      // 两位年份按 20xx 处理（27年 → 2027）
      year = digits.length <= 2 ? 2000 + n : n;
    } else {
      const offset = word === "今" ? 0 : word === "明" ? 1 : word === "后" ? 2 : -1;
      year = today.year + offset;
    }
    const month = yearExpr[3] ? Math.min(12, Number(yearExpr[3])) : 1;
    const day = yearExpr[4] ? Math.min(31, Number(yearExpr[4])) : 1;
    return { kind: "civil", date: { year, month, day }, matched: yearExpr[0].trim() };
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
      return { kind: "civil", date: addZonedDays(today, item.offset), matched: m[0] };
    }
  }

  // 本周五 / 这周五 / 下周一 / 周三 / 星期五 / 礼拜天
  const week = text.match(/(本周|这周|这个周|下周|下个周|下星期|周|星期|礼拜)\s*([一二三四五六日天七])/);
  if (week) {
    const prefix = week[1] ?? "";
    const target = WEEKDAY_INDEX[week[2]];
    if (target !== undefined) {
      const current = zonedWeekday(now);
      const isNextWeek = /下周|下个周|下星期/.test(prefix);
      let diff = target - current;
      if (isNextWeek) {
        const daysToNextMonday = ((8 - current) % 7) || 7;
        diff = daysToNextMonday + (target === 0 ? 6 : target - 1);
      } else if (diff < 0) {
        // 本周内：已过则顺延到下一周的同一天
        diff += 7;
      }
      return { kind: "civil", date: addZonedDays(today, diff), matched: week[0] };
    }
  }

  // 12月5日 / 12-5 / 5号 / 5日
  const monthDay = text.match(/(\d{1,2})\s*月\s*(\d{1,2})\s*[日号]?/);
  if (monthDay) {
    const month = Math.min(12, Number(monthDay[1]));
    const day = Math.min(31, Number(monthDay[2]));
    const sameYear = { year: today.year, month, day };
    const target = instantOf(sameYear, 23, 59).getTime() < instantOf(today, 0, 0).getTime()
      ? { year: today.year + 1, month, day }
      : sameYear;
    return { kind: "civil", date: target, matched: monthDay[0] };
  }
  const dayOnly = text.match(/(^|\D)(\d{1,2})\s*[日号](?![\d:：])/);
  if (dayOnly) {
    const day = Math.min(31, Number(dayOnly[2]));
    const sameMonth = { year: today.year, month: today.month, day };
    const target = sameMonth.day < today.day
      ? { year: today.year, month: today.month + 1, day }
      : sameMonth;
    return { kind: "civil", date: target, matched: dayOnly[0].trim() };
  }

  // 周末 / 月底
  if (/周末/.test(text)) {
    const current = zonedWeekday(now);
    const diff = current === 0 || current === 6 ? 0 : 6 - current;
    return { kind: "civil", date: addZonedDays(today, diff), matched: "周末" };
  }
  if (/月底/.test(text)) {
    const lastDay = new Date(Date.UTC(today.year, today.month, 0)).getUTCDate();
    const sameMonth = { year: today.year, month: today.month, day: lastDay };
    const target = sameMonth.day < today.day
      ? { year: today.year, month: today.month + 1, day: lastDay }
      : sameMonth;
    return { kind: "civil", date: target, matched: "月底" };
  }
  if (/年底|年末|年终/.test(text)) {
    const sameYear = { year: today.year, month: 12, day: 31 };
    const target =
      instantOf(sameYear, 23, 59).getTime() < now.getTime()
        ? { year: today.year + 1, month: 12, day: 31 }
        : sameYear;
    return { kind: "civil", date: target, matched: "年底" };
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
  // 长片段优先，避免「今晚22:00」先被「今晚」拆开后残留「22:00」
  const tokens = [...matched].filter(Boolean).sort((a, b) => b.length - a.length);
  for (const token of tokens) {
    title = title.split(token).join(" ");
  }
  return title
    .replace(/^[\s\-•*·]+/, "")
    .replace(/^\d+[.、)]\s*/, "")
    .replace(/(今天|明天|后天|本周|这周|下周|周末|月底|之前|以前|于|请|记得|安排|晚上|下午|上午|早上|中午)/g, (m) =>
      /(今天|明天|后天|本周|这周|下周|周末|月底)/.test(m) ? m : " ",
    )
    .replace(/^[\s前]+/, "")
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
  const today = zonedToday(now);

  const hour = timeInfo?.hour ?? defaultHourFor(rest);
  const minute = timeInfo?.minute ?? 0;

  let dueAt: string | null = null;
  if (dayInfo) {
    if (dayInfo.kind === "instant") {
      const parts = zonedParts(dayInfo.instant);
      const base: CivilDate = { year: parts.year, month: parts.month, day: parts.day };
      const candidate = timeInfo ? instantOf(base, hour, minute) : dayInfo.instant;
      dueAt = candidate.toISOString();
    } else {
      dueAt = instantOf(dayInfo.date, hour, minute).toISOString();
    }
  } else if (timeInfo) {
    let candidate = instantOf(today, hour, minute);
    // 只给了时刻且今天已过 → 顺延到明天同一时刻（按东八区日历加一天）
    if (candidate.getTime() < now.getTime()) {
      candidate = instantOf(addZonedDays(today, 1), hour, minute);
    }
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

/** 给 UI 用的一句话摘要（时间按东八区展示，不受设备时区影响） */
export function describeDraft(draft: TaskDraft): string {
  const bits: string[] = [];
  if (draft.due_at) {
    bits.push(formatZonedShort(new Date(draft.due_at)));
  } else {
    bits.push("无截止");
  }
  if (draft.priority === "high") bits.push("高优先");
  if (draft.tags?.length) bits.push(draft.tags.map((t) => `#${t}`).join(" "));
  return bits.join(" · ");
}
