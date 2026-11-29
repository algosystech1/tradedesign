-- Run after migrations in a disposable Supabase database. The transaction rolls back.
begin;
insert into auth.users(id,email) values ('00000000-0000-4000-8000-00000000000a','a@test.invalid'),('00000000-0000-4000-8000-00000000000b','b@test.invalid');
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-00000000000a',true);
insert into public.learning_records(kind,payload) values('journal','{"title":"A private record"}');
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-00000000000b',true);
do $$ declare n integer;
begin
 select count(*) into n from public.learning_records where owner_id='00000000-0000-4000-8000-00000000000a';
 if n<>0 then raise exception 'Cross-account read'; end if;
 update public.learning_records set payload='{}' where owner_id='00000000-0000-4000-8000-00000000000a';get diagnostics n=row_count;
 if n<>0 then raise exception 'Cross-account update';end if;
 delete from public.learning_records where owner_id='00000000-0000-4000-8000-00000000000a';get diagnostics n=row_count;
 if n<>0 then raise exception 'Cross-account delete';end if;
 begin
 insert into public.learning_records(owner_id,kind,payload) values('00000000-0000-4000-8000-00000000000a','journal','{}');
 raise exception 'Forged owner accepted';
 exception when insufficient_privilege then null; end;
 if public.is_admin() then raise exception 'Unexpected administrator privileges';end if;
end $$;
rollback;
