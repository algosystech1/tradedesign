create table public.contact_enquiries (
 id uuid primary key default gen_random_uuid(),
 name text not null check (char_length(name) between 1 and 100),
 email text not null check (char_length(email) between 3 and 254),
 message text not null check (char_length(message) between 1 and 3000),
 created_at timestamptz not null default now()
);
alter table public.contact_enquiries enable row level security;
revoke all on public.contact_enquiries from public, anon, authenticated;
grant select on public.contact_enquiries to authenticated;
create policy "Coach can read enquiries" on public.contact_enquiries for select to authenticated using (public.is_admin());
create table public.enquiry_throttle (bucket text primary key, seen timestamptz not null, requests int not null);
alter table public.enquiry_throttle enable row level security;
revoke all on public.enquiry_throttle from public, anon, authenticated;
create or replace function public.submit_enquiry(sender_key text,n text,e text,m text)
returns void language plpgsql security definer set search_path=public,pg_temp as $$
declare hits int;
begin
 insert into public.enquiry_throttle values(sender_key,now(),1)
 on conflict(bucket) do update set requests=case when enquiry_throttle.seen<now()-interval '1 hour' then 1 else enquiry_throttle.requests+1 end,
 seen=case when enquiry_throttle.seen<now()-interval '1 hour' then now() else enquiry_throttle.seen end returning requests into hits;
 if hits>5 then raise exception 'Too many enquiries'; end if;
 insert into public.contact_enquiries(name,email,message) values(n,e,m);
 delete from public.enquiry_throttle where seen<now()-interval '2 days';
end $$;
revoke all on function public.submit_enquiry(text,text,text,text) from public,anon,authenticated;
grant execute on function public.submit_enquiry(text,text,text,text) to service_role;
