-- Preview migration. Requires Supabase auth. No import from existing backups.
begin;
create table public.mr_businesses (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null default auth.uid() references auth.users(id),
 name text not null check (length(trim(name)) between 1 and 100),
 industry text not null check (industry in ('cafe','bakery','grocery')),
 created_at timestamptz not null default now()
);
create index mr_by_owner on public.mr_businesses(owner_id);
alter table public.mr_businesses enable row level security;
create policy owner_access on public.mr_businesses for all to authenticated
 using (owner_id=auth.uid()) with check (owner_id=auth.uid());
revoke all on public.mr_businesses from public,anon,authenticated;
grant select,insert,update on public.mr_businesses to authenticated;

create table public.mr_venues (
 business_id uuid references public.mr_businesses not null,
 id uuid default gen_random_uuid(), name text not null check(length(trim(name)) between 1 and 60),
 primary key(business_id,id)
);
create unique index mr_place on public.mr_venues(business_id,lower(trim(name)));
create table public.mr_suppliers (
 business_id uuid references public.mr_businesses not null,
 id uuid default gen_random_uuid(), name text not null check(length(trim(name)) between 1 and 60),
 primary key(business_id,id)
);
create unique index mr_supplier on public.mr_suppliers(business_id,lower(trim(name)));
create table public.mr_products (
 business_id uuid, supplier_id uuid, id uuid default gen_random_uuid(),
 name text not null check(trim(name)<>''), sku text,
 primary key(business_id,supplier_id,id),
 foreign key(business_id,supplier_id) references public.mr_suppliers
);
create table public.mr_bills (
 business_id uuid, supplier_id uuid, id uuid default gen_random_uuid(),
 venue_id uuid not null, reference text not null check(trim(reference)<>''),
 issued date not null, tax text not null check(tax in ('inc','ex','free')),
 total_aud_cents bigint not null check(total_aud_cents>=0),
 primary key(business_id,supplier_id,id),
 foreign key(business_id,venue_id) references public.mr_venues,
 foreign key(business_id,supplier_id) references public.mr_suppliers
);
create unique index mr_bill_ref on public.mr_bills(business_id,venue_id,supplier_id,lower(trim(reference)));
create table public.mr_bill_lines (
 business_id uuid, supplier_id uuid, bill_id uuid, line_no integer check(line_no>0),
 product_id uuid not null, unit text not null check(unit in ('g','mL','each')),
 units_per_pack numeric(16,5) not null check(units_per_pack>0 and units_per_pack<'NaN'),
 packs integer not null check(packs>0),
 pack_aud_cents bigint not null check(pack_aud_cents>0),
 primary key(business_id,supplier_id,bill_id,line_no),
 foreign key(business_id,supplier_id,bill_id) references public.mr_bills,
 foreign key(business_id,supplier_id,product_id) references public.mr_products
);
create table public.mr_credit_cases (
 business_id uuid, supplier_id uuid, bill_id uuid, line_no integer,
 state text not null check(state in ('review','requested','closed')),
 primary key(business_id,supplier_id,bill_id,line_no),
 foreign key(business_id,supplier_id,bill_id,line_no) references public.mr_bill_lines
);
do $$
declare t text;
begin
 foreach t in array array['mr_venues','mr_suppliers','mr_products','mr_bills','mr_bill_lines','mr_credit_cases'] loop
   execute format('alter table public.%I enable row level security',t);
   execute format('revoke all on public.%I from public,anon,authenticated',t);
   execute format('grant select,insert,update on public.%I to authenticated',t);
   execute format('create policy owner_access on public.%I for all to authenticated
     using (business_id in (select id from public.mr_businesses where owner_id=auth.uid()))
     with check (business_id in (select id from public.mr_businesses where owner_id=auth.uid()))',t);
 end loop;
end $$;
commit;
