"use client";

import { ArrowUpRight, Focus, Star, X } from "lucide-react";

import type { Task } from "@/lib/types";
import { cn, dueState } from "@/lib/utils";

import { DUE_DOT_CLASS, DUE_TONE_CLASS } from "./ui";

export function FocusTop3({
  tasks,
  busyIds,
  onToggle,
  onUnpin,
  onEdit,
}: {
  tasks: Task[];
  busyIds: Set<string>;
  onToggle: (task: Task) => void;
  onUnpin: (task: Task) => void;
  onEdit: (task: Task) => void;
}) {
  const pinned = tasks
    .filter((task) => task.pinned && task.status !== "done")
    .sort((a, b) => (a.due_at ?? "9999").localeCompare(b.due_at ?? "9999"))
    .slice(0, 3);

  const slots = Array.from({ length: Math.max(3 - pinned.length, 0) });

  return (
    <section className="glass-card p-4 sm:p-5" aria-label="今日聚焦 Top 3">
      <div className="flex items-center gap-2">
        <Focus className="size-4 text-[var(--warn)]" aria-hidden />
        <h2 className="text-sm font-semibold tracking-tight">今日聚焦 Top 3</h2>
        <span className="text-[11px] text-[var(--text-muted)]">星标即置顶</span>
        {tasks.filter((task) => task.pinned).length > 3 ? (
          <span className="ml-auto text-[11px] text-[var(--text-muted)]">已置顶更多，仅显示前 3</span>
        ) : null}
      </div>

      <ol className="mt-3 space-y-1.5">
        {pinned.map((task, index) => {
          const due = dueState(task.due_at);
          return (
            <li
              key={task.id}
              className="flex items-center gap-2.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-2.5 py-2"
            >
              <span className="grid size-6 shrink-0 place-items-center rounded-lg bg-[color-mix(in_srgb,var(--warn)_14%,transparent)] text-[11px] font-semibold text-[var(--warn)]">
                {index + 1}
              </span>
              <button
                type="button"
                onClick={() => onToggle(task)}
                disabled={busyIds.has(task.id)}
                className="min-w-0 flex-1 text-left"
                aria-label="完成这条待办"
              >
                <span className="block truncate text-sm">{task.title}</span>
                <span className="mt-0.5 flex items-center gap-1.5 text-[11px] text-[var(--text-muted)]">
                  <span className={cn("size-1.5 rounded-full", DUE_DOT_CLASS[due.tone])} />
                  <span className={DUE_TONE_CLASS[due.tone]}>{due.label}</span>
                </span>
              </button>
              <button
                type="button"
                className="icon-btn size-7 text-[var(--text-muted)]"
                onClick={() => onEdit(task)}
                aria-label="编辑"
              >
                <ArrowUpRight className="size-3.5" aria-hidden />
              </button>
              <button
                type="button"
                className="icon-btn size-7 text-[var(--text-muted)] hover:text-[var(--warn)]"
                onClick={() => onUnpin(task)}
                aria-label="取消置顶"
              >
                <X className="size-3.5" aria-hidden />
              </button>
            </li>
          );
        })}

        {slots.map((_, index) => (
          <li
            key={`slot-${index}`}
            className="flex items-center gap-2.5 rounded-xl border border-dashed border-[var(--border)] px-2.5 py-2.5 text-[11px] text-[var(--text-muted)]"
          >
            <span className="grid size-6 shrink-0 place-items-center rounded-lg bg-[var(--surface-soft)] text-[10px]">
              {pinned.length + index + 1}
            </span>
            在下面的看板里点 <Star className="mx-0.5 inline size-3" aria-hidden /> 把待办钉到这里
          </li>
        ))}
      </ol>
    </section>
  );
}
