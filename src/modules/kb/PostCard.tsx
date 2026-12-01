"use client";

import { Eye, Lock, Pencil, Trash2 } from "lucide-react";

import { REVIEW_TYPES, POST_STATUSES, optionLabel } from "@/lib/constants";
import type { Post } from "@/lib/types";
import { cn, contentLength, excerptOf, formatDate } from "@/lib/utils";

export function PostCard({
  post,
  isOwner,
  onOpen,
  onEdit,
  onDelete,
}: {
  post: Post;
  isOwner: boolean;
  onOpen: (post: Post) => void;
  onEdit?: (post: Post) => void;
  onDelete?: (post: Post) => void;
}) {
  const isReview = post.kind === "review";
  const meta = isReview
    ? optionLabel(REVIEW_TYPES, post.review_type ?? "daily")
    : optionLabel(POST_STATUSES, post.status);

  return (
    <article className="glass-card group p-4 transition-colors hover:border-[color-mix(in_srgb,var(--accent)_40%,var(--border))]">
      <div className="flex items-start gap-2">
        <button type="button" onClick={() => onOpen(post)} className="min-w-0 flex-1 text-left">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="badge text-[var(--accent)]">{meta}</span>
            {post.tags.slice(0, 3).map((tag) => (
              <span key={tag} className="tag">
                #{tag}
              </span>
            ))}
            {post.kind === "article" ? (
              post.is_public ? (
                <Eye className="size-3 text-[var(--text-muted)]" aria-label="公开" />
              ) : (
                <Lock className="size-3 text-[var(--text-muted)]" aria-label="仅自己可见" />
              )
            ) : null}
          </div>
          <h3 className="mt-1.5 text-sm leading-snug font-semibold tracking-tight">{post.title}</h3>
          <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[var(--text-soft)]">
            {post.excerpt || excerptOf(post.content) || "（还没写内容）"}
          </p>
          <p className="mt-1.5 text-[11px] text-[var(--text-muted)]">
            {formatDate(post.updated_at)} · {contentLength(post.content)} 字
          </p>
        </button>

        {isOwner ? (
          <div className={cn("flex shrink-0 items-center gap-0.5 opacity-60 transition-opacity group-hover:opacity-100")}>
            {onEdit ? (
              <button type="button" className="icon-btn size-8" onClick={() => onEdit(post)} aria-label="编辑">
                <Pencil className="size-3.5" aria-hidden />
              </button>
            ) : null}
            {onDelete ? (
              <button
                type="button"
                className="icon-btn size-8 hover:text-[var(--danger)]"
                onClick={() => onDelete(post)}
                aria-label="删除"
              >
                <Trash2 className="size-3.5" aria-hidden />
              </button>
            ) : null}
          </div>
        ) : null}
      </div>
    </article>
  );
}
