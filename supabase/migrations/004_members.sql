begin;
alter table public.profiles add column suspended boolean not null default false;
create function public.member_active() returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.profiles where id=auth.uid() and not suspended)
$$;
revoke all on function public.member_active() from public,anon;
grant execute on function public.member_active() to authenticated,service_role;
create or replace function public.is_admin() returns boolean language sql stable security definer set search_path='' as $$
 select public.member_active() and exists(select 1 from public.admin_users where user_id=auth.uid())
$$;
create policy active_record_access on public.learning_records as restrictive for all to authenticated using(public.member_active()) with check(public.member_active());
create policy active_edit_profile on public.profiles as restrictive for update to authenticated using(public.member_active()) with check(public.member_active());
create policy active_booking_access on public.coach_bookings as restrictive for select to authenticated using(public.member_active());
create table public.member_messages (
 id uuid primary key default gen_random_uuid(),
 member uuid not null references auth.users on delete cascade,
 author uuid references auth.users on delete set null,
 kind text not null check(kind in ('assignment','note')),
 title text not null check(length(trim(title)) between 1 and 160),
 body text not null check(length(trim(body)) between 1 and 8000),
 resource_url text not null default '' check(resource_url='' or resource_url ~ '^https://[^[:space:]]+$'),
 created_at timestamptz not null default now(),
 read_at timestamptz,
 completed_at timestamptz
);
create index member_feed on public.member_messages(member,created_at desc);
alter table public.member_messages enable row level security;
revoke all on public.member_messages from anon,authenticated;
grant select on public.member_messages to authenticated;
create policy read_messages on public.member_messages for select to authenticated using(public.member_active() and (member=auth.uid() or public.is_admin()));
create function public.list_members(search_text text default '',skip_count int default 0) returns table (
 id uuid,name text,email text,suspended boolean,created_at timestamptz
) language plpgsql stable security definer set search_path='' as $$
begin
 if not public.is_admin() then raise exception 'Administrator access required' using errcode='42501'; end if;
 return query select p.id,p.name,u.email::text,p.suspended,u.created_at from public.profiles p join auth.users u on p.id=u.id
 where position(lower(left(search_text,150)) in lower(p.name||' '||coalesce(u.email,'')))>0
 order by u.created_at desc,p.id limit 51 offset greatest(coalesce(skip_count,0),0);
end $$;
create function public.member_admin_change(target uuid,operation text,message_title text default '',message_body text default '',link text default '') returns void
language plpgsql security definer set search_path='' as $$
begin
 if not public.is_admin() then raise exception 'Administrator access required' using errcode='42501'; end if;
 perform 1 from public.profiles where id=target for update;
 if not found then raise exception 'Member unavailable';end if;
 if operation in ('suspend','activate') then
  if exists(select 1 from public.admin_users where user_id=target) then raise exception 'Staff access must be managed separately';end if;
  update public.profiles set suspended=(operation='suspend') where id=target;
 elsif operation in ('assignment','note') then
  insert into public.member_messages(member,author,kind,title,body,resource_url) values(target,auth.uid(),operation,trim(message_title),trim(message_body),trim(link));
 else raise exception 'Invalid member action';end if;
 insert into public.coach_admin_audit(actor,operation,record_ref) values(auth.uid(),'member.'||operation,target);
end $$;
create function public.acknowledge_member_message(message_id uuid,complete boolean default false) returns void language plpgsql security definer set search_path='' as $$
begin
 if not public.member_active() then raise exception 'Active membership required' using errcode='42501';end if;
 update public.member_messages set read_at=coalesce(read_at,now()),completed_at=case when complete and kind='assignment' then coalesce(completed_at,now()) else completed_at end
 where id=message_id and member=auth.uid();
 if not found then raise exception 'Message unavailable';end if;
end $$;
revoke all on function public.list_members(text,int),public.member_admin_change(uuid,text,text,text,text),public.acknowledge_member_message(uuid,boolean) from public,anon;
grant execute on function public.list_members(text,int),public.member_admin_change(uuid,text,text,text,text),public.acknowledge_member_message(uuid,boolean) to authenticated;
commit;
