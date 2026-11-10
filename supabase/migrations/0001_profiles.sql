-- 56GO stage 1: accounts with roles.
-- Every person who can sign in has one row here. Access rules live in the database.

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null default '',
  role text not null default 'editor' check (role in ('admin', 'editor', 'ventas')),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

-- Role of the signed-in person; null when signed out or inactive.
create function public.app_role() returns text
language sql stable security definer set search_path = '' as $$
  select p.role from public.profiles p where p.id = (select auth.uid()) and p.active;
$$;

create function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(public.app_role() = 'admin', false);
$$;

-- Only an administrator changes role or state, and never in a way that leaves no active admin.
create function public.admin_update_profile(target uuid, new_role text, new_active boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then
    raise exception 'Solo un administrador puede cambiar roles' using errcode = '42501';
  end if;
  if new_role is null or new_role not in ('admin', 'editor', 'ventas') or new_active is null then
    raise exception 'Rol o estado no válido' using errcode = '22023';
  end if;
  if not (new_role = 'admin' and new_active)
     and not exists (select 1 from public.profiles p where p.id <> target and p.role = 'admin' and p.active) then
    raise exception 'Debe quedar al menos un administrador activo' using errcode = '23514';
  end if;
  update public.profiles set role = new_role, active = new_active where id = target;
  if not found then
    raise exception 'La cuenta no existe' using errcode = 'P0002';
  end if;
end;
$$;

create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', ''));
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create function public.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger profiles_touch_updated_at
  before update on public.profiles
  for each row execute function public.touch_updated_at();

-- Privileges: role and state are not writable from the browser at all.
revoke all on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;
grant update (full_name) on public.profiles to authenticated;

revoke execute on function public.app_role(), public.is_admin(),
  public.admin_update_profile(uuid, text, boolean), public.handle_new_user(), public.touch_updated_at()
  from public, anon, authenticated;
grant execute on function public.app_role(), public.is_admin(),
  public.admin_update_profile(uuid, text, boolean) to authenticated;

create policy profiles_select on public.profiles for select to authenticated
  using ((id = (select auth.uid()) and active) or (select public.is_admin()));

create policy profiles_update_own on public.profiles for update to authenticated
  using (id = (select auth.uid()) and active)
  with check (id = (select auth.uid()) and active);
