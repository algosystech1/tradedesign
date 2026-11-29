create extension if not exists btree_gist;
create table public.coach_slots (
 id uuid primary key default gen_random_uuid(), starts_at timestamptz not null,
 minutes integer not null check(minutes in (30,60)), price_paise integer not null check(price_paise >= 0),
 buffer_minutes integer not null default 0 check(buffer_minutes between 0 and 120),
 active boolean not null default true, unique(starts_at,minutes),
 check ((minutes=30 and price_paise=0) or (minutes=60 and price_paise>0))
);
create table public.coach_bookings (
 id uuid primary key default gen_random_uuid(), slot_id uuid not null references public.coach_slots,
 user_id uuid references auth.users on delete set null, starts_at timestamptz not null, ends_at timestamptz not null,
 blocked_until timestamptz not null, status text not null check(status in ('reserved','confirmed','expired','cancelled')),
 amount integer not null, full_name text not null, email text not null, mobile text not null, topic text not null,
 experience text not null, requirements text not null, consent_time timestamptz not null default now(),
 reserved_until timestamptz, order_id text unique, payment_id text unique, refund_status text default 'none',
 created_at timestamptz not null default now(),
 exclude using gist (tstzrange(starts_at,blocked_until,'[)') with &&) where (status in ('reserved','confirmed'))
);
create index coach_booking_owner on public.coach_bookings(user_id,starts_at);
alter table public.coach_slots enable row level security;
alter table public.coach_bookings enable row level security;
revoke all on public.coach_slots,public.coach_bookings from anon,authenticated;
grant select on public.coach_bookings to authenticated;
create policy own_bookings on public.coach_bookings for select to authenticated using (user_id=auth.uid());

create function public.coach_available() returns setof public.coach_slots language sql stable set search_path=public as $$
 select s.* from coach_slots s where s.active and s.starts_at>now() and not exists (
 select 1 from coach_bookings b where (b.status='confirmed' or b.status='reserved' and b.reserved_until>now())
 and tstzrange(b.starts_at,b.blocked_until,'[)') && tstzrange(s.starts_at,s.starts_at+make_interval(mins=>s.minutes+s.buffer_minutes),'[)'))
 order by s.starts_at limit 500
$$;
create function public.coach_reserve(p_slot uuid,p_user uuid,p_info jsonb) returns public.coach_bookings language plpgsql set search_path=public as $$
declare s coach_slots; b coach_bookings;
begin
 select * into strict s from coach_slots where id=p_slot and active and starts_at>now() for update;
 update coach_bookings set status='expired' where status='reserved' and reserved_until<=now();
 insert into coach_bookings(slot_id,user_id,starts_at,ends_at,blocked_until,status,amount,full_name,email,mobile,topic,experience,requirements,reserved_until)
 values(s.id,p_user,s.starts_at,s.starts_at+make_interval(mins=>s.minutes),s.starts_at+make_interval(mins=>s.minutes+s.buffer_minutes),
 case when s.price_paise=0 then 'confirmed' else 'reserved' end,s.price_paise,p_info->>'name',lower(p_info->>'email'),p_info->>'mobile',p_info->>'topic',p_info->>'experience',p_info->>'requirements',now()+interval '10 minutes') returning * into b;
 return b;
end $$;
create function public.coach_move(p_booking uuid,p_slot uuid) returns public.coach_bookings language plpgsql set search_path=public as $$
declare s coach_slots; b coach_bookings;
begin
 select * into strict s from coach_slots where id=p_slot and active and starts_at>now() for update;
 select * into strict b from coach_bookings where id=p_booking and status='confirmed' and starts_at>now() for update;
 if s.price_paise<>b.amount or s.minutes*interval '1 minute'<>b.ends_at-b.starts_at then raise exception 'Select an equivalent session'; end if;
 update coach_bookings set status='expired' where status='reserved' and reserved_until<=now();
 update coach_bookings set slot_id=s.id,starts_at=s.starts_at,ends_at=s.starts_at+make_interval(mins=>s.minutes),blocked_until=s.starts_at+make_interval(mins=>s.minutes+s.buffer_minutes) where id=b.id returning * into b;
 return b;
end $$;
revoke all on function public.coach_available(),public.coach_reserve(uuid,uuid,jsonb),public.coach_move(uuid,uuid) from public,anon,authenticated;
grant execute on function public.coach_available(),public.coach_reserve(uuid,uuid,jsonb),public.coach_move(uuid,uuid) to service_role;

create table public.coach_rate_windows (key text primary key, since timestamptz not null, hits int not null);
alter table public.coach_rate_windows enable row level security;
revoke all on public.coach_rate_windows from anon,authenticated;
create function public.coach_rate(p_key text) returns boolean language plpgsql set search_path=public as $$
declare n int;
begin
 insert into coach_rate_windows values(p_key,now(),1) on conflict(key) do update set
 hits=case when coach_rate_windows.since<now()-interval '1 hour' then 1 else coach_rate_windows.hits+1 end,
 since=case when coach_rate_windows.since<now()-interval '1 hour' then now() else coach_rate_windows.since end returning hits into n;
 return n<=12;
end $$;
revoke all on function public.coach_rate(text) from public,anon,authenticated;
grant execute on function public.coach_rate(text) to service_role;

create table public.coach_admin_audit(
 id bigint generated always as identity primary key, actor uuid references auth.users on delete set null,
 operation text not null, record_ref uuid, attempted_at timestamptz not null default now()
);
alter table public.coach_admin_audit enable row level security;
revoke all on public.coach_admin_audit from anon,authenticated;

grant select,insert,update,delete on public.coach_bookings,public.coach_slots,public.coach_rate_windows to service_role;
grant select,insert on public.coach_admin_audit to service_role;
grant usage on sequence public.coach_admin_audit_id_seq to service_role;
