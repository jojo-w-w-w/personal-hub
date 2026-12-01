"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";

import { Modal } from "@/components/ui/Modal";
import type { Profile, ProfileInput, ProfileLink } from "@/lib/types";

function linksToText(links: ProfileLink[]): string {
  return links.map((link) => `${link.label} | ${link.url}`).join("\n");
}

function textToLinks(text: string): ProfileLink[] {
  return text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const [label, url] = line.split("|").map((part) => part.trim());
      return { label: label || "链接", url: url || label };
    })
    .filter((link) => /^https?:\/\//i.test(link.url) || link.url.includes("."));
}

export function ProfileEditor({
  open,
  profile,
  submitting,
  error,
  onClose,
  onSubmit,
}: {
  open: boolean;
  profile: Profile | null;
  submitting: boolean;
  error: string | null;
  onClose: () => void;
  onSubmit: (patch: ProfileInput) => void;
}) {
  const [form, setForm] = useState({
    display_name: "",
    headline: "",
    bio: "",
    location: "",
    avatar_url: "",
    links: "",
    now_items: "",
  });

  // 打开弹窗时用最新 profile 重置表单（渲染期同步，避免 effect 里 setState 多渲染一轮）
  const openKey = open ? (profile?.id ?? "new") : null;
  const [syncedKey, setSyncedKey] = useState<string | null>(null);
  if (openKey !== syncedKey) {
    setSyncedKey(openKey);
    if (openKey) {
      setForm({
        display_name: profile?.display_name ?? "",
        headline: profile?.headline ?? "",
        bio: profile?.bio ?? "",
        location: profile?.location ?? "",
        avatar_url: profile?.avatar_url ?? "",
        links: linksToText(profile?.links ?? []),
        now_items: (profile?.now_items ?? []).join("\n"),
      });
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="编辑名片"
      description="这些内容会公开展示在主页，保存后立即生效。"
      footer={
        <>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose} disabled={submitting}>
            取消
          </button>
          <button
            type="submit"
            form="profile-form"
            className="btn btn-primary btn-sm"
            disabled={submitting || !form.display_name.trim()}
          >
            {submitting ? <Loader2 className="size-3.5 animate-spin" aria-hidden /> : null}
            保存
          </button>
        </>
      }
    >
      <form
        id="profile-form"
        className="space-y-3"
        onSubmit={(event) => {
          event.preventDefault();
          onSubmit({
            display_name: form.display_name.trim() || "未命名",
            headline: form.headline.trim() || null,
            bio: form.bio.trim() || null,
            location: form.location.trim() || null,
            avatar_url: form.avatar_url.trim() || null,
            links: textToLinks(form.links),
            now_items: form.now_items
              .split("\n")
              .map((item) => item.trim())
              .filter(Boolean),
          });
        }}
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="block">
            <span className="label">名字</span>
            <input
              className="field"
              value={form.display_name}
              onChange={(event) => setForm((prev) => ({ ...prev, display_name: event.target.value }))}
              autoFocus
            />
          </label>
          <label className="block">
            <span className="label">一句话头衔</span>
            <input
              className="field"
              value={form.headline}
              onChange={(event) => setForm((prev) => ({ ...prev, headline: event.target.value }))}
              placeholder="全栈工程师 / 独立开发者"
            />
          </label>
        </div>

        <label className="block">
          <span className="label">简介</span>
          <textarea
            className="textarea"
            rows={3}
            value={form.bio}
            onChange={(event) => setForm((prev) => ({ ...prev, bio: event.target.value }))}
          />
        </label>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="block">
            <span className="label">所在地</span>
            <input
              className="field"
              value={form.location}
              onChange={(event) => setForm((prev) => ({ ...prev, location: event.target.value }))}
              placeholder="上海"
            />
          </label>
          <label className="block">
            <span className="label">头像地址（可选）</span>
            <input
              className="field"
              value={form.avatar_url}
              onChange={(event) => setForm((prev) => ({ ...prev, avatar_url: event.target.value }))}
              placeholder="https://"
              inputMode="url"
            />
          </label>
        </div>

        <label className="block">
          <span className="label">社交链接（每行一个，格式：名称 | 地址）</span>
          <textarea
            className="textarea font-mono text-[12px]"
            rows={3}
            value={form.links}
            onChange={(event) => setForm((prev) => ({ ...prev, links: event.target.value }))}
            placeholder={"GitHub | https://github.com/you\n博客 | https://you.dev"}
          />
        </label>

        <label className="block">
          <span className="label">最近在忙什么（每行一条）</span>
          <textarea
            className="textarea"
            rows={4}
            value={form.now_items}
            onChange={(event) => setForm((prev) => ({ ...prev, now_items: event.target.value }))}
            placeholder={"重构个人中台\n读《纳瓦尔宝典》"}
          />
        </label>

        {error ? <p className="text-xs text-[var(--danger)]">{error}</p> : null}
      </form>
    </Modal>
  );
}
