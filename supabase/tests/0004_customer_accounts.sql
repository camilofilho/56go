-- Access checks for customer accounts. One transaction, rolled back; any failed expectation raises.
begin;
do $$
declare
  c1 uuid := gen_random_uuid(); c2 uuid := gen_random_uuid();
  v uuid := gen_random_uuid(); a uuid := gen_random_uuid(); s uuid := gen_random_uuid();
  n int; r text; ok boolean; failed boolean;
begin
  insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data) values
    (c1, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'c1@test.invalid', '{"name":"Cliente Uno"}'),
    (c2, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'c2@test.invalid', '{"full_name":"Cliente Dos"}'),
    (v,  '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'v@test.invalid', '{}'),
    (a,  '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'a@test.invalid', '{}'),
    (s,  '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 's@test.invalid', '{}');
  select count(*) into n from public.profiles where id in (c1, c2, v, a, s) and role = 'cliente' and active;
  if n <> 5 then raise exception 'new accounts should be active clients, % are', n; end if;
  select full_name into r from public.profiles where id = c1;
  if r <> 'Cliente Uno' then raise exception 'name from Google metadata not stored, got "%"', r; end if;
  select full_name into r from public.profiles where id = c2;
  if r <> 'Cliente Dos' then raise exception 'full_name metadata not stored, got "%"', r; end if;

  update public.profiles set role = 'ventas' where id = v;
  update public.profiles set role = 'admin' where id = a;
  update public.profiles set active = false where id = s;
  update public.profiles set active = false where role = 'admin' and id <> a;

  -- client 1
  perform set_config('request.jwt.claims', json_build_object('sub', c1, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into n from public.profiles;
  if n <> 1 then raise exception 'client should see only own profile, saw %', n; end if;
  if private.is_staff() then raise exception 'client counted as staff'; end if;
  update public.profiles set full_name = 'Uno', business_name = 'Almacén', industry = 'Comercio', comuna = 'Los Ángeles',
    phone = '+56900000000', marketing_consent_at = now(), onboarded_at = now() where id = c1;
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'client should update own details, changed %', n; end if;
  failed := false;
  begin update public.profiles set role = 'admin' where id = c1; exception when insufficient_privilege then failed := true; end;
  if not failed then raise exception 'client changed own role'; end if;
  failed := false;
  begin update public.profiles set active = false where id = c1; exception when insufficient_privilege then failed := true; end;
  if not failed then raise exception 'client changed own state'; end if;
  failed := false;
  begin update public.profiles set email = 'x@test.invalid' where id = c1; exception when insufficient_privilege then failed := true; end;
  if not failed then raise exception 'client changed own stored email'; end if;
  update public.profiles set business_name = 'hack' where id = c2;
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'client updated another client'; end if;
  failed := false;
  begin perform public.admin_update_profile(c1, 'admin', true); exception when others then failed := true; end;
  if not failed then raise exception 'client used the admin function'; end if;
  reset role;

  -- suspended client
  perform set_config('request.jwt.claims', json_build_object('sub', s, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into n from public.profiles;
  if n <> 0 then raise exception 'suspended account sees % profiles', n; end if;
  if private.is_staff() then raise exception 'suspended counted as staff'; end if;
  reset role;

  -- ventas
  perform set_config('request.jwt.claims', json_build_object('sub', v, 'role', 'authenticated')::text, true);
  set local role authenticated;
  if not private.is_staff() then raise exception 'ventas should be staff'; end if;
  select count(*) into n from public.profiles where id in (c1, c2, s);
  if n <> 3 then raise exception 'ventas should see the 3 test clients, saw %', n; end if;
  select count(*) into n from public.profiles where id = a;
  if n <> 0 then raise exception 'ventas sees the admin profile'; end if;
  select count(*) into n from public.profiles where id = v;
  if n <> 1 then raise exception 'ventas should see own profile'; end if;
  update public.profiles set business_name = 'hack' where id = c1;
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'ventas updated a client'; end if;
  failed := false;
  begin perform public.admin_update_profile(c1, 'ventas', true); exception when others then failed := true; end;
  if not failed then raise exception 'ventas used the admin function'; end if;
  reset role;

  -- admin
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  set local role authenticated;
  if not private.is_staff() then raise exception 'admin should be staff'; end if;
  select count(*) into n from public.profiles where id in (c1, c2, v, a, s);
  if n <> 5 then raise exception 'admin should see all 5, saw %', n; end if;
  perform public.admin_update_profile(c1, 'ventas', true);
  perform public.admin_update_profile(c2, 'cliente', false);
  reset role;
  select role into r from public.profiles where id = c1;
  if r <> 'ventas' then raise exception 'admin could not promote a client to the team'; end if;
  select active into ok from public.profiles where id = c2;
  if ok then raise exception 'admin could not suspend a client'; end if;
end $$;
rollback;
select 'all checks passed' as result, (select count(*) from auth.users where email like '%@test.invalid') as users_left;
