-- ---------------------------------------------------------------------------
-- Personal Hub · 可选的图片存储桶（通常不需要执行）
--
-- 插图默认已经能用了：/api/upload 会用 service_role 自动创建公开桶 post-images 并写入，
-- 不需要任何 SQL、也不需要额外环境变量（只要配了 SUPABASE_SERVICE_ROLE_KEY）。
--
-- 只有在下面两种情况才需要执行本文件：
--   1. 你想自己在 SQL 里预建这个桶 / 自己管策略；
--   2. 你打算把上传改成浏览器直传（不走 /api/upload）。
--
-- 公开读、登录后可写：这是个人站点，只有一个 owner 账号会用写权限。
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public)
values ('post-images', 'post-images', true)
on conflict (id) do update set public = true;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'storage' and tablename = 'objects' and policyname = 'post_images_public_read'
  ) then
    create policy post_images_public_read
      on storage.objects for select
      using (bucket_id = 'post-images');
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'storage' and tablename = 'objects' and policyname = 'post_images_auth_insert'
  ) then
    create policy post_images_auth_insert
      on storage.objects for insert
      to authenticated
      with check (bucket_id = 'post-images');
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'storage' and tablename = 'objects' and policyname = 'post_images_auth_update'
  ) then
    create policy post_images_auth_update
      on storage.objects for update
      to authenticated
      using (bucket_id = 'post-images');
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'storage' and tablename = 'objects' and policyname = 'post_images_auth_delete'
  ) then
    create policy post_images_auth_delete
      on storage.objects for delete
      to authenticated
      using (bucket_id = 'post-images');
  end if;
end
$$;
