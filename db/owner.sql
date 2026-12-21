begin;
create table public.mr_owner(
 owner_id uuid primary key references auth.users(id) on delete cascade,
 customer text unique not null
);
create table public.mr_backup(
 owner_id uuid not null references auth.users(id) on delete cascade,
 venue text not null check(length(venue) between 1 and 60),
 payload jsonb not null check(jsonb_typeof(payload)='array'),
 updated timestamptz not null default now(),
 primary key(owner_id,venue)
);
create table public.mr_events(
 event_id text primary key, kind text not null, received timestamptz default now()
);
alter table public.mr_owner enable row level security;
alter table public.mr_backup enable row level security;
alter table public.mr_events enable row level security;
revoke all on public.mr_owner,public.mr_backup,public.mr_events from public,anon,authenticated;
grant select on public.mr_backup to authenticated;
create policy own_backup on public.mr_backup for select to authenticated using (owner_id=(select auth.uid()));
grant select,insert on public.mr_owner,public.mr_events to service_role;
grant select,insert,update,delete on public.mr_backup to service_role;
commit;
