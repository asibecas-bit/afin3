-- Count every current signup, including topics waiting for the formation threshold.
create or replace function private.admin_catalog(p_kind text,p_search text,p_offset integer) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare items jsonb; total integer; term text:=btrim(coalesce(p_search,''));
begin
 if not private.admin_access() then raise exception using errcode='42501',message='AFIN_ADMIN_REQUIRED'; end if;
 if p_kind not in('users','groups') or p_kind is null or p_offset is null or p_offset<0 or length(term)>100 then raise exception 'AFIN_INVALID_REQUEST'; end if;
 if p_kind='users' then
  select count(*) into total from auth.users u join public.profiles p on p.id=u.id where term='' or position(lower(term) in lower(u.email))>0 or position(lower(term) in lower(p.display_name))>0;
  select coalesce(jsonb_agg(row_to_json(x)),'[]'::jsonb) into items from(
   select u.id,u.email,p.display_name,u.created_at,u.email_confirmed_at is not null as verified,(select count(*) from public.user_interests ui where ui.user_id=u.id and ui.reaction='like') as groups,
   (select count(*) from public.group_members m where m.user_id=u.id) as groups_active,
   (select count(*) from public.user_interests ui where ui.user_id=u.id and ui.reaction='like' and not exists(select 1 from public.groups g where g.interest_id=ui.interest_id)) as groups_forming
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

revoke all on function private.admin_catalog(text,text,integer) from public,anon;
grant execute on function private.admin_catalog(text,text,integer) to authenticated;
