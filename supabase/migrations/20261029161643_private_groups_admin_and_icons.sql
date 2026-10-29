-- Visibility is enforced in the database, including every aggregate/catalog projection.
alter table public.groups add column visibility text not null default 'public' check(visibility in ('public','private'));
alter table public.groups add column icon_path text;
create function private.is_group_owner(p_group uuid) returns boolean language sql stable security definer set search_path='' as $$
 select auth.uid() is not null and exists(select 1 from private.group_creation_requests where group_id=p_group and user_id=auth.uid())
$$;
create function private.can_view_group(p_group uuid) returns boolean language sql stable security definer set search_path='' as $$
 select auth.uid() is not null and exists(select 1 from public.groups g where g.id=p_group and
 (g.visibility='public' or exists(select 1 from public.group_members m where m.group_id=g.id and m.user_id=auth.uid()) or private.is_group_owner(g.id)))
$$;
create function private.can_view_interest(p_interest uuid) returns boolean language sql stable security definer set search_path='' as $$
 select auth.uid() is not null and not exists(select 1 from public.groups g where g.interest_id=p_interest and not private.can_view_group(g.id))
$$;
revoke all on function private.is_group_owner(uuid),private.can_view_group(uuid),private.can_view_interest(uuid) from public,anon;
grant execute on function private.is_group_owner(uuid),private.can_view_group(uuid),private.can_view_interest(uuid) to authenticated;
alter policy "Groups readable" on public.groups using(private.can_view_group(id));
alter policy "Interests readable" on public.interests using(private.can_view_interest(id));

create table private.group_invitations(
 id uuid primary key default gen_random_uuid(), group_id uuid not null references public.groups(id) on delete cascade,
 token_hash text not null unique, created_by uuid not null references auth.users(id) on delete cascade,
 created_at timestamptz not null default now(), expires_at timestamptz not null default now()+interval '7 days',
 used_by uuid references auth.users(id) on delete set null, accepted_at timestamptz, revoked_at timestamptz
);
alter table private.group_invitations enable row level security;
revoke all on private.group_invitations from public,anon,authenticated;
create index group_invitations_group_idx on private.group_invitations(group_id);
create index group_invitations_creator_idx on private.group_invitations(created_by);
create index group_invitations_user_idx on private.group_invitations(used_by);
create function private.guard_private_group_join() returns trigger language plpgsql security definer set search_path='' as $$
declare grp uuid;
begin
 if new.reaction<>'like' then return new; end if;
 select id into grp from public.groups where interest_id=new.interest_id and visibility='private';
 if grp is null then return new; end if;
 if exists(select 1 from private.group_creation_requests where group_id=grp and user_id=new.user_id)
 or exists(select 1 from public.group_members where group_id=grp and user_id=new.user_id)
 or exists(select 1 from private.group_invitations where group_id=grp and used_by=new.user_id and accepted_at is null and revoked_at is null and expires_at>now()) then return new; end if;
 raise exception using errcode='42501',message='AFIN_PRIVATE_INVITATION_REQUIRED';
end;
$$;
revoke all on function private.guard_private_group_join() from public,anon,authenticated;
create trigger aa_guard_private_group_join before insert or update of reaction on public.user_interests for each row execute function private.guard_private_group_join();

create function private.create_group_with_options(
 p_request_id uuid,p_name text,p_description text,p_category text,p_mode text,p_country_code text,p_region text,p_city text,p_visibility text,p_icon_path text
) returns uuid language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid(); existing private.group_creation_requests%rowtype; topic uuid;
begin
 if uid is null then raise exception 'AFIN_AUTH_REQUIRED'; end if;
 perform pg_advisory_xact_lock(187692,hashtext(uid::text));
 if p_request_id is null then raise exception 'AFIN_INVALID_GROUP'; end if;
 if exists(select 1 from private.retired_group_requests where request_id=p_request_id) then raise exception 'AFIN_GROUP_ALREADY_DELETED'; end if;
 select * into existing from private.group_creation_requests where request_id=p_request_id;
 if found then
  if existing.user_id<>uid then raise exception 'AFIN_INVALID_REQUEST'; end if;
  if existing.group_id is null then raise exception 'AFIN_GROUP_ALREADY_DELETED'; end if;
  return existing.group_id;
 end if;
 if p_name is null or length(btrim(p_name)) not between 3 and 80 or p_description is null or length(btrim(p_description)) not between 10 and 500
 or p_category is null or length(btrim(p_category)) not between 2 and 40 or p_mode is null or p_mode not in('local','online','both')
 or p_visibility is null or p_visibility not in('public','private') then raise exception 'AFIN_INVALID_GROUP'; end if;
 if p_mode='online' then
  if p_country_code is not null or p_region is not null or p_city is not null then raise exception 'AFIN_INVALID_GROUP'; end if;
 elsif p_country_code is null or p_country_code !~ '^[A-Z]{2}$' or p_region is null or length(btrim(p_region)) not between 2 and 80 or p_city is null or length(btrim(p_city)) not between 2 and 80 then raise exception 'AFIN_INVALID_GROUP'; end if;
 if p_icon_path is not null and (p_icon_path<>uid::text||'/'||p_request_id::text||'.webp' or not exists(select 1 from storage.objects where bucket_id='group-icons' and name=p_icon_path)) then raise exception 'AFIN_INVALID_GROUP_ICON'; end if;
 insert into public.interests(slug,name,description,emoji,category) values('grupo-'||p_request_id::text,btrim(p_name),btrim(p_description),'💬',btrim(p_category)) returning id into topic;
 insert into public.groups(id,interest_id,name,description,meeting_mode,country_code,region,city,visibility,icon_path)
 values(p_request_id,topic,btrim(p_name),btrim(p_description),p_mode,p_country_code,btrim(p_region),btrim(p_city),p_visibility,p_icon_path);
 -- The registry must exist before the creator's private-group reaction is validated.
 insert into private.group_creation_requests(request_id,user_id,group_id) values(p_request_id,uid,p_request_id);
 insert into public.user_interests(user_id,interest_id,reaction) values(uid,topic,'like');
 return p_request_id;
end;
$$;
create function public.create_group_with_options(
 p_request_id uuid,p_name text,p_description text,p_category text,p_mode text,p_country_code text,p_region text,p_city text,p_visibility text,p_icon_path text
) returns uuid language sql security invoker set search_path='' as $$ select private.create_group_with_options(p_request_id,p_name,p_description,p_category,p_mode,p_country_code,p_region,p_city,p_visibility,p_icon_path) $$;
revoke all on function private.create_group_with_options(uuid,text,text,text,text,text,text,text,text,text),public.create_group_with_options(uuid,text,text,text,text,text,text,text,text,text) from public,anon;
grant execute on function private.create_group_with_options(uuid,text,text,text,text,text,text,text,text,text),public.create_group_with_options(uuid,text,text,text,text,text,text,text,text,text) to authenticated;

create function private.create_group_invitation(p_group uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare token text:=replace(gen_random_uuid()::text,'-','')||replace(gen_random_uuid()::text,'-',''); inv private.group_invitations%rowtype;
begin
 if auth.uid() is null or not private.is_group_owner(p_group) or not exists(select 1 from public.groups where id=p_group and visibility='private') then raise exception 'AFIN_INVITATION_FORBIDDEN'; end if;
 perform pg_advisory_xact_lock(hashtext(p_group::text));
 if (select count(*) from private.group_invitations where group_id=p_group and accepted_at is null and revoked_at is null and expires_at>now())>=50 then raise exception 'AFIN_TOO_MANY_INVITATIONS'; end if;
 insert into private.group_invitations(group_id,token_hash,created_by) values(p_group,encode(sha256(convert_to(token,'UTF8')),'hex'),auth.uid()) returning * into inv;
 return jsonb_build_object('id',inv.id,'token',token,'expires_at',inv.expires_at);
end;
$$;
create function private.accept_group_invitation(p_token text) returns uuid language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid(); inv private.group_invitations%rowtype; topic uuid;
begin
 if uid is null then raise exception 'AFIN_AUTH_REQUIRED'; end if;
 if p_token is null or p_token !~ '^[a-f0-9]{64}$' then raise exception 'AFIN_INVALID_INVITATION'; end if;
 -- Follow the user-quota / group lock order used by ordinary reactions.
 perform pg_advisory_xact_lock(187692,hashtext(uid::text));
 select * into inv from private.group_invitations where token_hash=encode(sha256(convert_to(p_token,'UTF8')),'hex') for update;
 if not found or inv.revoked_at is not null or inv.expires_at<=now() then raise exception 'AFIN_INVALID_INVITATION'; end if;
 if inv.accepted_at is not null then
  if inv.used_by=uid and exists(select 1 from public.group_members where group_id=inv.group_id and user_id=uid) then return inv.group_id; end if;
  raise exception 'AFIN_INVALID_INVITATION';
 end if;
 select interest_id into topic from public.groups where id=inv.group_id and visibility='private';
 if topic is null then raise exception 'AFIN_INVALID_INVITATION'; end if;
 update private.group_invitations set used_by=uid where id=inv.id;
 insert into public.user_interests(user_id,interest_id,reaction) values(uid,topic,'like') on conflict(user_id,interest_id) do update set reaction='like',updated_at=now();
 update private.group_invitations set accepted_at=now() where id=inv.id;
 return inv.group_id;
end;
$$;
create function private.group_invitations(p_group uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if auth.uid() is null or not private.is_group_owner(p_group) then raise exception 'AFIN_INVITATION_FORBIDDEN'; end if;
 return coalesce((select jsonb_agg(row_to_json(x)) from(select id,created_at,expires_at,accepted_at,revoked_at from private.group_invitations where group_id=p_group order by created_at desc,id desc limit 100)x),'[]'::jsonb);
end;
$$;
create function private.revoke_group_invitation(p_id uuid) returns boolean language plpgsql security definer set search_path='' as $$
declare grp uuid;
begin
 select group_id into grp from private.group_invitations where id=p_id;
 if auth.uid() is null or not private.is_group_owner(grp) then raise exception 'AFIN_INVITATION_FORBIDDEN'; end if;
 update private.group_invitations set revoked_at=now() where id=p_id and accepted_at is null;
 return found;
end;
$$;
create function public.create_group_invitation(p_group uuid) returns jsonb language sql security invoker set search_path='' as $$ select private.create_group_invitation(p_group) $$;
create function public.accept_group_invitation(p_token text) returns uuid language sql security invoker set search_path='' as $$ select private.accept_group_invitation(p_token) $$;
create function public.group_invitations(p_group uuid) returns jsonb language sql security invoker set search_path='' as $$ select private.group_invitations(p_group) $$;
create function public.revoke_group_invitation(p_id uuid) returns boolean language sql security invoker set search_path='' as $$ select private.revoke_group_invitation(p_id) $$;
create function public.group_invite_admin(p_group uuid) returns boolean language sql stable security invoker set search_path='' as $$ select private.is_group_owner(p_group) $$;
revoke all on function private.create_group_invitation(uuid),private.accept_group_invitation(text),private.group_invitations(uuid),private.revoke_group_invitation(uuid),public.create_group_invitation(uuid),public.accept_group_invitation(text),public.group_invitations(uuid),public.revoke_group_invitation(uuid),public.group_invite_admin(uuid) from public,anon;
grant execute on function private.create_group_invitation(uuid),private.accept_group_invitation(text),private.group_invitations(uuid),private.revoke_group_invitation(uuid),public.create_group_invitation(uuid),public.accept_group_invitation(text),public.group_invitations(uuid),public.revoke_group_invitation(uuid),public.group_invite_admin(uuid) to authenticated;

-- No notifications/projections/aggregate IDs for hidden groups.
create or replace function private.notify_new_group() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.visibility='private' then return new; end if;
 insert into public.notifications(recipient_id,group_id,kind,event_id)
 select p.id,new.id,'group_created',new.id from public.profiles p where p.id is distinct from auth.uid()
 and not exists(select 1 from public.user_blocks b where b.blocker_id=p.id and b.blocked_id=auth.uid()) on conflict do nothing;
 return new;
end;
$$;
create or replace function private.sync_landing_group() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.visibility='private' then delete from public.landing_groups where id=new.id; return new; end if;
 insert into public.landing_groups(id,name,emoji,slug,created_at)
 select new.id,new.name,i.emoji,i.slug,new.created_at from public.interests i where i.id=new.interest_id
 on conflict(id) do update set name=excluded.name,emoji=excluded.emoji,slug=excluded.slug,created_at=excluded.created_at;
 return new;
end;
$$;
create or replace function public.interest_like_counts() returns table(interest_id uuid,likes integer) language sql stable security definer set search_path='' as $$
 select i.id,coalesce(count(ui.user_id) filter(where ui.reaction='like'),0)::integer from public.interests i left join public.user_interests ui on ui.interest_id=i.id where private.can_view_interest(i.id) group by i.id
$$;
create or replace function public.group_member_counts() returns table(group_id uuid,members integer) language sql stable security definer set search_path='' as $$
 select g.id,count(m.user_id)::integer from public.groups g left join public.group_members m on m.group_id=g.id where private.can_view_group(g.id) group by g.id
$$;

CREATE OR REPLACE FUNCTION private.location_interest_matches()
RETURNS TABLE(interest_id uuid, local_people integer, online_people integer)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  WITH me AS (
    SELECT * FROM public.location_preferences WHERE user_id = (select auth.uid())
  ), peers AS (
    SELECT p.user_id,
      (m.participation IN ('local', 'both') AND p.participation IN ('local', 'both')
       AND p.country_code = m.country_code
       AND private.location_key(p.region) = private.location_key(m.region)
       AND private.location_key(p.city) = private.location_key(m.city)) AS is_local,
      (m.participation IN ('online', 'both') AND p.participation IN ('online', 'both')) AS is_online
    FROM me m JOIN public.location_preferences p ON p.user_id <> m.user_id
    WHERE (select auth.uid()) IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.user_blocks b WHERE b.blocker_id=(select auth.uid()) AND b.blocked_id=p.user_id)
  )
  SELECT ui.interest_id,
    count(*) FILTER (WHERE p.is_local)::integer,
    count(*) FILTER (WHERE p.is_online)::integer
  FROM peers p JOIN public.user_interests ui ON ui.user_id = p.user_id AND ui.reaction = 'like'
  WHERE (p.is_local OR p.is_online) AND private.can_view_interest(ui.interest_id)
  GROUP BY ui.interest_id
$$;


CREATE OR REPLACE FUNCTION private.group_creator(p_group uuid)
RETURNS TABLE(kind text,display_name text,is_self boolean)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE _uid uuid:=auth.uid(); _owner uuid; _custom boolean;
BEGIN
 IF _uid IS NULL THEN RAISE EXCEPTION 'AFIN_AUTH_REQUIRED'; END IF;
 IF NOT private.can_view_group(p_group) THEN RETURN; END IF;
 SELECT i.slug=('grupo-'||g.id::text) INTO _custom FROM public.groups g JOIN public.interests i ON i.id=g.interest_id WHERE g.id=p_group;
 IF NOT FOUND THEN RETURN; END IF;
 SELECT r.user_id INTO _owner FROM private.group_creation_requests r WHERE r.group_id=p_group LIMIT 1;
 IF _owner IS NULL AND NOT _custom THEN RETURN QUERY SELECT 'automatic'::text,NULL::text,false; RETURN; END IF;
 IF _owner IS NULL THEN RETURN QUERY SELECT 'unavailable'::text,NULL::text,false; RETURN; END IF;
 RETURN QUERY SELECT 'person'::text,p.display_name,_owner=_uid FROM public.profiles p WHERE p.id=_owner;
END;
$$;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('group-icons','group-icons',false,1048576,array['image/webp']);
create policy group_icons_read on storage.objects for select to authenticated using (
 bucket_id='group-icons' and ((storage.foldername(name))[1]=(select auth.uid())::text
 or exists(select 1 from public.groups g where g.icon_path=storage.objects.name and private.can_view_group(g.id)))
);
create policy group_icons_insert on storage.objects for insert to authenticated with check (
 bucket_id='group-icons' and (storage.foldername(name))[1]=(select auth.uid())::text
 and name ~ ('^'||(select auth.uid())::text||'/[a-f0-9-]{36}\.webp$')
 and exists(select 1 from public.profiles where id=(select auth.uid()))
);
create policy group_icons_delete on storage.objects for delete to authenticated using(bucket_id='group-icons' and (storage.foldername(name))[1]=(select auth.uid())::text);

-- Administrator access is attached only to a server-verified Auth account.
create table private.admin_enrollments(email text primary key,claimed_by uuid unique references auth.users(id) on delete set null);
alter table private.admin_enrollments enable row level security;
revoke all on private.admin_enrollments from public,anon,authenticated;
insert into private.admin_enrollments(email) values('albert@afin3.com');
create function private.claim_administrator_enrollment() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.email_confirmed_at is not null and new.email is not null then
  update private.admin_enrollments set claimed_by=new.id where email=lower(new.email) and (claimed_by is null or claimed_by=new.id);
  if found then insert into private.app_moderators(user_id) values(new.id) on conflict do nothing; end if;
 end if;
 return new;
end;
$$;
revoke all on function private.claim_administrator_enrollment() from public,anon,authenticated;
create trigger claim_administrator_enrollment after insert or update of email,email_confirmed_at on auth.users for each row execute function private.claim_administrator_enrollment();
update private.admin_enrollments e set claimed_by=u.id from auth.users u where lower(u.email)=e.email and u.email_confirmed_at is not null;
insert into private.app_moderators(user_id) select claimed_by from private.admin_enrollments where claimed_by is not null on conflict do nothing;
create function private.admin_access() returns boolean language sql stable security definer set search_path='' as $$
 select auth.uid() is not null and exists(select 1 from private.app_moderators where user_id=auth.uid())
$$;
create function public.admin_access() returns boolean language sql stable security invoker set search_path='' as $$ select private.admin_access() $$;
create function private.admin_catalog(p_kind text,p_search text,p_offset integer) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare items jsonb; total integer; term text:=btrim(coalesce(p_search,''));
begin
 if not private.admin_access() then raise exception using errcode='42501',message='AFIN_ADMIN_REQUIRED'; end if;
 if p_kind not in('users','groups') or p_kind is null or p_offset is null or p_offset<0 or length(term)>100 then raise exception 'AFIN_INVALID_REQUEST'; end if;
 if p_kind='users' then
  select count(*) into total from auth.users u join public.profiles p on p.id=u.id where term='' or position(lower(term) in lower(u.email))>0 or position(lower(term) in lower(p.display_name))>0;
  select coalesce(jsonb_agg(row_to_json(x)),'[]'::jsonb) into items from(
   select u.id,u.email,p.display_name,u.created_at,u.email_confirmed_at is not null as verified,(select count(*) from public.group_members m where m.user_id=u.id) as groups
   from auth.users u join public.profiles p on p.id=u.id where term='' or position(lower(term) in lower(u.email))>0 or position(lower(term) in lower(p.display_name))>0
   order by u.created_at desc,u.id limit 50 offset p_offset
  )x;
 else
  select count(*) into total from public.groups g where term='' or position(lower(term) in lower(g.name))>0;
  select coalesce(jsonb_agg(row_to_json(x)),'[]'::jsonb) into items from(
   select g.id,g.name,g.description,g.visibility,g.created_at,i.slug,(select count(*) from public.group_members m where m.group_id=g.id) as members,
   (select p.display_name from private.group_creation_requests r join public.profiles p on p.id=r.user_id where r.group_id=g.id limit 1) as creator
   from public.groups g join public.interests i on i.id=g.interest_id where term='' or position(lower(term) in lower(g.name))>0 order by g.created_at desc,g.id limit 50 offset p_offset
  )x;
 end if;
 return jsonb_build_object('items',items,'total',total);
end;
$$;
create function public.admin_catalog(p_kind text,p_search text,p_offset integer) returns jsonb language sql stable security invoker set search_path='' as $$ select private.admin_catalog(p_kind,p_search,p_offset) $$;
revoke all on function private.admin_access(),public.admin_access(),private.admin_catalog(text,text,integer),public.admin_catalog(text,text,integer) from public,anon;
grant execute on function private.admin_access(),public.admin_access(),private.admin_catalog(text,text,integer),public.admin_catalog(text,text,integer) to authenticated;
