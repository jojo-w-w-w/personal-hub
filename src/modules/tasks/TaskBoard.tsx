"use client";

import { CalendarDays, ListFilter, Plus } from "lucide-react";

import { TASK_SOURCES, TASK_STATUSES } from "@/lib/constants";
import type { Task, TaskSource, TaskStatus } from "@/lib/types";
import { cn, dayKey, friendlyDay, nextSevenDays, startOfDay, DAY } from "@/lib/utils";

import { TaskRow } from "./TaskRow";

export type BoardView = "list" | "timeline";
export type StatusFilter = TaskStatus | "all";
export type SourceFilter = TaskSource | "all";

interface TaskBoardProps {
  tasks: Task[];
  view: BoardView;
  onViewChange: (view: BoardView) => void;
  statusFilter: StatusFilter;
  onStatusFilterChange: (value: StatusFilter) => void;
  sourceFilter: SourceFilter;
  onSourceFilterChange: (value: SourceFilter) => void;
  busyIds: Set<string>;
  onToggle: (task: Task) => void;
  onPin: (task: Task) => void;
  onEdit: (task: Task) => void;
  onDelete: (task: Task) => void;
  onQuickAdd: (due: Date) => void;
}

const GROUP_ORDER = ["overdue", "today", "tomorrow", "d2", "d3", "d4", "d5", "d6", "later", "nodate", "done"] as const;

function groupKeyOf(task: Task, now: Date): string {
  if (task.status === "done") return "done";
  if (!task.due_at) return "nodate";
  const diff = Math.round((startOfDay(task.due_at).getTime() - startOfDay(now).getTime()) / DAY);
  if (diff < 0) return "overdue";
  if (diff === 0) return "today";
  if (diff === 1) return "tomorrow";
  if (diff <= 6) return `d${diff}`;
  return "later";
}

function groupLabel(key: string, tasks: Task[], now: Date): string {
  const first = tasks.find((task) => task.due_at);
  switch (key) {
    case "overdue":
      return "已逾期";
    case "today":
      return "今天";
    case "tomorrow":
      return "明天";
    case "later":
      return "更远";
    case "nodate":
      return "无截止";
    case "done":
      return "已完成";
    default:
      return first ? friendlyDay(first.due_at, now) : key;
  }
}

export function TaskBoard(props: TaskBoardProps) {
  const {
    tasks,
    view,
    onViewChange,
    statusFilter,
    onStatusFilterChange,
    sourceFilter,
    onSourceFilterChange,
    busyIds,
    onToggle,
    onPin,
    onEdit,
    onDelete,
    onQuickAdd,
  } = props;

  const now = new Date();
  const days = nextSevenDays(now);
  const active = tasks.filter((task) => task.status !== "done");

  const overdue = active
    .filter((task) => task.due_at && new Date(task.due_at) < startOfDay(now))
    .sort((a, b) => (a.due_at ?? "").localeCompare(b.due_at ?? ""));

  const grouped = GROUP_ORDER.map((key) => ({
    key,
    label: "",
    tasks: active
      .filter((task) => groupKeyOf(task, now) === key)
      .sort((a, b) => (a.due_at ?? "9999").localeCompare(b.due_at ?? "9999")),
  })).filter((group) => group.tasks.length > 0);

  const doneTasks = tasks
    .filter((task) => task.status === "done")
    .sort((a, b) => (b.completed_at ?? b.updated_at).localeCompare(a.completed_at ?? a.updated_at));

  return (
    <section className="glass-card p-4 sm:p-5" aria-label="截止日看板">
      <div className="flex flex-wrap items-center gap-2">
        <div className="mr-auto flex items-center gap-2">
          <CalendarDays className="size-4 text-[var(--accent)]" aria-hidden />
          <h2 className="text-sm font-semibold tracking-tight">截止日看板</h2>
          <span className="text-[11px] text-[var(--text-muted)]">{tasks.length} 条</span>
        </div>

        <div className="segmented" role="group" aria-label="看板视图">
          <button type="button" data-active={view === "list"} onClick={() => onViewChange("list")}>
            列表
          </button>
          <button type="button" data-active={view === "timeline"} onClick={() => onViewChange("timeline")}>
            7 天时间轴
          </button>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-1.5">
        <span className="mr-1 inline-flex items-center gap-1 text-[11px] text-[var(--text-muted)]">
          <ListFilter className="size-3" aria-hidden />
          筛选
        </span>
        <button
          type="button"
          className="chip"
          data-active={statusFilter === "all"}
          onClick={() => onStatusFilterChange("all")}
        >
          全部状态
        </button>
        {TASK_STATUSES.map((option) => (
          <button
            key={option.value}
            type="button"
            className="chip"
            data-active={statusFilter === option.value}
            onClick={() => onStatusFilterChange(option.value)}
          >
            {option.label}
          </button>
        ))}
        <span className="mx-1 h-4 w-px bg-[var(--border)]" aria-hidden />
        <button
          type="button"
          className="chip"
          data-active={sourceFilter === "all"}
          onClick={() => onSourceFilterChange("all")}
        >
          全部来源
        </button>
        {TASK_SOURCES.filter((option) => option.value !== "manual").map((option) => (
          <button
            key={option.value}
            type="button"
            className="chip"
            data-active={sourceFilter === option.value}
            onClick={() => onSourceFilterChange(option.value)}
          >
            {option.label}
          </button>
        ))}
      </div>

      {tasks.length === 0 ? (
        <p className="mt-6 rounded-xl border border-dashed border-[var(--border)] px-4 py-8 text-center text-sm text-[var(--text-muted)]">
          当前筛选下没有待办。换个筛选，或者用上面的收集箱记一条。
        </p>
      ) : view === "timeline" ? (
        <div className="mt-4">
          {overdue.length > 0 ? (
            <div className="mb-3 rounded-xl border border-[color-mix(in_srgb,var(--danger)_25%,transparent)] bg-[color-mix(in_srgb,var(--danger)_6%,var(--surface))] p-2.5">
              <p className="mb-1.5 text-[11px] font-medium text-[var(--danger)]">已逾期 {overdue.length} 条</p>
              <div className="flex flex-wrap gap-1.5">
                {overdue.map((task) => (
                  <div key={task.id} className="w-[calc(50%-3px)] sm:w-[180px]">
                    <TaskRow
                      task={task}
                      variant="tile"
                      busy={busyIds.has(task.id)}
                      onToggle={() => onToggle(task)}
                      onPin={() => onPin(task)}
                      onEdit={() => onEdit(task)}
                      onDelete={() => onDelete(task)}
                    />
                  </div>
                ))}
              </div>
            </div>
          ) : null}

          <div className="scroll-x snap-row -mx-1 flex gap-2 px-1 pb-1 lg:mx-0 lg:grid lg:grid-cols-7 lg:overflow-visible lg:px-0">
            {days.map((day) => {
              const key = dayKey(day);
              const dayTasks = active
                .filter((task) => task.due_at && dayKey(task.due_at) === key)
                .sort((a, b) => (a.due_at ?? "").localeCompare(b.due_at ?? ""));
              const isToday = key === dayKey(now);
              return (
                <div
                  key={key}
                  className={cn(
                    "snap-item flex min-w-[152px] flex-col gap-2 rounded-xl border p-2 lg:min-w-0",
                    isToday
                      ? "border-[color-mix(in_srgb,var(--accent)_35%,transparent)] bg-[color-mix(in_srgb,var(--accent)_6%,var(--surface))]"
                      : "border-[var(--border)] bg-[var(--surface-soft)]",
                  )}
                >
                  <div className="flex items-baseline justify-between gap-1">
                    <div>
                      <p className={cn("text-[11px] font-medium", isToday && "text-[var(--accent)]")}>
                        {new Intl.DateTimeFormat("zh-CN", { weekday: "short" }).format(day)}
                      </p>
                      <p className="text-[10px] text-[var(--text-muted)]">
                        {new Intl.DateTimeFormat("zh-CN", { month: "numeric", day: "numeric" }).format(day)}
                      </p>
                    </div>
                    <span className="text-[10px] text-[var(--text-muted)]">{dayTasks.length}</span>
                  </div>

                  <div className="flex flex-1 flex-col gap-1.5">
                    {dayTasks.map((task) => (
                      <TaskRow
                        key={task.id}
                        task={task}
                        variant="tile"
                        busy={busyIds.has(task.id)}
                        onToggle={() => onToggle(task)}
                        onPin={() => onPin(task)}
                        onEdit={() => onEdit(task)}
                        onDelete={() => onDelete(task)}
                      />
                    ))}
                    {dayTasks.length === 0 ? (
                      <p className="rounded-lg border border-dashed border-[var(--border)] px-2 py-3 text-center text-[10px] text-[var(--text-muted)]">
                        空
                      </p>
                    ) : null}
                  </div>

                  <button
                    type="button"
                    onClick={() => onQuickAdd(day)}
                    className="mt-0.5 inline-flex items-center justify-center gap-1 rounded-lg py-1 text-[10px] text-[var(--text-muted)] transition-colors hover:bg-[var(--surface)] hover:text-[var(--accent)]"
                  >
                    <Plus className="size-3" aria-hidden />
                    加一条
                  </button>
                </div>
              );
            })}
          </div>

          {active.some((task) => !task.due_at) ? (
            <p className="mt-3 text-[11px] text-[var(--text-muted)]">
              还有 {active.filter((task) => !task.due_at).length} 条没有截止时间，切到「列表」查看。
            </p>
          ) : null}
        </div>
      ) : (
        <div className="mt-4 space-y-5">
          {grouped.map((group) => (
            <div key={group.key}>
              <div className="mb-2 flex items-center gap-2">
                <p className="text-xs font-medium text-[var(--text-soft)]">{groupLabel(group.key, group.tasks, now)}</p>
                <span className="text-[11px] text-[var(--text-muted)]">{group.tasks.length}</span>
                <span className="h-px flex-1 bg-[var(--border)]" aria-hidden />
              </div>
              <div className="space-y-1.5">
                {group.tasks.map((task) => (
                  <TaskRow
                    key={task.id}
                    task={task}
                    busy={busyIds.has(task.id)}
                    onToggle={() => onToggle(task)}
                    onPin={() => onPin(task)}
                    onEdit={() => onEdit(task)}
                    onDelete={() => onDelete(task)}
                  />
                ))}
              </div>
            </div>
          ))}

          {doneTasks.length > 0 ? (
            <details className="rounded-xl border border-[var(--border)] bg-[var(--surface-soft)] px-3 py-2">
              <summary className="cursor-pointer text-xs text-[var(--text-muted)]">
                已完成 {doneTasks.length} 条（点击展开）
              </summary>
              <div className="mt-2 space-y-1.5">
                {doneTasks.slice(0, 30).map((task) => (
                  <TaskRow
                    key={task.id}
                    task={task}
                    busy={busyIds.has(task.id)}
                    onToggle={() => onToggle(task)}
                    onPin={() => onPin(task)}
                    onEdit={() => onEdit(task)}
                    onDelete={() => onDelete(task)}
                  />
                ))}
              </div>
            </details>
          ) : null}
        </div>
      )}

      {tasks.length > 0 && grouped.length === 0 && doneTasks.length === 0 ? (
        <p className="mt-4 text-xs text-[var(--text-muted)]">没有未完成项，享受一下。</p>
      ) : null}
    </section>
  );
}
