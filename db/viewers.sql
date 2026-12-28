-- Apply after owner.sql in isolated preview only.
begin;
create table public.mr_viewers(
 owner_id uuid not null,
 venue text not null,
 viewer_id uuid not null references auth.users(id) on delete cascade,
 granted_at timestamptz not null default now(),
 primary key(owner_id,venue,viewer_id),
 foreign key(owner_id,venue) references public.mr_backup(owner_id,venue) on delete cascade,
 check(owner_id<>viewer_id)
);
create index mr_viewer_lookup on public.mr_viewers(viewer_id);
alter table public.mr_viewers enable row level security;
revoke all on public.mr_viewers from public,anon,authenticated;
grant select,insert,delete on public.mr_viewers to service_role;
commit;
