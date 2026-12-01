/**
 * 时区工具：全站统一按东八区（Asia/Shanghai / UTC+8）解释与生成时间。
 *
 * 为什么需要它：
 * - Vercel / 任意云函数的系统时区是 UTC+0，而 `new Date().setHours(22)` 这类写法
 *   会按「服务端本地时区」解释，导致「明天 19:00」在 UTC 机器上被存成 19:00Z，
 *   北京时间就显示成次日 03:00。
 * - 中国大陆自 1991 年后不再使用夏令时，UTC+8 是恒定的，所以用固定偏移做换算
 *   既准确又不需要依赖 ICU 的时区数据库（Edge / 部分运行时环境可能裁剪 tzdata）。
 *
 * 约定：函数名带 Zoned 的一律表示「东八区墙上时间」，对外暴露的存储值仍然是
 * 标准 ISO 8601 字符串（以 Z 结尾的 UTC 瞬时），由数据库 timestamptz 保存。
 */

export const HUB_TIME_ZONE = "Asia/Shanghai";
/** 东八区偏移（分钟）。中国无夏令时，恒定 480。 */
export const HUB_OFFSET_MINUTES = 8 * 60;
/** 东八区偏移的可读形式，用于拼 ISO 字符串：+08:00 */
export const HUB_OFFSET_LABEL = "+08:00";

export interface ZonedParts {
  year: number;
  /** 1-12 */
  month: number;
  /** 1-31 */
  day: number;
  hour: number;
  minute: number;
  second: number;
  /** 0=周日 … 6=周六 */
  weekday: number;
}

export interface CivilDate {
  year: number;
  month: number;
  day: number;
}

/** 把一个绝对时刻拆成东八区的年月日时分秒。 */
export function zonedParts(instant: Date, offsetMinutes = HUB_OFFSET_MINUTES): ZonedParts {
  const shifted = new Date(instant.getTime() + offsetMinutes * 60_000);
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth() + 1,
    day: shifted.getUTCDate(),
    hour: shifted.getUTCHours(),
    minute: shifted.getUTCMinutes(),
    second: shifted.getUTCSeconds(),
    weekday: shifted.getUTCDay(),
  };
}

/** 取东八区的「今天」（只保留年月日）。 */
export function zonedToday(now: Date = new Date()): CivilDate {
  const { year, month, day } = zonedParts(now);
  return { year, month, day };
}

/** 东八区某天的星期几：0=周日。 */
export function zonedWeekday(now: Date = new Date()): number {
  return zonedParts(now).weekday;
}

/**
 * 东八区墙上时间 → 绝对时刻。
 * 月份 / 日期越界时由 Date.UTC 自动进位（如 12 月 32 日 = 次年 1 月 1 日）。
 */
export function zonedInstant(
  year: number,
  month: number,
  day: number,
  hour = 0,
  minute = 0,
  second = 0,
): Date {
  const utcMs = Date.UTC(year, month - 1, day, hour, minute, second, 0);
  return new Date(utcMs - HUB_OFFSET_MINUTES * 60_000);
}

/** 在「东八区日历」上加减天数，跨月跨年正确。 */
export function addZonedDays(date: CivilDate, days: number): CivilDate {
  const stamped = new Date(Date.UTC(date.year, date.month - 1, date.day + days));
  return {
    year: stamped.getUTCFullYear(),
    month: stamped.getUTCMonth() + 1,
    day: stamped.getUTCDate(),
  };
}

/** 东八区日期比较用的可排序整数：YYYYMMDD。 */
export function zonedDayNumber(date: CivilDate): number {
  return date.year * 10000 + date.month * 100 + date.day;
}

/** 东八区日期 + 时刻 → 绝对时刻。 */
export function instantOf(date: CivilDate, hour = 0, minute = 0): Date {
  return zonedInstant(date.year, date.month, date.day, hour, minute);
}

/** 绝对时刻 → 带 +08:00 的 ISO 字符串，例如 2026-12-01T21:12:15+08:00。 */
export function toShanghaiIso(instant: Date): string {
  const p = zonedParts(instant);
  const pad = (n: number) => `${n}`.padStart(2, "0");
  return `${p.year}-${pad(p.month)}-${pad(p.day)}T${pad(p.hour)}:${pad(p.minute)}:${pad(p.second)}${HUB_OFFSET_LABEL}`;
}

/** 绝对时刻 → 「2026-12-01 21:12」形式的东八区字符串。 */
export function formatZonedDateTime(instant: Date): string {
  const p = zonedParts(instant);
  const pad = (n: number) => `${n}`.padStart(2, "0");
  return `${p.year}-${pad(p.month)}-${pad(p.day)} ${pad(p.hour)}:${pad(p.minute)}`;
}

/** 绝对时刻 → 「12/01 21:12」形式的东八区短标签（UI 用）。 */
export function formatZonedShort(instant: Date): string {
  const p = zonedParts(instant);
  const pad = (n: number) => `${n}`.padStart(2, "0");
  return `${pad(p.month)}/${pad(p.day)} ${pad(p.hour)}:${pad(p.minute)}`;
}

/** 传给大模型的「当前时间」文本，明确带出时区，避免 UTC 歧义。 */
export function nowForPrompt(instant: Date = new Date()): string {
  const weekday = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"][zonedParts(instant).weekday];
  return `${toShanghaiIso(instant)}（北京时间 ${weekday}，时区固定 UTC+8）`;
}
