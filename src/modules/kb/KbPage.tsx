"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { BookOpen, Lock, Plus, Search, Sparkles } from "lucide-react";

import { useAuth } from "@/components/providers/AuthProvider";
import { useToast } from "@/components/providers/ToastProvider";
import { EmptyState, SectionTitle, SetupNotice } from "@/components/ui/primitives";
import { POST_STATUSES, REVIEW_TYPES } from "@/lib/constants";
import { createPost, deletePost, listMyPosts, listPublicPosts, updatePost } from "@/lib/data/posts";
import { subscribeTable } from "@/lib/realtime";
import type { Post, PostInput, ReviewType, Task } from "@/lib/types";
import { cn } from "@/lib/utils";

import { PostCard } from "./PostCard";
import { PostDetail } from "./PostDetail";
import { PostEditor } from "./PostEditor";

type Tab = "public" | "private";
type StatusFilter = "all" | Post["status"];
type ReviewFilter = "all" | ReviewType;

export function KbPage({
  initialArticles,
  initialReviews,
  doneTasks,
  configured,
}: {
  initialArticles: Post[];
  initialReviews: Post[];
  doneTasks: Task[];
  configured: boolean;
}) {
  const { user, ready, configured: authConfigured } = useAuth();
  const { toast } = useToast();

  const [tab, setTab] = useState<Tab>("public");
  // 首帧直接用服务端数据，之后由 Realtime 静默重拉接管（无需 effect 同步）
  const [posts, setPosts] = useState<Post[]>(() => [...initialArticles, ...initialReviews]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [reviewFilter, setReviewFilter] = useState<ReviewFilter>("all");

  const [selected, setSelected] = useState<Post | null>(null);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editing, setEditing] = useState<Post | null>(null);
  const [editorKind, setEditorKind] = useState<"article" | "review">("article");
  const [submitting, setSubmitting] = useState(false);
  const [editorError, setEditorError] = useState<string | null>(null);

  const isOwner = Boolean(user);

  const load = useCallback(async () => {
    try {
      const rows = user ? await listMyPosts() : await listPublicPosts();
      setPosts(rows);
    } catch (cause) {
      toast(cause instanceof Error ? cause.message : "读取知识库失败", "error");
    }
  }, [user, toast]);

  // Realtime：文章 / 复盘变更后静默重拉
  useEffect(() => {
    if (!user) return;
    let timer: number | undefined;
    const off = subscribeTable({
      table: "posts",
      filter: `owner_id=eq.${user.id}`,
      onChange: () => {
        window.clearTimeout(timer);
        timer = window.setTimeout(() => void load(), 260);
      },
    });
    return () => {
      window.clearTimeout(timer);
      off();
    };
  }, [user, load]);

  const articles = useMemo(
    () =>
      (user ? posts : initialArticles).filter((post) => {
        if (post.kind !== "article") return false;
        if (statusFilter !== "all" && post.status !== statusFilter) return false;
        if (search) {
          const needle = search.toLowerCase();
          const haystack = `${post.title} ${post.content} ${post.tags.join(" ")}`.toLowerCase();
          if (!haystack.includes(needle)) return false;
        }
        return true;
      }),
    [posts, user, initialArticles, statusFilter, search],
  );

  const reviews = useMemo(
    () =>
      (user ? posts : []).filter((post) => {
        if (post.kind !== "review") return false;
        if (reviewFilter !== "all" && post.review_type !== reviewFilter) return false;
        if (search) {
          const needle = search.toLowerCase();
          if (!`${post.title} ${post.content}`.toLowerCase().includes(needle)) return false;
        }
        return true;
      }),
    [posts, user, reviewFilter, search],
  );

  const allTags = useMemo(
    () => Array.from(new Set((user ? posts : initialArticles).flatMap((post) => post.tags))).slice(0, 12),
    [posts, user, initialArticles],
  );

  async function save(input: PostInput) {
    setSubmitting(true);
    setEditorError(null);
    try {
      if (editing) {
        const updated = await updatePost(editing.id, input);
        setPosts((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
        if (selected?.id === updated.id) setSelected(updated);
        toast("已保存");
      } else {
        const created = await createPost(input);
        setPosts((prev) => [created, ...prev]);
        toast(input.kind === "review" ? "复盘已保存" : "文章已发布");
      }
      setEditorOpen(false);
      setEditing(null);
    } catch (cause) {
      setEditorError(cause instanceof Error ? cause.message : "保存失败");
    } finally {
      setSubmitting(false);
    }
  }

  async function remove(post: Post) {
    if (!window.confirm(`删除「${post.title}」？`)) return;
    try {
      await deletePost(post.id);
      setPosts((prev) => prev.filter((item) => item.id !== post.id));
      setSelected(null);
      toast("已删除");
    } catch (cause) {
      toast(cause instanceof Error ? cause.message : "删除失败", "error");
    }
  }

  function openEditor(kind: "article" | "review", post: Post | null = null) {
    setEditorKind(kind);
    setEditing(post);
    setEditorError(null);
    setEditorOpen(true);
  }

  if (!configured || !authConfigured) {
    return (
      <div className="space-y-4">
        <KbHeader tab={tab} onTabChange={setTab} onWrite={() => openEditor("article")} canWrite={false} />
        <SetupNotice
          title="知识库需要连接 Supabase"
          body="填好 .env.local 并在 Supabase SQL Editor 执行 supabase/schema.sql，即可发布公开文章与私有复盘。"
        />
      </div>
    );
  }

  return (
    <div className="space-y-3.5">
      <KbHeader
        tab={tab}
        onTabChange={setTab}
        onWrite={() => openEditor("article")}
        canWrite={isOwner}
        onReview={() => openEditor("review")}
      />

      <div className="flex flex-wrap items-center gap-2">
        <label className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-[var(--text-muted)]" aria-hidden />
          <input
            className="field pl-8"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={tab === "public" ? "搜索标题、正文或标签…" : "搜索复盘…"}
            type="search"
          />
        </label>
      </div>

      {tab === "public" ? (
        <>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              className="chip"
              data-active={statusFilter === "all"}
              onClick={() => setStatusFilter("all")}
            >
              全部
            </button>
            {POST_STATUSES.map((option) => (
              <button
                key={option.value}
                type="button"
                className="chip"
                data-active={statusFilter === option.value}
                onClick={() => setStatusFilter(option.value)}
              >
                {option.label}
              </button>
            ))}
            <span className="mx-1 h-4 w-px bg-[var(--border)]" />
            <button
              type="button"
              className="chip"
              data-active={false}
              onClick={() => setSearch((prev) => (prev ? "" : prev))}
            >
              清空搜索
            </button>
          </div>

          {allTags.length ? (
            <div className="flex flex-wrap gap-1">
              {allTags.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  className={cn("tag", search === tag ? "tag-active" : "")}
                  onClick={() => setSearch((prev) => (prev === tag ? "" : tag))}
                >
                  #{tag}
                </button>
              ))}
            </div>
          ) : null}

          <SectionTitle title="公开文章" hint={`${articles.length} 篇`} />

          {articles.length === 0 ? (
            <EmptyState
              icon={BookOpen}
              title="还没有符合条件的文章"
              body={isOwner ? "点右上角「写文章」，把笔记整理成公开文章。" : "主人还没发布公开文章。"}
            />
          ) : (
            <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
              {articles.map((post) => (
                <PostCard
                  key={post.id}
                  post={post}
                  isOwner={isOwner}
                  onOpen={setSelected}
                  onEdit={isOwner ? (item) => openEditor("article", item) : undefined}
                  onDelete={isOwner ? remove : undefined}
                />
              ))}
            </div>
          )}
        </>
      ) : !isOwner ? (
        <div className="glass-card p-6 text-center">
          <Lock className="mx-auto size-5 text-[var(--text-muted)]" aria-hidden />
          <p className="mt-2 text-sm font-medium">私有复盘需要登录</p>
          <p className="mt-1 text-xs text-[var(--text-muted)]">登录后可以记录日复盘、周复盘 KPT 与项目复盘。</p>
          <a href="/login?next=/kb" className="btn btn-primary mt-4">
            去登录
          </a>
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              className="chip"
              data-active={reviewFilter === "all"}
              onClick={() => setReviewFilter("all")}
            >
              全部
            </button>
            {REVIEW_TYPES.map((option) => (
              <button
                key={option.value}
                type="button"
                className="chip"
                data-active={reviewFilter === option.value}
                onClick={() => setReviewFilter(option.value)}
              >
                {option.label}
              </button>
            ))}
            <span className="mx-1 h-4 w-px bg-[var(--border)]" />
            {REVIEW_TYPES.map((option) => (
              <button
                key={`new-${option.value}`}
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => {
                  setEditorKind("review");
                  setEditing(null);
                  setEditorError(null);
                  setEditorOpen(true);
                }}
              >
                <Plus className="size-3.5" aria-hidden />
                {option.label}
              </button>
            ))}
          </div>

          {ready ? null : <p className="text-[11px] text-[var(--text-muted)]">正在确认登录状态…</p>}

          <SectionTitle title="私有复盘" hint={`${reviews.length} 篇 · 只有你能看到`} />

          {reviews.length === 0 ? (
            <EmptyState
              icon={Sparkles}
              title="还没有复盘"
              body="选一个模板开始写：日复盘记录今天，周复盘用 KPT 找规律，项目复盘沉淀方法。"
            />
          ) : (
            <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
              {reviews.map((post) => (
                <PostCard
                  key={post.id}
                  post={post}
                  isOwner
                  onOpen={setSelected}
                  onEdit={(item) => openEditor("review", item)}
                  onDelete={remove}
                />
              ))}
            </div>
          )}
        </>
      )}

      <PostDetail
        post={selected}
        isOwner={isOwner}
        onClose={() => setSelected(null)}
        onEdit={(post) => {
          setSelected(null);
          openEditor(post.kind === "review" ? "review" : "article", post);
        }}
        onDelete={remove}
      />

      <PostEditor
        open={editorOpen}
        post={editing}
        kind={editorKind}
        submitting={submitting}
        error={editorError}
        doneTasks={doneTasks}
        onClose={() => {
          setEditorOpen(false);
          setEditing(null);
        }}
        onSubmit={save}
      />
    </div>
  );
}

function KbHeader({
  tab,
  onTabChange,
  onWrite,
  canWrite,
  onReview,
}: {
  tab: Tab;
  onTabChange: (tab: Tab) => void;
  onWrite: () => void;
  canWrite: boolean;
  onReview?: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2.5">
      <div className="mr-auto min-w-0">
        <h1 className="text-lg font-semibold tracking-tight sm:text-xl">知识库与复盘</h1>
        <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">
          公开文章对外可见，私有复盘只留给自己；支持一键导出 Markdown 与 Word。
        </p>
      </div>

      <div className="segmented shrink-0">
        <button type="button" data-active={tab === "public"} onClick={() => onTabChange("public")}>
          公开文章
        </button>
        <button type="button" data-active={tab === "private"} onClick={() => onTabChange("private")}>
          私有复盘
        </button>
      </div>

      {canWrite ? (
        <>
          {onReview ? (
            <button type="button" className="btn btn-ghost btn-sm" onClick={onReview}>
              <Plus className="size-3.5" aria-hidden />
              写复盘
            </button>
          ) : null}
          <button type="button" className="btn btn-primary btn-sm" onClick={onWrite}>
            <Plus className="size-3.5" aria-hidden />
            写文章
          </button>
        </>
      ) : null}
    </div>
  );
}
