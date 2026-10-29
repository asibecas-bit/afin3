-- Public landing-page projection: catalog labels only; no members or creators.
create table public.landing_groups (
 id uuid primary key references public.groups(id) on delete cascade,
 name text not null,
 emoji text not null,
 slug text not null,
 created_at timestamptz not null
);
alter table public.landing_groups enable row level security;
revoke all on public.landing_groups from anon, authenticated;
grant select on public.landing_groups to anon, authenticated;
create policy landing_groups_public_read on public.landing_groups for select to anon, authenticated using (true);
create index landing_groups_recent on public.landing_groups (created_at desc, id desc);
create function private.sync_landing_group() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
 insert into public.landing_groups(id,name,emoji,slug,created_at)
 select new.id,new.name,i.emoji,i.slug,new.created_at from public.interests i where i.id=new.interest_id
 on conflict (id) do update set name=excluded.name,emoji=excluded.emoji,slug=excluded.slug,created_at=excluded.created_at;
 return new;
end;
$$;
revoke all on function private.sync_landing_group() from public,anon,authenticated;
create trigger sync_landing_group after insert or update on public.groups for each row execute function private.sync_landing_group();
create function private.sync_landing_interest() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
 update public.landing_groups l set emoji=new.emoji,slug=new.slug from public.groups g where l.id=g.id and g.interest_id=new.id;
 return new;
end;
$$;
revoke all on function private.sync_landing_interest() from public,anon,authenticated;
create trigger sync_landing_interest after update of emoji,slug on public.interests for each row execute function private.sync_landing_interest();
insert into public.landing_groups(id,name,emoji,slug,created_at)
select g.id,g.name,i.emoji,i.slug,g.created_at from public.groups g join public.interests i on i.id=g.interest_id;
