-- Row-level security checks for public.profiles. Runs inside one transaction and rolls back.
-- Any failed expectation raises an exception; reaching the final SELECT means all passed.
begin;
do $$
declare
  a uuid := gen_random_uuid(); -- admin
  e uuid := gen_random_uuid(); -- editor
  i uuid := gen_random_uuid(); -- inactive editor
  n int;
  r text;
  failed boolean;
begin
  insert into auth.users (id, instance_id, aud, role, email) values
    (a, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'rls-admin@test.invalid'),
    (e, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'rls-editor@test.invalid'),
    (i, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'rls-inactive@test.invalid');
  select count(*) into n from public.profiles where id in (a, e, i);
  if n <> 3 then raise exception 'trigger should create 3 profiles, got %', n; end if;
  select role into r from public.profiles where id = e;
  if r <> 'editor' then raise exception 'default role should be editor, got %', r; end if;
  -- New accounts start inactive: an open sign-up form cannot grant access by itself.
  select count(*) into n from public.profiles where id in (a, e, i) and active;
  if n <> 0 then raise exception 'new accounts should start inactive, % active', n; end if;
  update public.profiles set role = 'admin', active = true where id = a;
  update public.profiles set active = true where id = e;
  -- Make the test admin the only active admin, whatever real accounts exist (rolled back).
  update public.profiles set active = false where role = 'admin' and id <> a;

  -- anon: nothing
  set local role anon;
  begin
    select count(*) into n from public.profiles;
    if n <> 0 then raise exception 'anon sees % profiles', n; end if;
  exception when insufficient_privilege then null;
  end;
  reset role;

  -- editor
  perform set_config('request.jwt.claims', json_build_object('sub', e, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into n from public.profiles;
  if n <> 1 then raise exception 'editor should see 1 profile, saw %', n; end if;
  update public.profiles set full_name = 'x' where id = e;
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'editor should update own name, changed %', n; end if;
  failed := false;
  begin
    update public.profiles set role = 'admin' where id = e;
  exception when insufficient_privilege then failed := true;
  end;
  if private.app_role() <> 'editor' then raise exception 'editor escalated own role'; end if;
  if not failed then raise exception 'editor role update should be refused'; end if;
  failed := false;
  begin
    update public.profiles set active = true where id = i;
    get diagnostics n = row_count;
    if n = 0 then failed := true; end if;
  exception when insufficient_privilege then failed := true;
  end;
  if not failed then raise exception 'editor reactivated another account'; end if;
  failed := false;
  begin
    perform public.admin_update_profile(e, 'admin', true);
  exception when others then failed := true;
  end;
  if not failed then raise exception 'editor could call admin_update_profile'; end if;
  if private.is_admin() then raise exception 'editor reported as admin'; end if;
  reset role;

  -- inactive
  perform set_config('request.jwt.claims', json_build_object('sub', i, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into n from public.profiles;
  if n <> 0 then raise exception 'inactive account sees % profiles', n; end if;
  if private.app_role() is not null then raise exception 'inactive account has a role'; end if;
  reset role;

  -- admin
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into n from public.profiles where id in (a, e, i);
  if n <> 3 then raise exception 'admin should see 3 profiles, saw %', n; end if;
  perform public.admin_update_profile(e, 'ventas', true);
  select role into r from public.profiles where id = e;
  if r <> 'ventas' then raise exception 'admin could not set role, got %', r; end if;
  perform public.admin_update_profile(i, 'editor', true);
  select count(*) into n from public.profiles where id = i and active;
  if n <> 1 then raise exception 'admin could not activate an account'; end if;
  failed := false;
  begin
    perform public.admin_update_profile(e, 'superuser', true);
  exception when others then failed := true;
  end;
  if not failed then raise exception 'invalid role accepted'; end if;
  failed := false;
  begin
    perform public.admin_update_profile(a, 'editor', true);
  exception when others then failed := true;
  end;
  if not failed then raise exception 'last admin could demote self'; end if;
  failed := false;
  begin
    perform public.admin_update_profile(a, 'admin', false);
  exception when others then failed := true;
  end;
  if not failed then raise exception 'last admin could deactivate self'; end if;
  reset role;
end $$;
rollback;
select 'profiles rls: all checks passed' as result;
