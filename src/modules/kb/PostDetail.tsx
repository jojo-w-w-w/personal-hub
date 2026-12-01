"use client";

import { useMemo, useState } from "react";
import { Check, Copy, Download, FileText, Pencil, Trash2 } from "lucide-react";

import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/providers/ToastProvider";
import {
  composeMarkdown,
  copyText,
  datedFileName,
  downloadMarkdown,
  downloadWord,
  markdownToHtml,
} from "@/lib/export";
import { POST_STATUSES, REVIEW_TYPES, optionLabel } from "@/lib/constants";
import type { Post } from "@/lib/types";
import { formatDateTime } from "@/lib/utils";

export function PostDetail({
  post,
  isOwner,
  onClose,
  onEdit,
  onDelete,
}: {
  post: Post | null;
  isOwner: boolean;
  onClose: () => void;
  onEdit: (post: Post) => void;
  onDelete: (post: Post) => void;
}) {
  const { toast } = useToast();
  const [copied, setCopied] = useState(false);

  const markdown = useMemo(() => {
    if (!post) return "";
    return composeMarkdown({
      title: post.title,
      meta: [
        {
          label: "类型",
          value:
            post.kind === "review"
              ? optionLabel(REVIEW_TYPES, post.review_type ?? "daily")
              : optionLabel(POST_STATUSES, post.status),
        },
        { label: "更新时间", value: formatDateTime(post.updated_at) },
        ...(post.tags.length ? [{ label: "标签", value: post.tags.map((tag) => `#${tag}`).join(" ") }] : []),
      ],
      body: post.content,
    });
  }, [post]);

  const html = useMemo(() => markdownToHtml(post?.content ?? ""), [post]);

  if (!post) return null;

  return (
    <Modal
      open={Boolean(post)}
      onClose={onClose}
      title={post.title}
      description={`${post.kind === "review" ? optionLabel(REVIEW_TYPES, post.review_type ?? "daily") : optionLabel(POST_STATUSES, post.status)} · ${formatDateTime(post.updated_at)}`}
      size="lg"
      footer={
        <>
          <div className="mr-auto flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={async () => {
                const ok = await copyText(markdown);
                setCopied(ok);
                toast(ok ? "Markdown 已复制" : "复制失败", ok ? "ok" : "error");
                window.setTimeout(() => setCopied(false), 1600);
              }}
            >
              {copied ? <Check className="size-3.5" aria-hidden /> : <Copy className="size-3.5" aria-hidden />}
              复制
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => {
                downloadMarkdown(datedFileName(post.title, "md"), markdown);
                toast("已导出 .md");
              }}
            >
              <Download className="size-3.5" aria-hidden />
              .md
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => {
                downloadWord(datedFileName(post.title, "doc"), post.title, markdown);
                toast("已导出 Word 兼容 .doc");
              }}
            >
              <FileText className="size-3.5" aria-hidden />
              .doc
            </button>
          </div>
          {isOwner ? (
            <>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => onEdit(post)}>
                <Pencil className="size-3.5" aria-hidden />
                编辑
              </button>
              <button type="button" className="btn btn-danger btn-sm" onClick={() => onDelete(post)}>
                <Trash2 className="size-3.5" aria-hidden />
                删除
              </button>
            </>
          ) : null}
        </>
      }
    >
      {post.tags.length ? (
        <div className="mb-3 flex flex-wrap gap-1">
          {post.tags.map((tag) => (
            <span key={tag} className="tag">
              #{tag}
            </span>
          ))}
        </div>
      ) : null}
      <div
        className="prose-hub text-sm"
        dangerouslySetInnerHTML={{ __html: html || "<p>（空白内容）</p>" }}
      />
    </Modal>
  );
}
