begin;
do $$
declare topic uuid := gen_random_uuid(); grp uuid := gen_random_uuid();
begin
 insert into public.interests(id,slug,name,emoji,category,description) values(topic,'grupo-test-'||topic,'Landing test','📷','Otros','Disposable transaction test');
 insert into public.groups(id,interest_id,name,description) values(grp,topic,'Landing test','Disposable transaction test');
 if not exists(select 1 from public.landing_groups where id=grp and name='Landing test') then raise exception 'Missing new group'; end if;
 update public.groups set name='Updated landing test' where id=grp;
 if not exists(select 1 from public.landing_groups where id=grp and name='Updated landing test') then raise exception 'Stale group label'; end if;
 update public.interests set emoji='🌲' where id=topic;
 if not exists(select 1 from public.landing_groups where id=grp and emoji='🌲') then raise exception 'Stale emoji'; end if;
 delete from public.groups where id=grp;
 if exists(select 1 from public.landing_groups where id=grp) then raise exception 'Deleted group remains public'; end if;
 if has_table_privilege('anon','public.landing_groups','INSERT') or has_table_privilege('authenticated','public.landing_groups','UPDATE') or has_function_privilege('anon','private.sync_landing_group()','EXECUTE') then raise exception 'Unexpected write/trigger grant'; end if;
end $$;
set local role anon;
select id,name,emoji,slug,created_at from public.landing_groups order by created_at desc,id desc limit 8;
rollback;
