-- ============================================================================
--  Personal Hub · Supabase schema
--  在 Supabase 控制台 → SQL Editor 里整段执行即可（可重复执行）。
--  表：profiles / projects / posts / workflows / tasks / inbox_logs
--  安全模型：私人数据靠 RLS 只允许属主读写；访客只能读公开内容。
--  列名与 src/lib/types.ts 一一对应（owner_id 即属主）。
-- ============================================================================

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------------
-- 公共：updated_at 自动维护
-- ---------------------------------------------------------------------------
create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- profiles：个人名片 + 外观偏好（主页对外可见）
-- ---------------------------------------------------------------------------
create table if not exists public.profiles (
  id           uuid primary key references auth.users (id) on delete cascade,
  email        text,
  display_name text not null default '我',
  headline     text,
  bio          text,
  location     text,
  avatar_url   text,
  now_items    text[] not null default '{}',
  links        jsonb not null default '[]'::jsonb,
  theme_pref   text not null default 'aurora',
  color_mode   text not null default 'system',
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  constraint profiles_theme_pref_check check (theme_pref in ('aurora', 'warm', 'minimal')),
  constraint profiles_color_mode_check check (color_mode in ('light', 'dark', 'system'))
);

drop trigger if exists profiles_touch on public.profiles;
create trigger profiles_touch before update on public.profiles
for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------------
-- projects：作品集（公开）
-- ---------------------------------------------------------------------------
create table if not exists public.projects (
  id          uuid primary key default gen_random_uuid(),
  owner_id    uuid not null references auth.users (id) on delete cascade,
  title       text not null,
  summary     text,
  description text,
  cover_url   text,
  url         text,
  repo_url    text,
  stack       text[] not null default '{}',
  tags        text[] not null default '{}',
  status      text not null default 'shipped',
  featured    boolean not null default false,
  sort_order  integer not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint projects_status_check check (status in ('building', 'shipped', 'archived'))
);

create index if not exists projects_owner_idx on public.projects (owner_id, sort_order, created_at desc);

drop trigger if exists projects_touch on public.projects;
create trigger projects_touch before update on public.projects
for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------------
-- posts：知识库（公开文章 + 私有复盘）
-- ---------------------------------------------------------------------------
create table if not exists public.posts (
  id          uuid primary key default gen_random_uuid(),
  owner_id    uuid not null references auth.users (id) on delete cascade,
  kind        text not null default 'article',
  review_type text,
  title       text not null,
  slug        text,
  excerpt     text,
  content     text not null default '',
  tags        text[] not null default '{}',
  status      text not null default 'draft',
  is_public   boolean not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint posts_kind_check check (kind in ('article', 'review')),
  constraint posts_status_check check (status in ('draft', 'ongoing', 'done')),
  constraint posts_review_type_check check (review_type is null or review_type in ('daily', 'weekly', 'project')),
  constraint posts_slug_unique unique (owner_id, slug)
);

create index if not exists posts_kind_idx on public.posts (kind, is_public, status, created_at desc);
create index if not exists posts_owner_idx on public.posts (owner_id, updated_at desc);

drop trigger if exists posts_touch on public.posts;
create trigger posts_touch before update on public.posts
for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------------
-- workflows：AI 工具箱
-- ---------------------------------------------------------------------------
create table if not exists public.workflows (
  id          uuid primary key default gen_random_uuid(),
  owner_id    uuid not null references auth.users (id) on delete cascade,
  title       text not null,
  category    text not null default 'prompt',
  description text,
  content     text not null default '',
  tags        text[] not null default '{}',
  is_public   boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint workflows_category_check check (category in ('prompt', 'eval', 'automation', 'config'))
);

create index if not exists workflows_owner_idx on public.workflows (owner_id, category, updated_at desc);

drop trigger if exists workflows_touch on public.workflows;
create trigger workflows_touch before update on public.workflows
for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------------
-- tasks：待办（Realtime 实时同步）
-- ---------------------------------------------------------------------------
create table if not exists public.tasks (
  id           uuid primary key default gen_random_uuid(),
  owner_id     uuid not null references auth.users (id) on delete cascade,
  title        text not null,
  notes        text,
  status       text not null default 'todo',
  priority     text not null default 'normal',
  due_at       timestamptz,
  source       text not null default 'manual',
  pinned       boolean not null default false,
  tags         text[] not null default '{}',
  completed_at timestamptz,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  constraint tasks_status_check check (status in ('todo', 'doing', 'done')),
  constraint tasks_priority_check check (priority in ('low', 'normal', 'high')),
  constraint tasks_source_check check (source in ('manual', 'feishu', 'email', 'qq', 'n8n', 'ai'))
);

create index if not exists tasks_owner_due_idx on public.tasks (owner_id, status, due_at);
create index if not exists tasks_owner_pinned_idx on public.tasks (owner_id, pinned desc, due_at);
create index if not exists tasks_owner_created_idx on public.tasks (owner_id, created_at desc);

drop trigger if exists tasks_touch on public.tasks;
create trigger tasks_touch before update on public.tasks
for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------------
-- inbox_logs：收集箱收据（谁在什么时候推了什么、解析成几条）
-- ---------------------------------------------------------------------------
create table if not exists public.inbox_logs (
  id         uuid primary key default gen_random_uuid(),
  owner_id   uuid not null references auth.users (id) on delete cascade,
  source     text not null default 'n8n',
  raw_text   text not null,
  parsed     jsonb not null default '[]'::jsonb,
  task_ids   uuid[] not null default '{}',
  status     text not null default 'ok',
  error      text,
  created_at timestamptz not null default now(),
  constraint inbox_logs_status_check check (status in ('ok', 'error')),
  constraint inbox_logs_source_check check (source in ('manual', 'feishu', 'email', 'qq', 'n8n', 'ai'))
);

create index if not exists inbox_logs_owner_idx on public.inbox_logs (owner_id, created_at desc);

-- ---------------------------------------------------------------------------
-- 行级安全（RLS）
-- ---------------------------------------------------------------------------
alter table public.profiles   enable row level security;
alter table public.projects   enable row level security;
alter table public.posts      enable row level security;
alter table public.workflows  enable row level security;
alter table public.tasks      enable row level security;
alter table public.inbox_logs enable row level security;

-- profiles：所有人可读（主页名片），只有本人可写
drop policy if exists "profiles read for all" on public.profiles;
create policy "profiles read for all" on public.profiles
  for select using (true);

drop policy if exists "profiles insert self" on public.profiles;
create policy "profiles insert self" on public.profiles
  for insert with check (auth.uid() = id);

drop policy if exists "profiles update self" on public.profiles;
create policy "profiles update self" on public.profiles
  for update using (auth.uid() = id) with check (auth.uid() = id);

-- projects：所有人可读，属主可增删改
drop policy if exists "projects read for all" on public.projects;
create policy "projects read for all" on public.projects
  for select using (true);

drop policy if exists "projects write owner" on public.projects;
create policy "projects write owner" on public.projects
  for all using (auth.uid() = owner_id) with check (auth.uid() = owner_id);

-- posts：公开文章任何人可读；私有复盘只有属主可读
drop policy if exists "posts read public or own" on public.posts;
create policy "posts read public or own" on public.posts
  for select using ((kind = 'article' and is_public = true) or auth.uid() = owner_id);

drop policy if exists "posts write owner" on public.posts;
create policy "posts write owner" on public.posts
  for all using (auth.uid() = owner_id) with check (auth.uid() = owner_id);

-- workflows：公开的任何人可读，属主全权
drop policy if exists "workflows read public or own" on public.workflows;
create policy "workflows read public or own" on public.workflows
  for select using (is_public = true or auth.uid() = owner_id);

drop policy if exists "workflows write owner" on public.workflows;
create policy "workflows write owner" on public.workflows
  for all using (auth.uid() = owner_id) with check (auth.uid() = owner_id);

-- tasks / inbox_logs：只有属主
drop policy if exists "tasks owner all" on public.tasks;
create policy "tasks owner all" on public.tasks
  for all using (auth.uid() = owner_id) with check (auth.uid() = owner_id);

drop policy if exists "inbox_logs owner all" on public.inbox_logs;
create policy "inbox_logs owner all" on public.inbox_logs
  for all using (auth.uid() = owner_id) with check (auth.uid() = owner_id);

-- ---------------------------------------------------------------------------
-- Realtime：待办与知识库要多端秒级同步
-- ---------------------------------------------------------------------------
alter table public.tasks replica identity full;
alter table public.posts replica identity full;

do $$
begin
  begin
    alter publication supabase_realtime add table public.tasks;
  exception
    when duplicate_object then null;
    when undefined_object then null;
  end;
  begin
    alter publication supabase_realtime add table public.posts;
  exception
    when duplicate_object then null;
    when undefined_object then null;
  end;
end;
$$;

-- ---------------------------------------------------------------------------
-- 新用户注册后自动建 profile（前端首屏就不会空转）
-- ---------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, display_name)
  values (
    new.id,
    new.email,
    coalesce(
      nullif(new.raw_user_meta_data ->> 'display_name', ''),
      split_part(coalesce(new.email, 'me'), '@', 1)
    )
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- 可选示例数据：登录后把 <YOUR_USER_ID> 换成自己的 uid 再执行
-- ---------------------------------------------------------------------------
-- insert into public.projects (owner_id, title, summary, stack, url, featured)
-- values ('<YOUR_USER_ID>', 'Personal Hub', '一个跑在 Vercel + Supabase 的个人综合中台',
--         array['Next.js', 'Supabase'], 'https://example.com', true);
