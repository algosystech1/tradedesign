begin;
alter table public.coach_bookings add column meeting_url text check(length(meeting_url)<=1500 and meeting_url ~ '^https://');
create table public.coach_messages(
 id uuid primary key default gen_random_uuid(),
 booking_id uuid not null references public.coach_bookings on delete cascade,
 event text not null check(event in ('confirmed','cancelled','rescheduled','reminder','meeting','payment','refund')),
 starts_at timestamptz not null, created_at timestamptz not null default now(),
 sent_at timestamptz, retry_at timestamptz not null default now(), attempts integer not null default 0
);
create index coach_mail_due on public.coach_messages(retry_at) where sent_at is null;
create unique index coach_reminder_once on public.coach_messages(booking_id,starts_at) where event='reminder';
alter table public.coach_messages enable row level security;
revoke all on public.coach_messages from anon,authenticated;
grant select,insert,update on public.coach_messages to service_role;

create function public.coach_record_event() returns trigger language plpgsql set search_path=public as $$
declare kind text;
begin
 if new.status='confirmed' and (tg_op='INSERT' or old.status is distinct from new.status) then kind:='confirmed';
 elsif tg_op='UPDATE' and new.status='cancelled' and old.status<>new.status then kind:='cancelled';
 elsif tg_op='UPDATE' and old.starts_at<>new.starts_at then kind:='rescheduled';
 elsif tg_op='UPDATE' and new.status='confirmed' and old.meeting_url is distinct from new.meeting_url then kind:='meeting';
 elsif tg_op='UPDATE' and old.refund_status is distinct from new.refund_status then kind:='refund';
 end if;
 if kind is not null then insert into coach_messages(booking_id,event,starts_at) values(new.id,kind,new.starts_at); end if;
 if tg_op='UPDATE' and new.payment_id is not null and old.payment_id is distinct from new.payment_id then
 insert into coach_messages(booking_id,event,starts_at) values(new.id,'payment',new.starts_at);end if;
 return new;
end $$;
revoke all on function public.coach_record_event() from public,anon,authenticated;
create trigger coach_event after insert or update on public.coach_bookings for each row execute function public.coach_record_event();

create function public.coach_generate_reminders() returns void language sql set search_path=public as $$
 insert into coach_messages(booking_id,event,starts_at)
 select b.id,'reminder',b.starts_at from coach_bookings b left join profiles p on p.id=b.user_id where
 b.status='confirmed' and b.starts_at>now() and b.starts_at<=now()+interval '24 hours'
 and coalesce(p.notifications,true)
 on conflict(booking_id,starts_at) where event='reminder' do nothing
$$;
create function public.coach_mail_batch(p_booking uuid default null) returns setof public.coach_messages language sql set search_path=public as $$
 with due as (
 select m.id from coach_messages m where m.sent_at is null and m.retry_at<=now() and (p_booking is null or m.booking_id=p_booking)
 order by m.created_at limit 25 for update skip locked
 ) update coach_messages m set retry_at=now()+interval '10 minutes',attempts=m.attempts+1
 from due where m.id=due.id returning m.*
$$;
revoke all on function public.coach_generate_reminders(),public.coach_mail_batch(uuid) from public,anon,authenticated;
grant execute on function public.coach_generate_reminders(),public.coach_mail_batch(uuid) to service_role;
commit;
