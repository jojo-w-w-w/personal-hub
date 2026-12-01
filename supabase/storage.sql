-- ---------------------------------------------------------------------------
-- Personal Hub · 可选的图片存储桶
--
-- 不执行这个文件也能插图：编辑器会把图片压到 300KB 以内直接内嵌进 posts.content。
-- 想换成对象存储（正文更轻、多端同步更快）时：
--   1. 在 Supabase SQL Editor 里执行本文件；
--   2. 在 .env.local 和 Vercel 里加 NEXT_PUBLIC_IMAGE_BUCKET=post-images；
--   3. 已登录状态下插图会自动上传，上传失败仍会回退成内嵌。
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
