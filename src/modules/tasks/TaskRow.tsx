"use client";

import { Check, Loader2, Pencil, Star, Trash2 } from "lucide-react";

import { optionLabel } from "@/lib/constants";
import { TASK_SOURCES } from "@/lib/constants";
import type { Task } from "@/lib/types";
import { cn, dueState, formatDateTime } from "@/lib/utils";

import { DUE_DOT_CLASS, DUE_TONE_CLASS, DUE_TILE_CLASS } from "./ui";

interface TaskRowProps {
  task: Task;
  busy?: boolean;
  variant?: "list" | "tile";
  onToggle: () => void;
  onPin: () => void;
  onEdit: () => void;
  onDelete: () => void;
}

export function TaskRow({
  task,
  busy,
  variant = "list",
  onToggle,
  onPin,
  onEdit,
  onDelete,
}: TaskRowProps) {
  const done = task.status === "done";
  const due = dueState(task.due_at);
  const sourceLabel = optionLabel(TASK_SOURCES, task.source);

  if (variant === "tile") {
    return (
      <button
        type="button"
        onClick={onEdit}
        className={cn(
          "group w-full rounded-xl border px-2.5 py-2 text-left transition-all",
          DUE_TILE_CLASS[due.tone],
          "hover:-translate-y-px hover:shadow-sm",
        )}
        title={task.title}
      >
        <span
          className={cn(
            "block truncate text-[13px] leading-snug",
            done && "text-[var(--text-muted)] line-through",
          )}
        >
          {task.title}
        </span>
        <span className="mt-1 flex items-center gap-1.5 text-[11px] text-[var(--text-muted)]">
          <span className={cn("size-1.5 shrink-0 rounded-full", DUE_DOT_CLASS[due.tone])} />
          <span className={cn("truncate", DUE_TONE_CLASS[due.tone])}>{due.label}</span>
        </span>
      </button>
    );
  }

  return (
    <div
      className={cn(
        "group flex items-start gap-2.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 transition-all",
        "hover:border-[var(--border-strong)] hover:shadow-sm",
        done && "opacity-65",
      )}
    >
      <button
        type="button"
        onClick={onToggle}
        disabled={busy}
        aria-label={done ? "标记为未完成" : "标记为已完成"}
        aria-pressed={done}
        className={cn(
          "mt-0.5 grid size-5 shrink-0 place-items-center rounded-md border transition-colors",
          done
            ? "border-[var(--accent)] bg-[var(--accent)] text-white"
            : "border-[var(--border-strong)] bg-transparent hover:border-[var(--accent)]",
        )}
      >
        {busy ? (
          <Loader2 className="size-3 animate-spin" aria-hidden />
        ) : done ? (
          <Check className="size-3.5" strokeWidth={3} aria-hidden />
        ) : null}
      </button>

      <div className="min-w-0 flex-1">
        <p
          className={cn(
            "break-words text-sm leading-snug",
            done && "text-[var(--text-muted)] line-through",
          )}
        >
          {task.title}
        </p>

        <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] text-[var(--text-muted)]">
          <span className={cn("inline-flex items-center gap-1", DUE_TONE_CLASS[due.tone])}>
            <span className={cn("size-1.5 rounded-full", DUE_DOT_CLASS[due.tone])} />
            {due.label}
          </span>
          {task.source !== "manual" ? <span>来自 {sourceLabel}</span> : null}
          {task.priority === "high" ? (
            <span className="text-[var(--danger)]">高优先</span>
          ) : null}
          {task.tags.slice(0, 3).map((tag) => (
            <span key={tag} className="tag">
              #{tag}
            </span>
          ))}
          {task.notes ? (
            <span className="hidden truncate text-[var(--text-muted)] sm:inline">
              {task.notes.slice(0, 40)}
            </span>
          ) : null}
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-0.5">
        <button
          type="button"
          onClick={onPin}
          aria-label={task.pinned ? "取消聚焦" : "加入今日聚焦"}
          aria-pressed={task.pinned}
          className={cn(
            "icon-btn size-8",
            task.pinned ? "text-[var(--warn)]" : "text-[var(--text-muted)]",
          )}
        >
          <Star className={cn("size-4", task.pinned && "fill-current")} aria-hidden />
        </button>
        <button
          type="button"
          onClick={onEdit}
          aria-label="编辑待办"
          className="icon-btn size-8 text-[var(--text-muted)]"
        >
          <Pencil className="size-3.5" aria-hidden />
        </button>
        <button
          type="button"
          onClick={onDelete}
          aria-label="删除待办"
          className="icon-btn size-8 text-[var(--text-muted)] hover:text-[var(--danger)]"
        >
          <Trash2 className="size-3.5" aria-hidden />
        </button>
      </div>

      <span className="sr-only">{formatDateTime(task.due_at)}</span>
    </div>
  );
}
