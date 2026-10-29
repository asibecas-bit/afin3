-- Dormant groups retain their identity, content and private invitation rules.
-- Membership writes already belong exclusively to trusted database code.
alter table public.groups add column is_active boolean not null default false;

create function private.lock_group_lifecycle() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 perform 1 from public.groups where id=case when TG_OP='DELETE' then old.group_id else new.group_id end for no key update;
 if TG_OP='DELETE' then return old; end if;
 return new;
end;
$$;
revoke all on function private.lock_group_lifecycle() from public,anon,authenticated;
create trigger aa_lock_group_lifecycle before insert or delete on public.group_members
for each row execute function private.lock_group_lifecycle();

create function private.sync_group_activity() returns trigger
language plpgsql security definer set search_path='' as $$
declare target uuid:=case when TG_OP='DELETE' then old.group_id else new.group_id end; occupied boolean;
begin
 select exists(select 1 from public.group_members where group_id=target) into occupied;
 update public.groups set is_active=occupied where id=target and is_active is distinct from occupied;
 if TG_OP='DELETE' then return old; end if;
 return new;
end;
$$;
revoke all on function private.sync_group_activity() from public,anon,authenticated;
create trigger sync_group_activity after insert or delete on public.group_members
for each row execute function private.sync_group_activity();

create or replace function private.sync_landing_group() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if new.visibility='private' or not new.is_active then
  delete from public.landing_groups where id=new.id; return new;
 end if;
 insert into public.landing_groups(id,name,emoji,slug,created_at)
 select new.id,new.name,i.emoji,i.slug,new.created_at from public.interests i where i.id=new.interest_id
 on conflict(id) do update set name=excluded.name,emoji=excluded.emoji,slug=excluded.slug,created_at=excluded.created_at;
 return new;
end;
$$;
-- Reconcile existing groups and the landing projection without deleting content.
update public.groups g set is_active=exists(select 1 from public.group_members m where m.group_id=g.id);
