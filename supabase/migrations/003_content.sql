begin;

create table public.coach_content (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('article','resource','contact')),
  slug text not null check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug) <= 80),
  title text not null check (length(trim(title)) between 1 and 150),
  category text not null default '' check (length(category) <= 90),
  summary text not null default '' check (length(summary) <= 400),
  body text not null default '' check (length(body) <= 50000),
  published boolean not null default false,
  revision integer not null default 1,
  modified_at timestamptz not null default now(),
  published_at timestamptz,
  unique(kind,slug),
  check (kind <> 'contact' or slug in ('contact-email','whatsapp-number','business-hours')),
  check (kind <> 'contact' or length(body) between 1 and 250),
  check (kind <> 'contact' or slug <> 'contact-email' or body ~ '^[^[:space:]@<>]+@[^[:space:]@<>]+[.][^[:space:]@<>]+$'),
  check (kind <> 'contact' or slug <> 'whatsapp-number' or body ~ '^[1-9][0-9]{6,14}$'),
  check (not published or length(trim(body)) > 0)
);
create index coach_content_browse on public.coach_content(kind, published_at desc) where published;
alter table public.coach_content enable row level security;
revoke all on public.coach_content from anon,authenticated;
grant select on public.coach_content to anon,authenticated;
grant insert(kind,slug,title,category,summary,body,published),
      update(title,category,summary,body,published), delete on public.coach_content to authenticated;
create policy published_coach_content on public.coach_content for select to anon,authenticated using(published);
create policy admin_coach_content on public.coach_content for all to authenticated
  using((select public.is_admin())) with check((select public.is_admin()));

create table public.coach_content_history (
  id uuid primary key default gen_random_uuid(),
  content_id uuid not null,
  revision integer not null,
  operation text not null check (operation in ('INSERT','UPDATE','DELETE')),
  snapshot jsonb not null,
  actor uuid references auth.users on delete set null,
  recorded_at timestamptz not null default now()
);
create index coach_content_history_lookup on public.coach_content_history(content_id,recorded_at desc);
alter table public.coach_content_history enable row level security;
revoke all on public.coach_content_history from anon,authenticated;
grant select on public.coach_content_history to authenticated;
create policy admin_coach_history on public.coach_content_history for select to authenticated using((select public.is_admin()));
create function public.stamp_coach_content() returns trigger language plpgsql set search_path='' as $$
begin
  new.modified_at=now();
  if tg_op='UPDATE' then
    new.revision=old.revision+1;
    if new.published and not old.published then new.published_at=now(); end if;
  elsif new.published then new.published_at=now();
  end if;
  return new;
end $$;
create trigger stamp_coach_content before insert or update on public.coach_content for each row execute function public.stamp_coach_content();
create function public.audit_coach_content() returns trigger language plpgsql security definer set search_path='' as $$
declare item public.coach_content;
begin
  if tg_op='DELETE' then item=old; else item=new; end if;
  insert into public.coach_content_history(content_id,revision,operation,snapshot,actor)
  values(item.id,item.revision,tg_op,to_jsonb(item),auth.uid());
  return null;
end $$;
revoke all on function public.stamp_coach_content() from public,anon,authenticated;
revoke all on function public.audit_coach_content() from public,anon,authenticated;
create trigger audit_coach_content after insert or update or delete on public.coach_content for each row execute function public.audit_coach_content();
commit;
