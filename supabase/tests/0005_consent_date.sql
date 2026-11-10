-- The date of marketing consent is set by the database, never by the browser.
begin;
do $$
declare c uuid := gen_random_uuid(); t timestamptz; t2 timestamptz;
begin
  insert into auth.users (id, instance_id, aud, role, email) values (c, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'consent@test.invalid');
  perform set_config('request.jwt.claims', json_build_object('sub', c, 'role', 'authenticated')::text, true);
  set local role authenticated;
  update public.profiles set marketing_consent_at = '2020-01-01T00:00:00Z' where id = c;
  select marketing_consent_at into t from public.profiles where id = c;
  if t is null or t < now() - interval '1 minute' then raise exception 'consent date came from the browser: %', t; end if;
  update public.profiles set marketing_consent_at = '2031-05-05T00:00:00Z', business_name = 'x' where id = c;
  select marketing_consent_at into t2 from public.profiles where id = c;
  if t2 <> t then raise exception 'consent date changed while consent stayed on: % -> %', t, t2; end if;
  update public.profiles set marketing_consent_at = null where id = c;
  select marketing_consent_at into t2 from public.profiles where id = c;
  if t2 is not null then raise exception 'withdrawing consent did not clear it'; end if;
  reset role;
end $$;
rollback;
select 'consent checks passed' as result, (select count(*) from auth.users where email like '%@test.invalid') as users_left;
