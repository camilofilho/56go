-- Paying for the campaign studio: a 7-day trial without a card, then a monthly subscription
-- through Mercado Pago. Subscriptions are written only by the server functions that talk to
-- Mercado Pago; the browser can read its own and nothing else.

-- Settings the server reads. Not reachable from the browser.
create table public.app_settings (
  key text primary key,
  value jsonb not null
);
alter table public.app_settings enable row level security;
revoke all on public.app_settings from anon, authenticated;
insert into public.app_settings (key, value) values
  ('billing_enforced', 'false'),   -- while false nobody is locked out when the trial ends
  ('studio_price_clp', '3840'),
  ('studio_trial_days', '7');

alter table public.profiles add column studio_trial_started_at timestamptz;

create table public.subscriptions (
  user_id uuid primary key references auth.users(id) on delete cascade,
  mp_preapproval_id text not null unique,
  status text not null check (status in ('pending', 'authorized', 'paused', 'cancelled')),
  amount integer not null,
  currency text not null default 'CLP',
  payer_email text not null default '',
  paid_until timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.subscriptions enable row level security;
revoke all on public.subscriptions from anon, authenticated;
grant select on public.subscriptions to authenticated;
create policy subscriptions_select on public.subscriptions for select to authenticated
  using (
    (user_id = (select auth.uid()) and (select private.app_role()) is not null)
    or (select private.app_role()) in ('admin', 'ventas')
  );

-- Where an account stands with the studio. Used by the access rules and by studio_access().
create function private.studio_standing(uid uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  prof public.profiles%rowtype;
  sub public.subscriptions%rowtype;
  enforced boolean := coalesce((select (value)::text::boolean from public.app_settings where key = 'billing_enforced'), false);
  price integer := (select (value)::text::integer from public.app_settings where key = 'studio_price_clp');
  days integer := (select (value)::text::integer from public.app_settings where key = 'studio_trial_days');
  trial_end timestamptz;
  reason text;
begin
  select * into prof from public.profiles where id = uid;
  if not found or not prof.active then
    return jsonb_build_object('access', false, 'reason', 'inactive', 'enforced', enforced, 'price', price);
  end if;
  select * into sub from public.subscriptions where user_id = uid;
  trial_end := prof.studio_trial_started_at + make_interval(days => days);

  if prof.role in ('admin', 'editor', 'ventas') then reason := 'staff';
  elsif sub.status = 'authorized' then reason := 'subscribed';
  elsif sub.paid_until is not null and sub.paid_until > now() and sub.status in ('cancelled', 'paused') then reason := 'grace';
  elsif not enforced then reason := 'free';
  elsif trial_end is not null and now() < trial_end then reason := 'trial';
  elsif prof.studio_trial_started_at is null then reason := 'not_started';
  else reason := 'expired';
  end if;

  return jsonb_build_object(
    'access', reason in ('staff', 'subscribed', 'grace', 'free', 'trial'),
    'reason', reason,
    'enforced', enforced,
    'price', price,
    'trial_ends_at', trial_end,
    'paid_until', sub.paid_until,
    'subscription', sub.status
  );
end;
$$;
revoke execute on function private.studio_standing(uuid) from public, anon, authenticated;

create function private.has_studio_access() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((private.studio_standing((select auth.uid())) ->> 'access')::boolean, false);
$$;
revoke execute on function private.has_studio_access() from public, anon;
grant execute on function private.has_studio_access() to authenticated;

-- Called by the studio when it opens: starts the trial on the first visit and reports the standing.
create function public.studio_access() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := (select auth.uid());
begin
  if uid is null then
    return jsonb_build_object('access', false, 'reason', 'inactive');
  end if;
  update public.profiles set studio_trial_started_at = now()
    where id = uid and active and role = 'cliente' and studio_trial_started_at is null;
  return private.studio_standing(uid);
end;
$$;
revoke execute on function public.studio_access() from public, anon;
grant execute on function public.studio_access() to authenticated;

-- The studio's data now also requires studio access.
drop policy studio_data_select on public.studio_data;
drop policy studio_data_insert on public.studio_data;
drop policy studio_data_update on public.studio_data;
create policy studio_data_select on public.studio_data for select to authenticated
  using (user_id = (select auth.uid()) and (select private.has_studio_access()));
create policy studio_data_insert on public.studio_data for insert to authenticated
  with check (user_id = (select auth.uid()) and (select private.has_studio_access()));
create policy studio_data_update on public.studio_data for update to authenticated
  using (user_id = (select auth.uid()) and (select private.has_studio_access()))
  with check (user_id = (select auth.uid()) and (select private.has_studio_access()));
