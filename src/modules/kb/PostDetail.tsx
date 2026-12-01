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
  const [zoom, setZoom] = useState<{ src: string; alt: string } | null>(null);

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
        onClick={(event) => {
          const target = event.target as HTMLElement | null;
          if (target?.tagName !== "IMG") return;
          const image = target as HTMLImageElement;
          setZoom({ src: image.currentSrc || image.src, alt: image.alt });
        }}
        dangerouslySetInnerHTML={{ __html: html || "<p>（空白内容）</p>" }}
      />

      {zoom ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={zoom.alt || "图片预览"}
          className="fixed inset-0 z-[70] flex flex-col items-center justify-center gap-3 bg-black/85 p-4 backdrop-blur-sm"
          onClick={() => setZoom(null)}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={zoom.src}
            alt={zoom.alt}
            className="max-h-[82vh] max-w-full rounded-lg object-contain shadow-2xl"
          />
          <div className="flex items-center gap-2" onClick={(event) => event.stopPropagation()}>
            <a
              href={zoom.src}
              target="_blank"
              rel="noreferrer"
              className="rounded-full bg-white/15 px-4 py-2 text-xs text-white transition hover:bg-white/25"
            >
              在新标签页打开原图
            </a>
            <a
              href={zoom.src}
              download={zoom.alt || "image"}
              className="rounded-full bg-white/15 px-4 py-2 text-xs text-white transition hover:bg-white/25"
            >
              下载原图
            </a>
            <button
              type="button"
              onClick={() => setZoom(null)}
              className="rounded-full bg-white/15 px-4 py-2 text-xs text-white transition hover:bg-white/25"
            >
              关闭
            </button>
          </div>
        </div>
      ) : null}
    </Modal>
  );
}
