-- The sign-up trigger copies the account email into the profile. Rolls back.
begin;
do $$
declare u uuid := gen_random_uuid(); got text;
begin
  insert into auth.users (id, instance_id, aud, role, email)
  values (u, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'email-check@test.invalid');
  select email into got from public.profiles where id = u;
  if got is distinct from 'email-check@test.invalid' then raise exception 'profile email not copied, got %', got; end if;
end $$;
rollback;
select 'profile email: passed' as result;
