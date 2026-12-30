create schema mr_team;
revoke all on schema mr_team from public,anon;
grant usage on schema mr_team to authenticated;
create table mr_team.rooms(id uuid primary key default gen_random_uuid(), title text not null);
create table mr_team.members(room uuid references mr_team.rooms on delete cascade, person uuid references auth.users on delete cascade, role text not null check(role in ('Owner','Manager','Shift lead','Staff','Adviser')),primary key(room,person));
create index member_person on mr_team.members(person);
create table mr_team.invites(code text primary key, room uuid references mr_team.rooms on delete cascade, email text not null, role text not null, expires timestamptz default now()+interval '48 hours');
create index invitation_room on mr_team.invites(room);
create table mr_team.reviews(id uuid primary key default gen_random_uuid(),room uuid references mr_team.rooms on delete cascade,title text not null,author uuid not null,assigned uuid,stage text default 'Open',version int default 1,created timestamptz default now());
create index review_room on mr_team.reviews(room,created);
create table mr_team.events(seq bigint generated always as identity primary key,room uuid references mr_team.rooms on delete cascade,actor uuid not null, review uuid,action text, note text,at timestamptz default now());
create index event_room on mr_team.events(room,seq);
create table public.mr_team_signal(room uuid primary key references mr_team.rooms on delete cascade,revision bigint not null default 1);
alter table public.mr_team_signal enable row level security;
revoke all on public.mr_team_signal from public,anon,authenticated;
grant select on public.mr_team_signal to authenticated;
create function mr_team.allowed(r uuid) returns boolean stable language sql security definer set search_path='' as $$
select exists(select from mr_team.members where room=r and person=auth.uid())
$$;
revoke all on function mr_team.allowed(uuid) from public,anon;
grant execute on function mr_team.allowed(uuid) to authenticated;
create policy signal_member on public.mr_team_signal for select to authenticated using (mr_team.allowed(room));
alter publication supabase_realtime add table public.mr_team_signal;

create function mr_team.run(op text, args jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare
 me uuid:=auth.uid(); mail text; r uuid:=(args->>'room')::uuid;
 target uuid:=(args->>'person')::uuid; rid uuid:=case when op in ('assign','comment','Approved','Rejected','In progress') then (args->>'review')::uuid end;
 txt text:=btrim(coalesce(args->>'text','')); kind text:=args->>'role';
 myrole text; ticket text; t mr_team.reviews; result jsonb:='{}'; info text:='';
begin
 select lower(email) into mail from auth.users where id=me and email_confirmed_at is not null and deleted_at is null and (banned_until is null or banned_until<now());
 if mail is null then raise exception 'Sign in with a verified email'; end if;
 if length(txt)>500 then raise exception 'Use up to 500 characters'; end if;
 if op='list' then
 return jsonb_build_object('me',me,'rooms',coalesce((select jsonb_agg(jsonb_build_object('id',b.id,'title',b.title,'role',m.role) order by b.title) from mr_team.members m join mr_team.rooms b on b.id=m.room where m.person=me),'[]'));
 end if;
 if op='create' then
 if length(txt) not between 1 and 80 or (select count(*) from mr_team.members where person=me and role='Owner')>=10 then raise exception 'Check venue name or venue limit'; end if;
 insert into mr_team.rooms(title) values(txt) returning id into r;
 insert into mr_team.members values(r,me,'Owner');
 insert into public.mr_team_signal(room) values(r);
 elsif op='join' then
 select room into r from mr_team.invites where code=encode(sha256(convert_to(txt,'UTF8')),'hex') and email=mail and expires>now();
 if r is null then raise exception 'Invalid or expired invitation'; end if;
 perform 1 from mr_team.rooms where id=r for update;
 delete from mr_team.invites where code=encode(sha256(convert_to(txt,'UTF8')),'hex') and email=mail and expires>now() returning role into kind;
 if not found then raise exception 'Invitation unavailable'; end if;
 insert into mr_team.members values(r,me,kind);
 info:=kind;
 else
 if op<>'read' then perform 1 from mr_team.rooms where id=r for update; end if;
 select role into myrole from mr_team.members where room=r and person=me;
 if myrole is null then raise exception 'Venue unavailable'; end if;
 if op='read' then
 return jsonb_build_object('revision',(select revision from public.mr_team_signal where room=r),
 'members',(select jsonb_agg(jsonb_build_object('person',m.person,'role',m.role,'name',split_part(u.email,'@',1)) order by m.person) from mr_team.members m join auth.users u on u.id=m.person where m.room=r),
 'reviews',coalesce((select jsonb_agg(q order by q.created desc) from mr_team.reviews q where room=r),'[]'),
 'events',coalesce((select jsonb_agg(e order by e.seq desc) from (select * from mr_team.events where room=r order by seq desc limit 100) e),'[]'));
 elsif op in ('invite','revoke','cancel') then
 if myrole<>'Owner' then raise exception 'Owner access required'; end if;
 if op='revoke' then
 delete from mr_team.members where room=r and person=target and role<>'Owner';
 if not found then raise exception 'Select a different member'; end if;
 delete from mr_team.invites where room=r and email=(select lower(email) from auth.users where id=target);
 update mr_team.reviews set assigned=null,version=version+1 where room=r and assigned=target;
 info:=target::text;
 else
 delete from mr_team.invites where room=r and email=lower(txt);
 if op='invite' then
 if kind is null or kind not in ('Manager','Shift lead','Staff','Adviser') or txt !~ '^[^@ ]+@[^@ ]+$' or lower(txt)=mail or exists(select from mr_team.members m join auth.users u on u.id=m.person where m.room=r and lower(u.email)=lower(txt)) then raise exception 'Check email and role'; end if;
 ticket:=gen_random_uuid()::text;
 insert into mr_team.invites(code,room,email,role) values(encode(sha256(convert_to(ticket,'UTF8')),'hex'),r,lower(txt),kind);
 result:=jsonb_build_object('code',ticket);
 info:=kind;
 end if;
 end if;
 elsif op='add' then
 if myrole='Adviser' or length(txt) not between 1 and 160 then raise exception 'Check access and review title'; end if;
 insert into mr_team.reviews(room,title,author) values(r,txt,me) returning id into rid;
 info:=txt;
 else
 select * into t from mr_team.reviews where room=r and id=rid for update;
 if not found then raise exception 'Review unavailable'; end if;
 if op='comment' and txt<>'' then info:=txt;
 else
 if t.version is distinct from (args->>'version')::int then raise exception 'Review changed. Refresh before retrying'; end if;
 if t.stage in ('Approved','Rejected') then raise exception 'Decision already recorded'; end if;
 if op='assign' and myrole in ('Owner','Manager','Shift lead') and exists(select from mr_team.members where room=r and person=target and role<>'Adviser') then
 update mr_team.reviews set assigned=target,version=version+1 where id=rid;info:=target::text;
 elsif op in ('Approved','Rejected') and myrole in ('Owner','Manager') and me<>t.author then
 update mr_team.reviews set stage=op,version=version+1 where id=rid;
 elsif op='In progress' and t.stage='Open' and me=t.assigned then
 update mr_team.reviews set stage=op,version=version+1 where id=rid;
 else raise exception 'Action not permitted'; end if;
 end if;
 end if;
 end if;
 insert into mr_team.events(room,actor,review,action,note) values(r,me,rid,op,info);
 update public.mr_team_signal set revision=revision+1 where room=r;
 return result||jsonb_build_object('room',r);
end $$;
revoke all on all tables in schema mr_team from public,anon,authenticated;
revoke all on function mr_team.run(text,jsonb) from public,anon;
grant execute on function mr_team.run(text,jsonb) to authenticated;
create function public.mr_team_action(op text,args jsonb) returns jsonb language sql security invoker set search_path='' as $$select mr_team.run(op,args)$$;
revoke all on function public.mr_team_action(text,jsonb) from public,anon;
grant execute on function public.mr_team_action(text,jsonb) to authenticated;
