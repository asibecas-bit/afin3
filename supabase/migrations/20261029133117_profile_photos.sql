alter table public.profiles add column avatar_path text;
alter table public.profiles add constraint profile_photo_own_path check (
 avatar_path is null or avatar_path ~ ('^' || id::text || '/[a-f0-9-]{36}\.webp$')
);
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('profile-photos','profile-photos',false,1048576,array['image/webp']);
create policy profile_photos_read on storage.objects for select to authenticated using (
 bucket_id='profile-photos' and (
  (storage.foldername(name))[1]=(select auth.uid())::text
  or exists(select 1 from public.profiles p where p.avatar_path=storage.objects.name
    and public.shares_group_with((select auth.uid()),p.id))
 )
);
create policy profile_photos_insert on storage.objects for insert to authenticated with check (
 bucket_id='profile-photos' and (storage.foldername(name))[1]=(select auth.uid())::text
 and name ~ ('^' || (select auth.uid())::text || '/[a-f0-9-]{36}\.webp$')
 and exists(select 1 from public.profiles p where p.id=(select auth.uid()))
);
create policy profile_photos_delete on storage.objects for delete to authenticated using (
 bucket_id='profile-photos' and (storage.foldername(name))[1]=(select auth.uid())::text
);
-- Uploads always use fresh immutable keys. No UPDATE/upsert permission is granted.
