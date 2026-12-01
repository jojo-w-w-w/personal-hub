/**
 * 全站共享的类型定义（与 supabase/schema.sql 一一对应）。
 * 数据库列统一 snake_case，这里保持同名，避免到处做字段映射。
 */

export type ThemeStyle = "aurora" | "warm" | "minimal";
export type ColorMode = "light" | "dark" | "system";

export type TaskStatus = "todo" | "doing" | "done";
export type TaskPriority = "low" | "normal" | "high";
export type TaskSource = "manual" | "feishu" | "email" | "qq" | "n8n" | "ai";

export type PostKind = "article" | "review";
export type PostStatus = "draft" | "ongoing" | "done";
export type ReviewType = "daily" | "weekly" | "project";

export type WorkflowCategory = "prompt" | "eval" | "automation" | "config";
export type ProjectStatus = "building" | "shipped" | "archived";

export interface ProfileLink {
  label: string;
  url: string;
}

export interface Profile {
  id: string;
  display_name: string;
  headline: string | null;
  bio: string | null;
  avatar_url: string | null;
  location: string | null;
  now_items: string[];
  links: ProfileLink[];
  theme_pref: ThemeStyle;
  color_mode: ColorMode;
  created_at: string;
  updated_at: string;
}

export interface Project {
  id: string;
  owner_id: string;
  title: string;
  summary: string | null;
  description: string | null;
  cover_url: string | null;
  url: string | null;
  repo_url: string | null;
  stack: string[];
  tags: string[];
  status: ProjectStatus;
  featured: boolean;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface Post {
  id: string;
  owner_id: string;
  kind: PostKind;
  review_type: ReviewType | null;
  title: string;
  slug: string | null;
  excerpt: string | null;
  content: string;
  tags: string[];
  status: PostStatus;
  is_public: boolean;
  created_at: string;
  updated_at: string;
}

export interface Workflow {
  id: string;
  owner_id: string;
  title: string;
  category: WorkflowCategory;
  description: string | null;
  content: string;
  tags: string[];
  is_public: boolean;
  created_at: string;
  updated_at: string;
}

export interface Task {
  id: string;
  owner_id: string;
  title: string;
  notes: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  due_at: string | null;
  source: TaskSource;
  pinned: boolean;
  tags: string[];
  completed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface InboxLog {
  id: string;
  owner_id: string;
  source: TaskSource;
  raw_text: string;
  parsed: TaskDraft[];
  task_ids: string[];
  status: "ok" | "error";
  error: string | null;
  created_at: string;
}

/** 尚未落库的任务草稿：AI 收集箱 / 外部推送 / 本地解析器共用。 */
export interface TaskDraft {
  title: string;
  notes?: string | null;
  due_at?: string | null;
  priority?: TaskPriority;
  source?: TaskSource;
  tags?: string[];
}

/** 新建 / 更新时允许的字段（owner_id 与时间戳由数据库负责）。 */
export type TaskInput = Partial<Omit<Task, "id" | "owner_id" | "created_at" | "updated_at">> & {
  title: string;
};

export type ProjectInput = Partial<Omit<Project, "id" | "owner_id" | "created_at" | "updated_at">> & {
  title: string;
};

export type PostInput = Partial<Omit<Post, "id" | "owner_id" | "created_at" | "updated_at">> & {
  title: string;
  kind: PostKind;
};

export type WorkflowInput = Partial<
  Omit<Workflow, "id" | "owner_id" | "created_at" | "updated_at">
> & {
  title: string;
  category: WorkflowCategory;
};

export type ProfileInput = Partial<Omit<Profile, "id" | "created_at" | "updated_at">>;
