"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AlertCircle, CheckCircle2, ListTodo, Plus, Radio, Timer } from "lucide-react";

import { useAuth } from "@/components/providers/AuthProvider";
import { useToast } from "@/components/providers/ToastProvider";
import { LoadingRows, SetupNotice, StatCard } from "@/components/ui/primitives";
import { createTask, deleteTask, listTasks, setTaskPinned, updateTask } from "@/lib/data/tasks";
import { subscribeTable, type SyncStatus } from "@/lib/realtime";
import type { Task, TaskInput } from "@/lib/types";
import { cn, HOUR } from "@/lib/utils";

import { DataSourcesDialog } from "./DataSourcesDialog";
import { FocusTop3 } from "./FocusTop3";
import { InboxComposer } from "./InboxComposer";
import { TaskBoard, type BoardView, type SourceFilter, type StatusFilter } from "./TaskBoard";
import { TaskDialog } from "./TaskDialog";

export function TasksWorkbench() {
  const { user, ready, configured } = useAuth();
  const { toast } = useToast();

  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [syncState, setSyncState] = useState<SyncStatus>("connecting");
  const [busyIds, setBusyIds] = useState<Set<string>>(new Set());

  const [view, setView] = useState<BoardView>("list");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [sourceFilter, setSourceFilter] = useState<SourceFilter>("all");

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Task | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [dialogError, setDialogError] = useState<string | null>(null);
  const [sourcesOpen, setSourcesOpen] = useState(false);
  const [presetDue, setPresetDue] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());

  const loadRef = useRef<() => void>(() => {});

  const load = useCallback(
    async (silent = false) => {
      if (!user) return;
      if (!silent) setLoading(true);
      try {
        const rows = await listTasks();
        setTasks(rows);
        setError(null);
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : "读取待办失败");
      } finally {
        setLoading(false);
      }
    },
    [user],
  );

  useEffect(() => {
    loadRef.current = () => void load(true);
  }, [load]);

  // 首次进入：拉一次全量数据。放到微任务里执行，避免在 effect 同步阶段触发级联渲染。
  useEffect(() => {
    if (!user) return;
    let alive = true;
    void Promise.resolve().then(() => {
      if (alive) void load();
    });
    return () => {
      alive = false;
    };
  }, [user, load]);

  // Realtime：其它端改了 tasks 就静默重拉
  useEffect(() => {
    if (!user) return;
    let timer: number | undefined;
    const unsubscribe = subscribeTable({
      table: "tasks",
      filter: `owner_id=eq.${user.id}`,
      onChange: () => {
        window.clearTimeout(timer);
        timer = window.setTimeout(() => loadRef.current(), 260);
      },
      onStatus: setSyncState,
    });
    return () => {
      window.clearTimeout(timer);
      unsubscribe();
    };
  }, [user]);

  // 每分钟刷新一次相对时间（「48h 临期」会随时间变化）
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => window.clearInterval(id);
  }, []);

  const stats = useMemo(() => {
    const pending = tasks.filter((task) => task.status !== "done");
    const soon = pending.filter(
      (task) => task.due_at && new Date(task.due_at).getTime() - now <= 48 * HOUR,
    );
    const done = tasks.filter((task) => task.status === "done");
    return { pending: pending.length, soon: soon.length, done: done.length };
  }, [tasks, now]);

  const filtered = useMemo(
    () =>
      tasks.filter((task) => {
        if (statusFilter !== "all" && task.status !== statusFilter) return false;
        if (sourceFilter !== "all" && task.source !== sourceFilter) return false;
        return true;
      }),
    [tasks, statusFilter, sourceFilter],
  );

  function markBusy(id: string, busy: boolean) {
    setBusyIds((prev) => {
      const next = new Set(prev);
      if (busy) next.add(id);
      else next.delete(id);
      return next;
    });
  }

  async function handleToggle(task: Task) {
    const nextStatus = task.status === "done" ? "todo" : "done";
    setTasks((prev) =>
      prev.map((item) =>
        item.id === task.id
          ? { ...item, status: nextStatus, completed_at: nextStatus === "done" ? new Date().toISOString() : null }
          : item,
      ),
    );
    markBusy(task.id, true);
    try {
      const updated = await updateTask(task.id, { status: nextStatus });
      setTasks((prev) => prev.map((item) => (item.id === task.id ? updated : item)));
    } catch (cause) {
      toast(cause instanceof Error ? cause.message : "更新失败", "error");
      void load(true);
    } finally {
      markBusy(task.id, false);
    }
  }

  async function handlePin(task: Task) {
    const pinned = !task.pinned;
    setTasks((prev) => prev.map((item) => (item.id === task.id ? { ...item, pinned } : item)));
    try {
      await setTaskPinned(task.id, pinned);
      toast(pinned ? "已置顶到今日聚焦" : "已取消置顶");
    } catch (cause) {
      toast(cause instanceof Error ? cause.message : "置顶失败", "error");
      void load(true);
    }
  }

  async function handleDelete(task: Task) {
    if (!window.confirm(`删除「${task.title}」？该操作不可撤销。`)) return;
    setTasks((prev) => prev.filter((item) => item.id !== task.id));
    try {
      await deleteTask(task.id);
      toast("已删除");
    } catch (cause) {
      toast(cause instanceof Error ? cause.message : "删除失败", "error");
      void load(true);
    }
  }

  function openCreate(due?: Date | null) {
    setEditing(null);
    setPresetDue(due ? due.toISOString() : null);
    setDialogError(null);
    setDialogOpen(true);
  }

  function openEdit(task: Task) {
    setEditing(task);
    setPresetDue(null);
    setDialogError(null);
    setDialogOpen(true);
  }

  async function handleSubmit(input: TaskInput) {
    setSubmitting(true);
    setDialogError(null);
    try {
      if (editing) {
        const updated = await updateTask(editing.id, input);
        setTasks((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
        toast("已保存");
      } else {
        const created = await createTask(presetDue ? { ...input, due_at: presetDue } : input);
        setTasks((prev) => [created, ...prev]);
        toast("已新增待办");
      }
      setDialogOpen(false);
      setEditing(null);
      setPresetDue(null);
    } catch (cause) {
      setDialogError(cause instanceof Error ? cause.message : "保存失败");
    } finally {
      setSubmitting(false);
    }
  }

  if (!configured) {
    return (
      <div className="space-y-4">
        <PageHeader syncState={syncState} onOpenSources={() => setSourcesOpen(true)} onCreate={() => openCreate()} />
        <SetupNotice
          title="待办工作台需要连接 Supabase"
          body="填好 .env.local 里的两个 NEXT_PUBLIC 变量，并在 Supabase SQL Editor 执行 supabase/schema.sql，刷新页面即可使用。"
        />
      </div>
    );
  }

  if (ready && !user) {
    return (
      <div className="glass-card p-6 text-center">
        <p className="text-sm font-medium">待办工作台需要登录</p>
        <p className="mt-1 text-xs text-[var(--text-muted)]">登录后即可使用收集箱、今日聚焦与多端实时看板。</p>
        <a href="/login?next=/dashboard" className="btn btn-primary mt-4">
          去登录
        </a>
      </div>
    );
  }

  return (
    <div className="space-y-3.5">
      <PageHeader syncState={syncState} onOpenSources={() => setSourcesOpen(true)} onCreate={() => openCreate()} />

      <div className="grid grid-cols-3 gap-2.5">
        <StatCard label="待办" value={stats.pending} hint="未完成" tone="accent" icon={ListTodo} />
        <StatCard label="48h 临期" value={stats.soon} hint="含已逾期" tone="warn" icon={Timer} />
        <StatCard label="已完成" value={stats.done} hint="累计" tone="ok" icon={CheckCircle2} />
      </div>

      {error ? (
        <p className="flex items-start gap-2 rounded-xl border border-[color-mix(in_srgb,var(--danger)_30%,transparent)] bg-[color-mix(in_srgb,var(--danger)_8%,transparent)] px-3 py-2 text-xs text-[var(--danger)]">
          <AlertCircle className="mt-0.5 size-3.5 shrink-0" aria-hidden />
          {error}
        </p>
      ) : null}

      <InboxComposer
        onCreated={(created) => {
          setTasks((prev) => [...created, ...prev]);
          void load(true);
        }}
      />

      <FocusTop3
        tasks={tasks}
        busyIds={busyIds}
        onToggle={handleToggle}
        onUnpin={handlePin}
        onEdit={openEdit}
      />

      {loading ? (
        <div className="glass-card p-4">
          <LoadingRows rows={4} />
        </div>
      ) : (
        <TaskBoard
          tasks={filtered}
          view={view}
          onViewChange={setView}
          statusFilter={statusFilter}
          onStatusFilterChange={setStatusFilter}
          sourceFilter={sourceFilter}
          onSourceFilterChange={setSourceFilter}
          busyIds={busyIds}
          onToggle={handleToggle}
          onPin={handlePin}
          onEdit={openEdit}
          onDelete={handleDelete}
          onQuickAdd={(due) => openCreate(due)}
        />
      )}

      <TaskDialog
        open={dialogOpen}
        task={editing}
        submitting={submitting}
        error={dialogError}
        onClose={() => {
          setDialogOpen(false);
          setEditing(null);
          setPresetDue(null);
        }}
        onSubmit={handleSubmit}
      />

      <DataSourcesDialog
        open={sourcesOpen}
        onClose={() => setSourcesOpen(false)}
        syncState={syncState}
        taskCount={tasks.length}
      />
    </div>
  );
}

function PageHeader({
  syncState,
  onOpenSources,
  onCreate,
}: {
  syncState: SyncStatus;
  onOpenSources: () => void;
  onCreate: () => void;
}) {
  const live = syncState === "live";
  return (
    <div className="flex flex-wrap items-center gap-2.5">
      <div className="mr-auto min-w-0">
        <h1 className="text-lg font-semibold tracking-tight sm:text-xl">待办工作台</h1>
        <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">
          收集 → 聚焦 → 按截止日推进，改完立刻同步到其它设备。
        </p>
      </div>

      <button
        type="button"
        onClick={onOpenSources}
        className="btn btn-ghost btn-sm"
        title="数据源与同步状态"
      >
        <span className="relative flex size-2">
          <span
            className={cn(
              "absolute inline-flex size-2 rounded-full",
              live ? "animate-ping bg-[var(--ok)]" : "bg-[var(--text-muted)]",
            )}
          />
          <span
            className={cn(
              "relative inline-flex size-2 rounded-full",
              syncState === "live"
                ? "bg-[var(--ok)]"
                : syncState === "connecting"
                  ? "bg-[var(--warn)]"
                  : syncState === "error"
                    ? "bg-[var(--danger)]"
                    : "bg-[var(--text-muted)]",
            )}
          />
        </span>
        <Radio className="size-3.5" aria-hidden />
        数据源
      </button>


      <button type="button" className="btn btn-primary btn-sm" onClick={onCreate}>
        <Plus className="size-3.5" aria-hidden />
        记待办
      </button>
    </div>
  );
}
