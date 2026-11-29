-- Studio access: 7-day trial, subscription, and the switch that turns charging on.
-- One transaction, rolled back; any failed expectation raises.
begin;
do $$
declare
  c uuid := gen_random_uuid(); o uuid := gen_random_uuid(); v uuid := gen_random_uuid();
  r jsonb; n int; failed boolean; t timestamptz;
begin
  insert into auth.users (id, instance_id, aud, role, email) values
    (c, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'bc@test.invalid'),
    (o, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'bo@test.invalid'),
    (v, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'bv@test.invalid');
  update public.profiles set role = 'ventas' where id = v;
  update public.app_settings set value = 'true' where key = 'billing_enforced';

  -- first visit starts the trial, once
  perform set_config('request.jwt.claims', json_build_object('sub', c, 'role', 'authenticated')::text, true);
  set local role authenticated;
  failed := false;
  begin insert into public.studio_data (user_id, data) values (c, '{"campaigns":[],"contacts":[]}'); exception when others then failed := true; end;
  if not failed then raise exception 'studio data written before the trial started'; end if;
  r := public.studio_access();
  if not (r->>'access')::boolean or r->>'reason' <> 'trial' then raise exception 'new customer should be on trial, got %', r; end if;
  if (r->>'trial_ends_at')::timestamptz not between now() + interval '6 days 23 hours' and now() + interval '7 days 1 hour' then raise exception 'trial should end in 7 days, got %', r; end if;
  if (r->>'price')::int <> 3840 then raise exception 'price should be 3840, got %', r; end if;
  insert into public.studio_data (user_id, data) values (c, '{"campaigns":[],"contacts":[]}');
  failed := false;
  begin update public.profiles set studio_trial_started_at = now() + interval '30 days' where id = c; exception when insufficient_privilege then failed := true; end;
  if not failed then raise exception 'customer moved their own trial date'; end if;
  failed := false;
  begin insert into public.subscriptions (user_id, mp_preapproval_id, status, amount) values (c, 'fake', 'authorized', 1); exception when insufficient_privilege then failed := true; end;
  if not failed then raise exception 'customer created their own subscription'; end if;
  failed := false;
  begin select count(*) into n from public.app_settings; exception when insufficient_privilege then failed := true; end;
  if not failed then raise exception 'customer read the settings table'; end if;
  reset role;

  -- trial over
  update public.profiles set studio_trial_started_at = now() - interval '8 days' where id = c;
  set local role authenticated;
  r := public.studio_access();
  if (r->>'access')::boolean or r->>'reason' <> 'expired' then raise exception 'trial should have expired, got %', r; end if;
  select count(*) into n from public.studio_data;
  if n <> 0 then raise exception 'expired trial still reads studio data'; end if;
  update public.studio_data set data = '{"campaigns":[],"contacts":[]}' where user_id = c;
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'expired trial still writes studio data'; end if;
  reset role;

  -- paying
  insert into public.subscriptions (user_id, mp_preapproval_id, status, amount, paid_until) values (c, 'pre-1', 'authorized', 3840, now() + interval '20 days');
  set local role authenticated;
  r := public.studio_access();
  if not (r->>'access')::boolean or r->>'reason' <> 'subscribed' then raise exception 'subscriber should have access, got %', r; end if;
  select count(*) into n from public.studio_data;
  if n <> 1 then raise exception 'subscriber cannot read studio data'; end if;
  select count(*) into n from public.subscriptions;
  if n <> 1 then raise exception 'customer should see own subscription'; end if;
  reset role;

  -- cancelled: access until the paid period ends
  update public.subscriptions set status = 'cancelled' where user_id = c;
  set local role authenticated;
  r := public.studio_access();
  if not (r->>'access')::boolean or r->>'reason' <> 'grace' then raise exception 'cancelled within paid period should keep access, got %', r; end if;
  reset role;
  update public.subscriptions set paid_until = now() - interval '1 day' where user_id = c;
  set local role authenticated;
  r := public.studio_access();
  if (r->>'access')::boolean then raise exception 'cancelled and past the paid period should lose access, got %', r; end if;
  reset role;
  -- a pending subscription is not a paid one
  update public.subscriptions set status = 'pending', paid_until = null where user_id = c;
  set local role authenticated;
  r := public.studio_access();
  if (r->>'access')::boolean then raise exception 'pending subscription gave access, got %', r; end if;
  reset role;

  -- another customer and the team
  perform set_config('request.jwt.claims', json_build_object('sub', o, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into n from public.subscriptions;
  if n <> 0 then raise exception 'another customer sees the subscription'; end if;
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', v, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into n from public.subscriptions;
  if n <> 1 then raise exception 'sales should see subscriptions, saw %', n; end if;
  r := public.studio_access();
  if not (r->>'access')::boolean or r->>'reason' <> 'staff' then raise exception 'team should have access, got %', r; end if;
  reset role;

  -- with charging switched off, an expired customer keeps working
  update public.app_settings set value = 'false' where key = 'billing_enforced';
  perform set_config('request.jwt.claims', json_build_object('sub', c, 'role', 'authenticated')::text, true);
  set local role authenticated;
  r := public.studio_access();
  if not (r->>'access')::boolean or r->>'reason' <> 'free' or (r->>'enforced')::boolean then raise exception 'with charging off everyone has access, got %', r; end if;
  select count(*) into n from public.studio_data;
  if n <> 1 then raise exception 'with charging off the data should be readable'; end if;
  reset role;

  -- a suspended account gets nothing
  update public.profiles set active = false where id = c;
  set local role authenticated;
  r := public.studio_access();
  if (r->>'access')::boolean then raise exception 'suspended account has access'; end if;
  reset role;
end $$;
rollback;
select 'billing checks passed' as result, (select count(*) from auth.users where email like '%@test.invalid') as users_left, (select value from public.app_settings where key = 'billing_enforced') as enforced;
