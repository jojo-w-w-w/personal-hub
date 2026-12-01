"use client";

import { useState } from "react";
import { Loader2, Save } from "lucide-react";

import { Modal } from "@/components/ui/Modal";
import { TASK_PRIORITIES, TASK_SOURCES, TASK_STATUSES } from "@/lib/constants";
import type { Task, TaskInput } from "@/lib/types";
import { fromDateTimeInput, toDateTimeInput } from "@/lib/utils";

interface TaskDialogProps {
  open: boolean;
  task?: Task | null;
  submitting?: boolean;
  error?: string | null;
  onClose: () => void;
  onSubmit: (input: TaskInput) => Promise<void> | void;
}

export function TaskDialog({ open, task, submitting, error, onClose, onSubmit }: TaskDialogProps) {
  const [title, setTitle] = useState("");
  const [notes, setNotes] = useState("");
  const [due, setDue] = useState("");
  const [priority, setPriority] = useState<TaskInput["priority"]>("normal");
  const [status, setStatus] = useState<TaskInput["status"]>("todo");
  const [source, setSource] = useState<TaskInput["source"]>("manual");
  const [tags, setTags] = useState("");
  const [pinned, setPinned] = useState(false);

  // 打开时把传入的 task 灌进表单。
  // 用「渲染期同步」而不是 useEffect：effect 里 setState 会多渲染一轮并触发
  // react-hooks/set-state-in-effect；这里按 React 官方推荐的「props 变化时调整 state」写法。
  const openKey = open ? (task?.id ?? "new") : null;
  const [lastKey, setLastKey] = useState<string | null>(null);
  if (openKey !== lastKey) {
    setLastKey(openKey);
    if (openKey !== null) {
      setTitle(task?.title ?? "");
      setNotes(task?.notes ?? "");
      setDue(toDateTimeInput(task?.due_at));
      setPriority(task?.priority ?? "normal");
      setStatus(task?.status ?? "todo");
      setSource(task?.source ?? "manual");
      setTags((task?.tags ?? []).join(", "));
      setPinned(task?.pinned ?? false);
    }
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) return;

    await onSubmit({
      title: trimmed,
      notes: notes.trim() ? notes.trim() : null,
      due_at: fromDateTimeInput(due),
      priority,
      status,
      source,
      pinned,
      tags: tags
        .split(/[,，\s]+/)
        .map((tag) => tag.replace(/^#/, "").trim())
        .filter(Boolean)
        .slice(0, 6),
    });
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={task ? "编辑待办" : "记一条待办"}
      description={task ? "改完保存会立刻同步到其他设备。" : "标题必填，其余可以以后补。"}
      footer={
        <>
          <button type="button" className="btn btn-ghost" onClick={onClose} disabled={submitting}>
            取消
          </button>
          <button type="submit" form="task-form" className="btn btn-primary" disabled={submitting}>
            {submitting ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Save className="size-4" aria-hidden />}
            {task ? "保存" : "创建"}
          </button>
        </>
      }
    >
      <form id="task-form" className="space-y-3.5" onSubmit={handleSubmit}>
        <div>
          <label className="label" htmlFor="task-title">
            标题
          </label>
          <input
            id="task-title"
            className="field"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="例如：写完 Personal Hub 部署文档"
            maxLength={200}
            required
            autoFocus
          />
        </div>

        <div className="grid gap-3.5 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="task-due">
              截止时间
            </label>
            <input
              id="task-due"
              type="datetime-local"
              className="field"
              value={due}
              onChange={(event) => setDue(event.target.value)}
            />
          </div>
          <div>
            <label className="label" htmlFor="task-status">
              状态
            </label>
            <select
              id="task-status"
              className="select"
              value={status}
              onChange={(event) => setStatus(event.target.value as TaskInput["status"])}
            >
              {TASK_STATUSES.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid gap-3.5 sm:grid-cols-2">
          <div>
            <span className="label">优先级</span>
            <div className="segmented w-full">
              {TASK_PRIORITIES.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  data-active={priority === option.value}
                  onClick={() => setPriority(option.value)}
                  className="flex-1"
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="label" htmlFor="task-source">
              来源
            </label>
            <select
              id="task-source"
              className="select"
              value={source}
              onChange={(event) => setSource(event.target.value as TaskInput["source"])}
            >
              {TASK_SOURCES.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="label" htmlFor="task-notes">
            备注
          </label>
          <textarea
            id="task-notes"
            className="textarea"
            rows={3}
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            placeholder="补充上下文、链接、验收标准…"
          />
        </div>

        <div>
          <label className="label" htmlFor="task-tags">
            标签（逗号分隔）
          </label>
          <input
            id="task-tags"
            className="field"
            value={tags}
            onChange={(event) => setTags(event.target.value)}
            placeholder="工作, 个人"
          />
        </div>

        <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-[var(--border)] bg-[var(--surface-soft)] px-3 py-2.5">
          <input
            type="checkbox"
            className="size-4 accent-[var(--accent)]"
            checked={pinned}
            onChange={(event) => setPinned(event.target.checked)}
          />
          <span className="text-sm">加入「今日聚焦 Top 3」</span>
        </label>

        {error ? (
          <p role="alert" className="text-xs leading-relaxed text-[var(--danger)]">
            {error}
          </p>
        ) : null}
      </form>
    </Modal>
  );
}
