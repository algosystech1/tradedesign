begin;
create table public.profiles (
 id uuid primary key references auth.users on delete cascade,
 name text not null default '' check (length(name)<=120),
 mobile text default '' check (length(mobile)<=30),
 experience text default 'Beginner',
 horizon text default 'Weekly',
 objective text default '' check(length(objective)<=2000),
 notifications boolean not null default true
);
create table public.admin_users (
 user_id uuid primary key references auth.users on delete cascade
);
alter table public.admin_users enable row level security;
revoke all on public.admin_users from anon,authenticated;
create function public.is_admin() returns boolean language sql stable security definer
set search_path = '' as $$ select exists(select 1 from public.admin_users where user_id=(select auth.uid())) $$;
revoke all on function public.is_admin() from public,anon;
grant execute on function public.is_admin() to authenticated,service_role;
create function public.create_profile() returns trigger language plpgsql security definer set search_path='' as $$
begin
 insert into public.profiles(id,name) values(new.id,left(coalesce(new.raw_user_meta_data->>'name',''),120));
 return new;
end $$;
revoke all on function public.create_profile() from public,anon,authenticated;
create trigger new_account_profile after insert on auth.users for each row execute function public.create_profile();
insert into public.profiles(id,name) select id,left(coalesce(raw_user_meta_data->>'name',''),120) from auth.users on conflict do nothing;
alter table public.profiles enable row level security;
revoke all on public.profiles from anon,authenticated;
grant select,update(name,mobile,experience,horizon,objective,notifications) on public.profiles to authenticated;
create policy own_profile on public.profiles for select to authenticated using(id=(select auth.uid()));
create policy edit_own_profile on public.profiles for update to authenticated using(id=(select auth.uid())) with check(id=(select auth.uid()));

create table public.learning_records (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null default auth.uid() references auth.users on delete cascade,
 kind text not null check(kind in ('strategy','backtest','journal','assessment','article','learning','goal')),
 payload jsonb not null check(jsonb_typeof(payload)='object' and octet_length(payload::text)<=500000),
 shared boolean not null default false check(not shared or kind in ('strategy','journal')),
 created_at timestamptz not null default now()
);
create index records_owner_kind on public.learning_records(owner_id,kind,created_at desc);
alter table public.learning_records enable row level security;
revoke all on public.learning_records from anon,authenticated;
grant select,insert(kind,payload),update(payload,shared),delete on public.learning_records to authenticated;
create policy own_records on public.learning_records for select to authenticated using(owner_id=(select auth.uid()) or (shared and public.is_admin()));
create policy new_record on public.learning_records for insert to authenticated with check(owner_id=(select auth.uid()));
create policy edit_record on public.learning_records for update to authenticated using(owner_id=(select auth.uid())) with check(owner_id=(select auth.uid()));
create policy delete_record on public.learning_records for delete to authenticated using(owner_id=(select auth.uid()));
commit;
