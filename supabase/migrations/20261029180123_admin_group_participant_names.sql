-- Only the guarded administrator summary exposes these display names.
-- Actual groups list current members; forming topics list current likes.
create or replace function private.admin_groups_catalog(p_search text,p_offset integer,p_state text) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare result jsonb; term text:=btrim(coalesce(p_search,''));
begin
 if not private.admin_access() then raise exception using errcode='42501',message='AFIN_ADMIN_REQUIRED'; end if;
 if p_offset is null or p_offset<0 or length(term)>100 or p_state is null or p_state not in('current','all','active','forming','inactive') then raise exception 'AFIN_INVALID_REQUEST'; end if;
 with catalog as (
  select g.id,g.name,g.description,g.visibility,g.created_at,i.slug,
   case when g.is_active then 'active' else 'inactive' end as state,
   (select count(*) from public.group_members m where m.group_id=g.id) as members,
   (select count(*) from public.user_interests ui where ui.interest_id=i.id and ui.reaction='like') as interested,
   (select p.display_name from private.group_creation_requests q join public.profiles p on p.id=q.user_id where q.group_id=g.id limit 1) as creator,
   coalesce((select array_agg(coalesce(p.display_name,'') order by lower(coalesce(p.display_name,'')),m.user_id)
    from public.group_members m left join public.profiles p on p.id=m.user_id where m.group_id=g.id),array[]::text[]) as participant_names
  from public.groups g join public.interests i on i.id=g.interest_id
  union all
  select i.id,i.name,i.description,'public',i.created_at,i.slug,'forming',0,count(ui.user_id),null::text,array_agg(coalesce(p.display_name,'') order by lower(coalesce(p.display_name,'')),ui.user_id)
  from public.interests i join public.user_interests ui on ui.interest_id=i.id and ui.reaction='like'
  left join public.profiles p on p.id=ui.user_id
  where not exists(select 1 from public.groups g where g.interest_id=i.id)
  group by i.id
 ), filtered as (
  select * from catalog where (term='' or position(lower(term) in lower(name))>0)
   and (p_state='all' or (p_state='current' and state in('active','forming')) or state=p_state)
 ), page as (select * from filtered order by created_at desc,id limit 50 offset p_offset)
 select jsonb_build_object('total',(select count(*) from filtered),'items',coalesce((select jsonb_agg(row_to_json(page)) from page),'[]'::jsonb)) into result;
 return result;
end;
$$;

revoke all on function private.admin_groups_catalog(text,integer,text) from public,anon;
grant execute on function private.admin_groups_catalog(text,integer,text) to authenticated;
