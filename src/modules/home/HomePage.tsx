"use client";

import { useMemo, useState } from "react";
import {
  ArrowUpRight,
  Check,
  Copy,
  GitBranch,
  Globe,
  Link2,
  Mail,
  MapPin,
  Pencil,
  Plus,
  Sparkles,
} from "lucide-react";

import { useAuth } from "@/components/providers/AuthProvider";
import { useToast } from "@/components/providers/ToastProvider";
import { EmptyState, SectionTitle, SetupNotice } from "@/components/ui/primitives";
import { createProject, deleteProject, updateProject } from "@/lib/data/projects";
import { updateProfile } from "@/lib/data/profile";
import { copyText } from "@/lib/export";
import type { Profile, ProfileInput, Project, ProjectInput } from "@/lib/types";
import { cn, formatDate, initials } from "@/lib/utils";

import { ProfileEditor } from "./ProfileEditor";
import { ProjectCard } from "./ProjectCard";
import { ProjectDialog } from "./ProjectDialog";

function linkIcon(link: { label: string; url: string }) {
  if (/^mailto:/i.test(link.url)) return Mail;
  if (/github\.com|gitlab\.com|gitee\.com/i.test(link.url)) return GitBranch;
  if (/^https?:/i.test(link.url)) return Globe;
  return Link2;
}

export function HomePage({
  initialProfile,
  initialProjects,
  configured,
}: {
  initialProfile: Profile | null;
  initialProjects: Project[];
  configured: boolean;
}) {
  const { user } = useAuth();
  const { toast } = useToast();

  const [profile, setProfile] = useState<Profile | null>(initialProfile);
  const [projects, setProjects] = useState<Project[]>(initialProjects);

  const [profileOpen, setProfileOpen] = useState(false);
  const [projectOpen, setProjectOpen] = useState(false);
  const [editing, setEditing] = useState<Project | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [dialogError, setDialogError] = useState<string | null>(null);

  const isOwner = Boolean(user && (!profile || profile.id === user.id));

  const sortedProjects = useMemo(
    () =>
      [...projects].sort((a, b) => {
        if (a.featured !== b.featured) return a.featured ? -1 : 1;
        if (a.sort_order !== b.sort_order) return a.sort_order - b.sort_order;
        return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
      }),
    [projects],
  );

  const displayName = profile?.display_name?.trim() || (configured ? "还没有名片" : "Personal Hub");
  const headline =
    profile?.headline?.trim() || (configured ? "点右上角「编辑名片」写下你的标签" : "个人综合中台");

  async function handleProfileSubmit(patch: ProfileInput) {
    setSubmitting(true);
    setDialogError(null);
    try {
      const updated = await updateProfile(patch);
      if (updated) setProfile(updated);
      setProfileOpen(false);
      toast("名片已更新");
    } catch (cause) {
      setDialogError(cause instanceof Error ? cause.message : "保存失败");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleProjectSubmit(input: ProjectInput) {
    setSubmitting(true);
    setDialogError(null);
    try {
      if (editing) {
        const updated = await updateProject(editing.id, input);
        setProjects((prev) => prev.map((item) => (item.id === editing.id ? updated : item)));
        toast("作品已更新");
      } else {
        const created = await createProject(input);
        setProjects((prev) => [created, ...prev]);
        toast("作品已添加");
      }
      setProjectOpen(false);
      setEditing(null);
    } catch (cause) {
      setDialogError(cause instanceof Error ? cause.message : "保存失败");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(project: Project) {
    const snapshot = projects;
    setProjects((prev) => prev.filter((item) => item.id !== project.id));
    try {
      await deleteProject(project.id);
      toast("作品已删除");
    } catch (cause) {
      setProjects(snapshot);
      toast(cause instanceof Error ? cause.message : "删除失败", "error");
    }
  }

  async function handleCopyHome() {
    const ok = await copyText(window.location.origin);
    toast(ok ? "主页链接已复制" : "复制失败，请手动复制", ok ? "ok" : "error");
  }

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-[11px] font-medium tracking-[0.18em] text-[var(--text-muted)] uppercase">
            Home & Works
          </p>
          <h1 className="mt-1 text-xl font-semibold tracking-tight md:text-2xl">主页与作品</h1>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" className="btn btn-ghost btn-sm" onClick={handleCopyHome}>
            <Copy className="size-3.5" aria-hidden />
            复制链接
          </button>
          {isOwner ? (
            <button type="button" className="btn btn-primary btn-sm" onClick={() => setProfileOpen(true)}>
              <Pencil className="size-3.5" aria-hidden />
              编辑名片
            </button>
          ) : null}
        </div>
      </header>

      {!configured ? <SetupNotice /> : null}

      <section className="glass-card overflow-hidden">
        <div className="flex flex-col gap-4 p-5 md:flex-row md:items-center md:gap-6 md:p-6">
          <div className="relative shrink-0">
            <div
              className="grid size-16 place-items-center overflow-hidden rounded-2xl text-2xl font-semibold text-white md:size-20"
              style={{ backgroundImage: "linear-gradient(135deg, var(--accent), #22d3ee)" }}
            >
              {profile?.avatar_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={profile.avatar_url} alt={displayName} className="size-full object-cover" />
              ) : (
                initials(displayName)
              )}
            </div>
            <span className="absolute -right-1 -bottom-1 grid size-6 place-items-center rounded-full border border-[var(--border)] bg-[var(--surface-strong)] text-[var(--accent)]">
              <Sparkles className="size-3" aria-hidden />
            </span>
          </div>

          <div className="min-w-0 flex-1">
            <h2 className="truncate text-lg font-semibold tracking-tight md:text-xl">{displayName}</h2>
            <p className="mt-0.5 text-sm text-[var(--text-soft)]">{headline}</p>

            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-[var(--text-muted)]">
              {profile?.location ? (
                <span className="inline-flex items-center gap-1">
                  <MapPin className="size-3" aria-hidden />
                  {profile.location}
                </span>
              ) : null}
              {profile?.updated_at ? <span>更新于 {formatDate(profile.updated_at)}</span> : null}
            </div>

            {profile?.links?.length ? (
              <div className="mt-3 flex flex-wrap gap-1.5">
                {profile.links.map((link) => {
                  const Icon = linkIcon(link);
                  return (
                    <a
                      key={`${link.label}-${link.url}`}
                      href={link.url}
                      target={link.url.startsWith("http") ? "_blank" : undefined}
                      rel="noreferrer"
                      className="chip"
                    >
                      <Icon className="size-3.5" aria-hidden />
                      {link.label || link.url}
                      {link.url.startsWith("http") ? (
                        <ArrowUpRight className="size-3 opacity-60" aria-hidden />
                      ) : null}
                    </a>
                  );
                })}
              </div>
            ) : null}
          </div>
        </div>

        {profile?.bio ? (
          <p className="border-t border-[var(--border)] px-5 py-4 text-sm leading-relaxed whitespace-pre-wrap text-[var(--text-soft)] md:px-6">
            {profile.bio}
          </p>
        ) : null}
      </section>

      <section className="grid gap-4 md:grid-cols-[1.35fr_1fr]">
        <div className="glass-card p-5">
          <SectionTitle
            title="Now"
            hint="最近在推进的事，登录后可编辑"
            action={
              isOwner ? (
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setProfileOpen(true)}>
                  编辑
                </button>
              ) : null
            }
          />
          {profile?.now_items?.length ? (
            <ul className="mt-3 space-y-2">
              {profile.now_items.map((item) => (
                <li key={item} className="flex gap-2 text-sm leading-relaxed">
                  <Check className="mt-1 size-3.5 shrink-0 text-[var(--accent)]" aria-hidden />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-xs leading-relaxed text-[var(--text-muted)]">
              还没有 Now 清单。登录后点「编辑名片」，用换行分开每条，例如「在做 Personal Hub
              的实时同步」「在读完《卡片笔记写作法》」。
            </p>
          )}
        </div>

        <div className="glass-card p-5">
          <SectionTitle title="概览" hint="作品与标签数量" />
          <dl className="mt-3 grid grid-cols-3 gap-2 text-center">
            <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-soft)] px-2 py-3">
              <dt className="text-[11px] text-[var(--text-muted)]">作品</dt>
              <dd className="mt-1 text-lg font-semibold">{projects.length}</dd>
            </div>
            <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-soft)] px-2 py-3">
              <dt className="text-[11px] text-[var(--text-muted)]">精选</dt>
              <dd className="mt-1 text-lg font-semibold">
                {projects.filter((item) => item.featured).length}
              </dd>
            </div>
            <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-soft)] px-2 py-3">
              <dt className="text-[11px] text-[var(--text-muted)]">上线</dt>
              <dd className="mt-1 text-lg font-semibold">
                {projects.filter((item) => item.status === "shipped").length}
              </dd>
            </div>
          </dl>
          <p className="mt-3 text-[11px] leading-relaxed text-[var(--text-muted)]">
            所有内容存在 Supabase，换设备登录后立刻看到同一份数据。
          </p>
        </div>
      </section>

      <section>
        <SectionTitle
          title="作品集"
          hint={`${projects.length} 个作品`}
          action={
            isOwner ? (
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => {
                  setEditing(null);
                  setDialogError(null);
                  setProjectOpen(true);
                }}
              >
                <Plus className="size-3.5" aria-hidden />
                新增作品
              </button>
            ) : null
          }
        />

        {sortedProjects.length ? (
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {sortedProjects.map((project) => (
              <ProjectCard
                key={project.id}
                project={project}
                isOwner={isOwner}
                onEdit={(item) => {
                  setEditing(item);
                  setDialogError(null);
                  setProjectOpen(true);
                }}
                onDelete={handleDelete}
              />
            ))}
          </div>
        ) : (
          <div className="mt-3">
            <EmptyState
              icon={Sparkles}
              title="还没有作品"
              body={
                isOwner
                  ? "点「新增作品」把做过的项目、文章或工具挂上来。"
                  : "主人还没公开作品，可以先去知识库看公开文章。"
              }
            />
          </div>
        )}
      </section>

      <div className={cn("pt-1 text-center text-[11px] text-[var(--text-muted)]", "leading-relaxed")}>
        待办工作台 · 作品集 · 知识库复盘 · AI 工具箱 —— 一个入口全部搞定。
      </div>

      <ProfileEditor
        open={profileOpen}
        profile={profile}
        submitting={submitting}
        error={dialogError}
        onClose={() => setProfileOpen(false)}
        onSubmit={handleProfileSubmit}
      />

      <ProjectDialog
        open={projectOpen}
        project={editing}
        submitting={submitting}
        error={dialogError}
        onClose={() => {
          setProjectOpen(false);
          setEditing(null);
        }}
        onSubmit={handleProjectSubmit}
      />
    </div>
  );
}
