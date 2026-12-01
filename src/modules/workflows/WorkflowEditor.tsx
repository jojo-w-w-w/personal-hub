"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";

import { Modal } from "@/components/ui/Modal";
import { Segmented } from "@/components/ui/primitives";
import { WORKFLOW_CATEGORIES } from "@/lib/constants";
import type { Workflow, WorkflowCategory, WorkflowInput } from "@/lib/types";

const EMPTY = {
  title: "",
  category: "prompt" as WorkflowCategory,
  description: "",
  content: "",
  tags: "",
  is_public: true,
};

export function WorkflowEditor({
  open,
  workflow,
  submitting,
  error,
  onClose,
  onSubmit,
}: {
  open: boolean;
  workflow: Workflow | null;
  submitting: boolean;
  error: string | null;
  onClose: () => void;
  onSubmit: (input: WorkflowInput) => void;
}) {
  const [form, setForm] = useState(EMPTY);

  // 打开弹窗时灌入当前工具（渲染期同步，避免 effect 里 setState）
  const openKey = open ? (workflow?.id ?? "new") : null;
  const [syncedKey, setSyncedKey] = useState<string | null>(null);
  if (openKey !== syncedKey) {
    setSyncedKey(openKey);
    if (openKey) {
      setForm(
        workflow
          ? {
              title: workflow.title,
              category: workflow.category,
              description: workflow.description ?? "",
              content: workflow.content,
              tags: workflow.tags.join(", "),
              is_public: workflow.is_public,
            }
          : EMPTY,
      );
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={workflow ? "编辑工具" : "新增工具"}
      description="提示词、评测记录、脚本或配置都可以收进来，公开后访客也能复制。"
      size="lg"
      footer={
        <>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose} disabled={submitting}>
            取消
          </button>
          <button
            type="submit"
            form="workflow-form"
            className="btn btn-primary btn-sm"
            disabled={submitting || !form.title.trim()}
          >
            {submitting ? <Loader2 className="size-3.5 animate-spin" aria-hidden /> : null}
            保存
          </button>
        </>
      }
    >
      <form
        id="workflow-form"
        className="space-y-3"
        onSubmit={(event) => {
          event.preventDefault();
          if (!form.title.trim()) return;
          onSubmit({
            title: form.title.trim(),
            category: form.category,
            description: form.description.trim() || null,
            content: form.content,
            tags: form.tags
              .split(/[,，、]/)
              .map((tag) => tag.trim())
              .filter(Boolean),
            is_public: form.is_public,
          });
        }}
      >
        <label className="block">
          <span className="label">标题</span>
          <input
            className="field"
            value={form.title}
            onChange={(event) => setForm((prev) => ({ ...prev, title: event.target.value }))}
            placeholder="例如：结构化周报提示词"
            autoFocus
          />
        </label>

        <div>
          <span className="label">分类</span>
          <Segmented
            options={WORKFLOW_CATEGORIES.map((item) => ({ value: item.value, label: item.label }))}
            value={form.category}
            onChange={(category) => setForm((prev) => ({ ...prev, category }))}
          />
        </div>

        <label className="block">
          <span className="label">一句话说明（可选）</span>
          <input
            className="field"
            value={form.description}
            onChange={(event) => setForm((prev) => ({ ...prev, description: event.target.value }))}
          />
        </label>

        <label className="block">
          <span className="label">内容</span>
          <textarea
            className="textarea font-mono text-[12px] leading-relaxed"
            rows={12}
            value={form.content}
            onChange={(event) => setForm((prev) => ({ ...prev, content: event.target.value }))}
            placeholder="粘贴提示词 / 脚本 / 评测结论"
          />
        </label>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="block">
            <span className="label">标签（逗号分隔）</span>
            <input
              className="field"
              value={form.tags}
              onChange={(event) => setForm((prev) => ({ ...prev, tags: event.target.value }))}
              placeholder="周报, 结构化"
            />
          </label>
          <label className="flex items-end gap-2 pb-2 text-xs text-[var(--text-soft)]">
            <input
              type="checkbox"
              checked={form.is_public}
              onChange={(event) => setForm((prev) => ({ ...prev, is_public: event.target.checked }))}
              className="size-4 accent-[var(--accent)]"
            />
            公开到工具箱（访客可见）
          </label>
        </div>

        {error ? <p className="text-xs text-[var(--danger)]">{error}</p> : null}
      </form>
    </Modal>
  );
}
