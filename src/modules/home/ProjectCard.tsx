"use client";

import { ArrowUpRight, GitBranch, Globe, Pencil, Star, Trash2 } from "lucide-react";

import type { Project } from "@/lib/types";
import { cn } from "@/lib/utils";
import { PROJECT_STATUSES, optionLabel } from "@/lib/constants";

export function ProjectCard({
  project,
  isOwner,
  onEdit,
  onDelete,
}: {
  project: Project;
  isOwner: boolean;
  onEdit: (project: Project) => void;
  onDelete: (project: Project) => void;
}) {
  return (
    <article className="glass-card group flex flex-col gap-2.5 p-4 transition-transform duration-200 hover:-translate-y-0.5">
      <div className="flex items-start gap-2">
        <h3 className="min-w-0 flex-1 text-[15px] leading-snug font-semibold tracking-tight">
          {project.title}
        </h3>
        {project.featured ? (
          <Star className="mt-0.5 size-3.5 shrink-0 text-[var(--warn)]" aria-label="精选" />
        ) : null}
        <span
          className={cn(
            "badge shrink-0",
            project.status === "shipped"
              ? "text-[var(--ok)]"
              : project.status === "building"
                ? "text-[var(--info)]"
                : "text-[var(--text-muted)]",
          )}
        >
          {optionLabel(PROJECT_STATUSES, project.status)}
        </span>
      </div>

      {project.summary ? (
        <p className="text-xs leading-relaxed text-[var(--text-soft)]">{project.summary}</p>
      ) : null}

      {project.stack.length > 0 ? (
        <p className="text-[11px] text-[var(--text-muted)]">{project.stack.join(" · ")}</p>
      ) : null}

      {project.tags.length > 0 ? (
        <div className="flex flex-wrap gap-1">
          {project.tags.slice(0, 5).map((tag) => (
            <span key={tag} className="tag">
              #{tag}
            </span>
          ))}
        </div>
      ) : null}

      <div className="mt-auto flex items-center gap-2 pt-1">
        {project.url ? (
          <a href={project.url} target="_blank" rel="noreferrer" className="btn btn-ghost btn-sm">
            <Globe className="size-3.5" aria-hidden />
            访问
            <ArrowUpRight className="size-3" aria-hidden />
          </a>
        ) : null}
        {project.repo_url ? (
          <a href={project.repo_url} target="_blank" rel="noreferrer" className="btn btn-ghost btn-sm">
            <GitBranch className="size-3.5" aria-hidden />
            源码
          </a>
        ) : null}

        {isOwner ? (
          <div className="ml-auto flex items-center gap-1 opacity-70 transition-opacity group-hover:opacity-100">
            <button
              type="button"
              className="icon-btn size-8"
              onClick={() => onEdit(project)}
              aria-label="编辑作品"
            >
              <Pencil className="size-3.5" aria-hidden />
            </button>
            <button
              type="button"
              className="icon-btn size-8 hover:text-[var(--danger)]"
              onClick={() => onDelete(project)}
              aria-label="删除作品"
            >
              <Trash2 className="size-3.5" aria-hidden />
            </button>
          </div>
        ) : null}
      </div>
    </article>
  );
}
