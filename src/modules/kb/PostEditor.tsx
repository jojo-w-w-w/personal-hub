"use client";

import { useRef, useState } from "react";
import { ClipboardList, Eye, ImagePlus, Loader2, Pencil } from "lucide-react";

import { Modal } from "@/components/ui/Modal";
import { Segmented } from "@/components/ui/primitives";
import { useToast } from "@/components/providers/ToastProvider";
import { POST_STATUSES, REVIEW_TYPES } from "@/lib/constants";
import { markdownToHtml } from "@/lib/export";
import {
  humanBytes,
  markdownForImage,
  prepareImage,
  uploadPreparedImage,
} from "@/lib/images";
import type { Post, PostInput, PostKind, PostStatus, ReviewType, Task } from "@/lib/types";
import { cn, dayKey } from "@/lib/utils";

import { buildTemplate } from "./review-templates";

interface PostFormState {
  title: string;
  content: string;
  status: PostStatus;
  review_type: ReviewType;
  tags: string;
  is_public: boolean;
}

const EMPTY: PostFormState = {
  title: "",
  content: "",
  status: "draft",
  review_type: "daily",
  tags: "",
  is_public: true,
};

export function PostEditor({
  open,
  post,
  kind,
  submitting,
  error,
  doneTasks,
  onClose,
  onSubmit,
}: {
  open: boolean;
  post: Post | null;
  kind: PostKind;
  submitting: boolean;
  error: string | null;
  doneTasks: Task[];
  onClose: () => void;
  onSubmit: (input: PostInput) => void;
}) {
  const [form, setForm] = useState<PostFormState>(EMPTY);
  const [busy, setBusy] = useState(false);
  const [hint, setHint] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [preview, setPreview] = useState(false);
  const areaRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();

  // 打开弹窗时按「已有文章 / 新文章」灌入表单（渲染期同步，避免 effect 里 setState）
  const openKey = open ? (post?.id ?? `new-${kind}`) : null;
  const [syncedKey, setSyncedKey] = useState<string | null>(null);
  if (openKey !== syncedKey) {
    setSyncedKey(openKey);
    if (openKey) {
      if (post) {
        setForm({
          title: post.title,
          content: post.content,
          status: post.status,
          review_type: post.review_type ?? "daily",
          tags: post.tags.join(", "),
          is_public: post.is_public,
        });
      } else {
        setForm(
          kind === "review"
            ? {
                ...EMPTY,
                title: `日复盘 · ${dayKey(new Date())}`,
                content: buildTemplate("daily", { tasks: doneTasks }),
                is_public: false,
              }
            : EMPTY,
        );
      }
      setHint(null);
    }
  }

  const isReview = kind === "review";

  function applyTemplate(type: ReviewType) {
    setForm((prev) => ({
      ...prev,
      review_type: type,
      content: buildTemplate(type, { tasks: doneTasks }),
      title:
        prev.title.trim() && post
          ? prev.title
          : type === "daily"
            ? `日复盘 · ${dayKey(new Date())}`
            : type === "weekly"
              ? "周复盘 · KPT"
              : "项目复盘 · 未命名项目",
    }));
  }

  function importDoneTasks() {
    const list = doneTasks
      .slice(0, 12)
      .map((task) => `- [x] ${task.title}`)
      .join("\n");
    setForm((prev) => ({
      ...prev,
      content: `${prev.content.trimEnd()}\n\n## 导出的已完成待办\n${list || "- （暂无）"}\n`,
    }));
  }

  /** 在光标处插入文本，插完把光标移到插入内容之后 */
  function insertSnippet(snippet: string) {
    const element = areaRef.current;
    const start = element?.selectionStart ?? form.content.length;
    const end = element?.selectionEnd ?? start;
    setForm((prev) => ({
      ...prev,
      content: `${prev.content.slice(0, start)}${snippet}${prev.content.slice(end)}`,
    }));
    window.requestAnimationFrame(() => {
      const node = areaRef.current;
      if (!node) return;
      const caret = start + snippet.length;
      node.focus();
      node.setSelectionRange(caret, caret);
    });
  }

  /** 选图 / 贴图 / 拖图都走这里：压缩 → （可选）上传 → 插入 Markdown */
  async function addImages(files: File[]) {
    const images = files.filter((file) => file.type.startsWith("image/"));
    if (!images.length) return;

    setBusy(true);
    setHint(null);
    let added = 0;
    let lastSize = "";
    let problem: string | null = null;

    for (const file of images) {
      try {
        const prepared = await prepareImage(file);
        const remote = await uploadPreparedImage(prepared);
        insertSnippet(`\n${markdownForImage(remote ?? prepared.dataUrl, prepared.name)}\n`);
        added += 1;
        lastSize = `${prepared.width}×${prepared.height} · ${humanBytes(prepared.bytes)}`;
        if (prepared.oversize) {
          problem = "图片压完仍然偏大（>900KB），多端同步会变慢，建议截图时裁小一点";
        }
      } catch (caught) {
        problem = caught instanceof Error ? caught.message : "图片处理失败";
      }
    }

    setBusy(false);
    if (added) {
      const message = `已插入 ${added} 张图片（${lastSize}）`;
      setHint(message);
      toast(message, "ok");
    }
    if (problem) {
      setHint(problem);
      toast(problem, "error");
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={post ? `编辑${isReview ? "复盘" : "文章"}` : isReview ? "新建复盘" : "写文章"}
      description={
        isReview
          ? "私有复盘仅自己可见，支持插图、导出 Markdown 与 Word。"
          : "公开文章会出现在知识库的「公开文章」里。"
      }
      size="lg"
      footer={
        <>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose} disabled={submitting}>
            取消
          </button>
          <button
            type="submit"
            form="post-form"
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
        id="post-form"
        className="space-y-3"
        onSubmit={(event) => {
          event.preventDefault();
          if (!form.title.trim()) return;
          onSubmit({
            kind,
            title: form.title.trim(),
            content: form.content,
            status: form.status,
            review_type: isReview ? form.review_type : null,
            tags: form.tags
              .split(/[,，、]/)
              .map((tag) => tag.trim())
              .filter(Boolean),
            is_public: isReview ? false : form.is_public,
          });
        }}
      >
        <label className="block">
          <span className="label">标题</span>
          <input
            className="field"
            value={form.title}
            onChange={(event) => setForm((prev) => ({ ...prev, title: event.target.value }))}
            placeholder={isReview ? "日复盘 · 2026-11-30" : "文章标题"}
            autoFocus
          />
        </label>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {isReview ? (
            <div>
              <span className="label">复盘类型</span>
              <Segmented
                options={REVIEW_TYPES.map((item) => ({ value: item.value, label: item.label }))}
                value={form.review_type}
                onChange={(type) => applyTemplate(type)}
              />
            </div>
          ) : (
            <div>
              <span className="label">进度</span>
              <Segmented
                options={POST_STATUSES.map((item) => ({ value: item.value, label: item.label }))}
                value={form.status}
                onChange={(status) => setForm((prev) => ({ ...prev, status }))}
              />
            </div>
          )}

          <label className="block">
            <span className="label">标签（逗号分隔）</span>
            <input
              className="field"
              value={form.tags}
              onChange={(event) => setForm((prev) => ({ ...prev, tags: event.target.value }))}
              placeholder="技术, 方法论"
            />
          </label>
        </div>

        {!isReview ? (
          <label className="flex items-center gap-2 text-xs text-[var(--text-soft)]">
            <input
              type="checkbox"
              checked={form.is_public}
              onChange={(event) => setForm((prev) => ({ ...prev, is_public: event.target.checked }))}
              className="size-4 accent-[var(--accent)]"
            />
            公开展示（取消勾选后只有登录的自己能看到）
          </label>
        ) : null}

        <div className="flex flex-wrap items-center gap-1.5">
          {isReview ? (
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => applyTemplate(form.review_type)}>
              <ClipboardList className="size-3.5" aria-hidden />
              重新载入模板
            </button>
          ) : null}
          <button type="button" className="btn btn-ghost btn-sm" onClick={importDoneTasks}>
            <ClipboardList className="size-3.5" aria-hidden />
            导入已完成待办
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => fileRef.current?.click()}
            disabled={busy}
          >
            {busy ? (
              <Loader2 className="size-3.5 animate-spin" aria-hidden />
            ) : (
              <ImagePlus className="size-3.5" aria-hidden />
            )}
            {busy ? "插入中…" : "插入图片"}
          </button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setPreview((value) => !value)}>
            {preview ? <Pencil className="size-3.5" aria-hidden /> : <Eye className="size-3.5" aria-hidden />}
            {preview ? "继续编辑" : "预览"}
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            onChange={(event) => {
              const files = Array.from(event.target.files ?? []);
              event.target.value = "";
              void addImages(files);
            }}
          />
        </div>

        <div className="block">
          <span className="label">内容（Markdown）{preview ? " · 预览" : ""}</span>
          {preview ? (
            <div className="prose-hub max-h-[46vh] overflow-auto rounded-[10px] border border-[var(--border)] bg-[color-mix(in_srgb,var(--surface-1)_70%,transparent)] p-3 text-sm">
              <div
                // markdownToHtml 内部已做 HTML 转义，不会执行正文里的标签
                dangerouslySetInnerHTML={{
                  __html: markdownToHtml(form.content) || "<p>（还没写内容）</p>",
                }}
              />
            </div>
          ) : (
          <textarea
            ref={areaRef}
            className={cn(
              "textarea font-mono text-[12px] leading-relaxed transition-shadow",
              dragging && "ring-2 ring-[var(--accent)] ring-offset-0",
            )}
            rows={14}
            value={form.content}
            onChange={(event) => setForm((prev) => ({ ...prev, content: event.target.value }))}
            onPaste={(event) => {
              const files = Array.from(event.clipboardData?.files ?? []);
              if (!files.some((file) => file.type.startsWith("image/"))) return;
              event.preventDefault();
              void addImages(files);
            }}
            onDragOver={(event) => {
              if (!event.dataTransfer.types.includes("Files")) return;
              event.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(event) => {
              const files = Array.from(event.dataTransfer.files ?? []);
              if (!files.some((file) => file.type.startsWith("image/"))) return;
              event.preventDefault();
              setDragging(false);
              void addImages(files);
            }}
            placeholder={"# 标题\n\n正文支持 Markdown：**加粗**、- 列表、`代码`\n\n图片：点上方「插入图片」，或直接 Ctrl+V 粘贴截图 / 把图片拖进来"}
          />
          )}
        </div>

        <p className="text-[11px] leading-relaxed text-[var(--text-muted)]">
          {busy
            ? "正在压缩图片…"
            : hint ??
              "支持粘贴截图（Ctrl+V）、拖拽图片进输入框。图片会自动压到 300KB 以内再插入，导出 .md / .doc 时随正文带走。"}
        </p>

        {error ? <p className="text-xs text-[var(--danger)]">{error}</p> : null}
      </form>
    </Modal>
  );
}
