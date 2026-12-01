"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";

import { Modal } from "@/components/ui/Modal";
import { Segmented } from "@/components/ui/primitives";
import { PROJECT_STATUSES } from "@/lib/constants";
import type { Project, ProjectInput, ProjectStatus } from "@/lib/types";

const EMPTY = {
  title: "",
  summary: "",
  description: "",
  url: "",
  repo_url: "",
  stack: "",
  tags: "",
  status: "building" as ProjectStatus,
  featured: false,
};

export function ProjectDialog({
  open,
  project,
  submitting,
  error,
  onClose,
  onSubmit,
}: {
  open: boolean;
  project: Project | null;
  submitting: boolean;
  error: string | null;
  onClose: () => void;
  onSubmit: (input: ProjectInput) => void;
}) {
  const [form, setForm] = useState(EMPTY);

  // 打开弹窗时灌入当前项目（渲染期同步，避免 effect 里 setState）
  const openKey = open ? (project?.id ?? "new") : null;
  const [syncedKey, setSyncedKey] = useState<string | null>(null);
  if (openKey !== syncedKey) {
    setSyncedKey(openKey);
    if (openKey) {
      setForm(
        project
          ? {
              title: project.title,
              summary: project.summary ?? "",
              description: project.description ?? "",
              url: project.url ?? "",
              repo_url: project.repo_url ?? "",
              stack: project.stack.join(", "),
              tags: project.tags.join(", "),
              status: project.status,
              featured: project.featured,
            }
          : EMPTY,
      );
    }
  }

  const split = (value: string) =>
    value
      .split(/[,，、]/)
      .map((item) => item.trim())
      .filter(Boolean);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={project ? "编辑作品" : "新增作品"}
      description="作品会展示在主页，访客无需登录即可浏览。"
      footer={
        <>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose} disabled={submitting}>
            取消
          </button>
          <button
            type="submit"
            form="project-form"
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
        id="project-form"
        className="space-y-3"
        onSubmit={(event) => {
          event.preventDefault();
          if (!form.title.trim()) return;
          onSubmit({
            title: form.title.trim(),
            summary: form.summary.trim() || null,
            description: form.description.trim() || null,
            url: form.url.trim() || null,
            repo_url: form.repo_url.trim() || null,
            stack: split(form.stack),
            tags: split(form.tags),
            status: form.status,
            featured: form.featured,
          });
        }}
      >
        <label className="block">
          <span className="label">标题</span>
          <input
            className="field"
            value={form.title}
            onChange={(event) => setForm((prev) => ({ ...prev, title: event.target.value }))}
            placeholder="例如：Personal Hub"
            autoFocus
          />
        </label>

        <label className="block">
          <span className="label">一句话简介</span>
          <input
            className="field"
            value={form.summary}
            onChange={(event) => setForm((prev) => ({ ...prev, summary: event.target.value }))}
            placeholder="它解决了什么问题？"
          />
        </label>

        <label className="block">
          <span className="label">详细描述（可选）</span>
          <textarea
            className="textarea"
            rows={3}
            value={form.description}
            onChange={(event) => setForm((prev) => ({ ...prev, description: event.target.value }))}
          />
        </label>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="block">
            <span className="label">线上地址</span>
            <input
              className="field"
              value={form.url}
              onChange={(event) => setForm((prev) => ({ ...prev, url: event.target.value }))}
              placeholder="https://"
              inputMode="url"
            />
          </label>
          <label className="block">
            <span className="label">源码地址</span>
            <input
              className="field"
              value={form.repo_url}
              onChange={(event) => setForm((prev) => ({ ...prev, repo_url: event.target.value }))}
              placeholder="https://github.com/…"
              inputMode="url"
            />
          </label>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="block">
            <span className="label">技术栈（逗号分隔）</span>
            <input
              className="field"
              value={form.stack}
              onChange={(event) => setForm((prev) => ({ ...prev, stack: event.target.value }))}
              placeholder="Next.js, Supabase"
            />
          </label>
          <label className="block">
            <span className="label">标签（逗号分隔）</span>
            <input
              className="field"
              value={form.tags}
              onChange={(event) => setForm((prev) => ({ ...prev, tags: event.target.value }))}
              placeholder="产品, AI"
            />
          </label>
        </div>

        <div>
          <span className="label">状态</span>
          <Segmented
            options={PROJECT_STATUSES.map((item) => ({ value: item.value, label: item.label }))}
            value={form.status}
            onChange={(status) => setForm((prev) => ({ ...prev, status }))}
          />
        </div>

        <label className="flex items-center gap-2 text-xs text-[var(--text-soft)]">
          <input
            type="checkbox"
            checked={form.featured}
            onChange={(event) => setForm((prev) => ({ ...prev, featured: event.target.checked }))}
            className="size-4 accent-[var(--accent)]"
          />
          设为主页精选（置顶展示）
        </label>

        {error ? <p className="text-xs text-[var(--danger)]">{error}</p> : null}
      </form>
    </Modal>
  );
}
