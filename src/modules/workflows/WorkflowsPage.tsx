"use client";

import { useMemo, useState } from "react";
import { Check, Copy, Eye, Lock, Pencil, Plus, Search, Trash2, Wand2 } from "lucide-react";

import { useAuth } from "@/components/providers/AuthProvider";
import { useToast } from "@/components/providers/ToastProvider";
import { Modal } from "@/components/ui/Modal";
import { EmptyState, SectionTitle, SetupNotice } from "@/components/ui/primitives";
import { WORKFLOW_CATEGORIES, optionLabel } from "@/lib/constants";
import { copyText } from "@/lib/export";
import { createWorkflow, deleteWorkflow, updateWorkflow } from "@/lib/data/workflows";
import type { Workflow, WorkflowCategory, WorkflowInput } from "@/lib/types";
import { cn, excerptOf, formatDate } from "@/lib/utils";

import { WorkflowEditor } from "./WorkflowEditor";

type CategoryFilter = "all" | WorkflowCategory;

export function WorkflowsPage({
  initialWorkflows,
  configured,
}: {
  initialWorkflows: Workflow[];
  configured: boolean;
}) {
  const { user } = useAuth();
  const { toast } = useToast();

  const [items, setItems] = useState<Workflow[]>(initialWorkflows);
  const [category, setCategory] = useState<CategoryFilter>("all");
  const [search, setSearch] = useState("");
  const [openOnly, setOpenOnly] = useState(false);

  const [selected, setSelected] = useState<Workflow | null>(null);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editing, setEditing] = useState<Workflow | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [editorError, setEditorError] = useState<string | null>(null);

  const isOwner = Boolean(user);

  const filtered = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return items.filter((item) => {
      if (category !== "all" && item.category !== category) return false;
      if (openOnly && !item.is_public) return false;
      if (needle) {
        const haystack = `${item.title} ${item.description ?? ""} ${item.content} ${item.tags.join(" ")}`.toLowerCase();
        if (!haystack.includes(needle)) return false;
      }
      return true;
    });
  }, [items, category, openOnly, search]);

  async function save(input: WorkflowInput) {
    setSubmitting(true);
    setEditorError(null);
    try {
      if (editing) {
        const updated = await updateWorkflow(editing.id, input);
        setItems((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
        toast("已保存");
      } else {
        const created = await createWorkflow(input);
        setItems((prev) => [created, ...prev]);
        toast("已加入工具箱");
      }
      setEditorOpen(false);
      setEditing(null);
    } catch (cause) {
      setEditorError(cause instanceof Error ? cause.message : "保存失败");
    } finally {
      setSubmitting(false);
    }
  }

  async function remove(item: Workflow) {
    if (!window.confirm(`删除「${item.title}」？`)) return;
    try {
      await deleteWorkflow(item.id);
      setItems((prev) => prev.filter((row) => row.id !== item.id));
      setSelected(null);
      toast("已删除");
    } catch (cause) {
      toast(cause instanceof Error ? cause.message : "删除失败", "error");
    }
  }

  return (
    <div className="space-y-3.5">
      <div className="flex flex-wrap items-center gap-2.5">
        <div className="mr-auto min-w-0">
          <h1 className="text-lg font-semibold tracking-tight sm:text-xl">AI 工具箱</h1>
          <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">
            提示词模板、模型评测、自动化脚本与工具配置，一键复制即用。
          </p>
        </div>
        {isOwner ? (
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => {
              setEditing(null);
              setEditorError(null);
              setEditorOpen(true);
            }}
          >
            <Plus className="size-3.5" aria-hidden />
            新增工具
          </button>
        ) : null}
      </div>

      {!configured ? (
        <SetupNotice
          title="工具箱需要连接 Supabase"
          body="填好 .env.local 并在 Supabase SQL Editor 执行 supabase/schema.sql，公开工具就会展示在这里。"
        />
      ) : null}

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-[minmax(0,1fr)_auto]">
        <label className="relative block">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-[var(--text-muted)]" aria-hidden />
          <input
            className="field pl-8"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="搜索提示词、脚本、评测结论…"
            type="search"
          />
        </label>
        <button
          type="button"
          className="chip justify-center"
          data-active={openOnly}
          onClick={() => setOpenOnly((prev) => !prev)}
        >
          <Eye className="size-3.5" aria-hidden />
          只看公开
        </button>
      </div>

      <div className="flex flex-wrap gap-1.5">
        <button type="button" className="chip" data-active={category === "all"} onClick={() => setCategory("all")}>
          全部
        </button>
        {WORKFLOW_CATEGORIES.map((option) => (
          <button
            key={option.value}
            type="button"
            className="chip"
            data-active={category === option.value}
            onClick={() => setCategory(option.value)}
          >
            {option.label}
          </button>
        ))}
      </div>

      <SectionTitle title="全部工具" hint={`${filtered.length} 个`} />

      {filtered.length === 0 ? (
        <EmptyState
          icon={Wand2}
          title={configured ? "没有匹配的工具" : "还没有工具"}
          body={isOwner ? "点右上角「新增工具」，把常用提示词和脚本收进来。" : "主人还没公开任何工具。"}
        />
      ) : (
        <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
          {filtered.map((item) => (
            <WorkflowCard
              key={item.id}
              item={item}
              isOwner={isOwner && item.owner_id === user?.id}
              onOpen={() => setSelected(item)}
              onEdit={() => {
                setEditing(item);
                setEditorError(null);
                setEditorOpen(true);
              }}
              onDelete={() => remove(item)}
            />
          ))}
        </div>
      )}

      <WorkflowDetail item={selected} onClose={() => setSelected(null)} />

      <WorkflowEditor
        open={editorOpen}
        workflow={editing}
        submitting={submitting}
        error={editorError}
        onClose={() => {
          setEditorOpen(false);
          setEditing(null);
        }}
        onSubmit={save}
      />
    </div>
  );
}

function WorkflowCard({
  item,
  isOwner,
  onOpen,
  onEdit,
  onDelete,
}: {
  item: Workflow;
  isOwner: boolean;
  onOpen: () => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const { toast } = useToast();
  const [copied, setCopied] = useState(false);

  return (
    <article className="glass-card group flex flex-col gap-2 p-4">
      <div className="flex items-start gap-2">
        <button type="button" onClick={onOpen} className="min-w-0 flex-1 text-left">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="badge text-[var(--accent)]">{optionLabel(WORKFLOW_CATEGORIES, item.category)}</span>
            {item.is_public ? (
              <Eye className="size-3 text-[var(--text-muted)]" aria-label="公开" />
            ) : (
              <Lock className="size-3 text-[var(--text-muted)]" aria-label="私有" />
            )}
          </div>
          <h3 className="mt-1.5 text-sm leading-snug font-semibold tracking-tight">{item.title}</h3>
          <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[var(--text-soft)]">
            {item.description || excerptOf(item.content)}
          </p>
        </button>

        {isOwner ? (
          <div className="flex shrink-0 flex-col gap-0.5 opacity-60 transition-opacity group-hover:opacity-100">
            <button type="button" className="icon-btn size-8" onClick={onEdit} aria-label="编辑">
              <Pencil className="size-3.5" aria-hidden />
            </button>
            <button
              type="button"
              className="icon-btn size-8 hover:text-[var(--danger)]"
              onClick={onDelete}
              aria-label="删除"
            >
              <Trash2 className="size-3.5" aria-hidden />
            </button>
          </div>
        ) : null}
      </div>

      <div className="mt-auto flex items-center gap-1.5 pt-1">
        {item.tags.slice(0, 3).map((tag) => (
          <span key={tag} className="tag">
            #{tag}
          </span>
        ))}
        <button
          type="button"
          className={cn("btn btn-ghost btn-sm ml-auto")}
          onClick={async () => {
            const ok = await copyText(item.content);
            setCopied(ok);
            toast(ok ? "内容已复制" : "复制失败", ok ? "ok" : "error");
            window.setTimeout(() => setCopied(false), 1500);
          }}
        >
          {copied ? <Check className="size-3.5" aria-hidden /> : <Copy className="size-3.5" aria-hidden />}
          复制
        </button>
      </div>
    </article>
  );
}

function WorkflowDetail({ item, onClose }: { item: Workflow | null; onClose: () => void }) {
  const { toast } = useToast();
  const [copied, setCopied] = useState(false);
  if (!item) return null;

  return (
    <Modal
      open
      onClose={onClose}
      title={item.title}
      description={`${optionLabel(WORKFLOW_CATEGORIES, item.category)} · 更新于 ${formatDate(item.updated_at)}`}
      size="lg"
      footer={
        <button
          type="button"
          className="btn btn-primary btn-sm ml-auto"
          onClick={async () => {
            const ok = await copyText(item.content);
            setCopied(ok);
            toast(ok ? "内容已复制" : "复制失败", ok ? "ok" : "error");
            window.setTimeout(() => setCopied(false), 1500);
          }}
        >
          {copied ? <Check className="size-3.5" aria-hidden /> : <Copy className="size-3.5" aria-hidden />}
          复制全部内容
        </button>
      }
    >
      {item.description ? <p className="mb-2 text-xs text-[var(--text-soft)]">{item.description}</p> : null}
      {item.tags.length ? (
        <div className="mb-2 flex flex-wrap gap-1">
          {item.tags.map((tag) => (
            <span key={tag} className="tag">
              #{tag}
            </span>
          ))}
        </div>
      ) : null}
      <pre className="max-h-[60vh] overflow-auto rounded-xl border border-[var(--border)] bg-[var(--surface-soft)] p-3 text-[12px] leading-relaxed whitespace-pre-wrap">
        {item.content || "（空）"}
      </pre>
    </Modal>
  );
}
