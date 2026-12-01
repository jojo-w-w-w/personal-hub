import type { ReviewType, Task } from "@/lib/types";
import { addDays, dayKey, startOfDay, weekRangeLabel } from "@/lib/utils";

const WEEKDAY = new Intl.DateTimeFormat("zh-CN", { weekday: "long" });

function doneList(tasks: Task[], limit = 12): string {
  if (tasks.length === 0) return "- （暂无已完成待办，可在工作台勾选完成后再导入）";
  return tasks
    .slice(0, limit)
    .map((task) => `- [x] ${task.title}${task.completed_at ? `（${dayKey(task.completed_at)} 完成）` : ""}`)
    .join("\n");
}

export function dailyTemplate(now = new Date(), tasks: Task[] = []): string {
  const date = startOfDay(now);
  return `# 日复盘 · ${dayKey(date)} ${WEEKDAY.format(date)}

## 今天做成了什么
${doneList(tasks.filter((task) => task.completed_at && dayKey(task.completed_at) === dayKey(date)))}

## 卡住的地方
- 

## 今天学到的一件事
- 

## 明天的第一件事
- 

## 情绪 / 精力（1–5）
- 精力：3
- 情绪：平稳
`;
}

export function weeklyTemplate(now = new Date(), tasks: Task[] = []): string {
  const start = startOfDay(now);
  const from = start.getTime() - 6 * 24 * 60 * 60 * 1000;
  const week = tasks.filter((task) => task.completed_at && new Date(task.completed_at).getTime() >= from);
  const payload = tasks.filter((task) => !task.completed_at);

  return `# 周复盘 · ${weekRangeLabel(start)}
> ${WEEKDAY.format(start)}，覆盖 ${dayKey(addDays(start, -6))} → ${dayKey(start)}

## Keep · 值得继续保持
- 

## Problem · 卡住或效率低的地方
- 

## Try · 下周想试的一件事
- 

## 本周完成（${week.length}）
${doneList(week)}

## 还在推进（${payload.length}）
${payload
  .slice(0, 10)
  .map((task) => `- [ ] ${task.title}`)
  .join("\n") || "- （无）"}
`;
}

export function projectTemplate(projectName = "未命名项目", tasks: Task[] = []): string {
  return `# 项目复盘 · ${projectName}

## 目标与预期结果
- 目标：
- 实际：

## 做对了什么（可复用）
- 

## 踩过的坑
- 

## 过程数据
${doneList(tasks, 20)}

## 下次怎么做
- [ ] 
`;
}

export function buildTemplate(
  type: ReviewType,
  context: { now?: Date; tasks?: Task[]; projectName?: string } = {},
): string {
  const now = context.now ?? new Date();
  const tasks = context.tasks ?? [];
  if (type === "daily") return dailyTemplate(now, tasks);
  if (type === "weekly") return weeklyTemplate(now, tasks);
  return projectTemplate(context.projectName, tasks);
}

export const REVIEW_TEMPLATE_LABELS: Record<ReviewType, string> = {
  daily: "日复盘模板",
  weekly: "周复盘 KPT 模板",
  project: "项目复盘模板",
};
