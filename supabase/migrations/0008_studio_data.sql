-- The campaign studio's data, one row per account: campaigns and the customer's own contacts.
-- Only the account that owns a row can read or change it. The 56GO team has no access through the site.
create table public.studio_data (
  user_id uuid primary key references auth.users(id) on delete cascade,
  data jsonb not null,
  updated_at timestamptz not null default now(),
  constraint studio_data_is_object check (jsonb_typeof(data) = 'object'),
  constraint studio_data_size check (octet_length(data::text) <= 4000000)
);

create function public.touch_studio_data() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end;
$$;
revoke execute on function public.touch_studio_data() from public, anon, authenticated;
create trigger studio_data_touch before update on public.studio_data
  for each row execute function public.touch_studio_data();

alter table public.studio_data enable row level security;
revoke all on public.studio_data from anon, authenticated;
grant select, insert, update on public.studio_data to authenticated;

create policy studio_data_select on public.studio_data for select to authenticated
  using (user_id = (select auth.uid()) and (select private.app_role()) is not null);
create policy studio_data_insert on public.studio_data for insert to authenticated
  with check (user_id = (select auth.uid()) and (select private.app_role()) is not null);
create policy studio_data_update on public.studio_data for update to authenticated
  using (user_id = (select auth.uid()) and (select private.app_role()) is not null)
  with check (user_id = (select auth.uid()) and (select private.app_role()) is not null);
