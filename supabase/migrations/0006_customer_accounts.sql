-- Stage 2: customer accounts.
-- Anyone may register and becomes a 'cliente'. Panel access now depends on a staff role,
-- and "active = false" means the account is suspended.
alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles add constraint profiles_role_check check (role in ('cliente', 'ventas', 'editor', 'admin'));
alter table public.profiles alter column role set default 'cliente';
alter table public.profiles alter column active set default true;

alter table public.profiles
  add column business_name text not null default '',
  add column industry text not null default '',
  add column comuna text not null default '',
  add column phone text not null default '',
  add column marketing_consent_at timestamptz,
  add column onboarded_at timestamptz;

-- What a person may change on their own row. Role, state and stored email stay out of reach.
grant update (full_name, business_name, industry, comuna, phone, marketing_consent_at, onboarded_at)
  on public.profiles to authenticated;

create function private.is_staff() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(private.app_role() in ('admin', 'editor', 'ventas'), false);
$$;
revoke execute on function private.is_staff() from public, anon;
grant execute on function private.is_staff() to authenticated;

-- Own row; administrators see everyone; sales staff see customers.
drop policy profiles_select on public.profiles;
create policy profiles_select on public.profiles for select to authenticated
  using (
    (id = (select auth.uid()) and active)
    or (select private.is_admin())
    or ((select private.app_role()) = 'ventas' and role = 'cliente')
  );

-- Google sends the person's name as "name"; our own form sends "full_name".
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, full_name, email)
  values (
    new.id,
    left(coalesce(nullif(new.raw_user_meta_data ->> 'full_name', ''), new.raw_user_meta_data ->> 'name', ''), 120),
    coalesce(new.email, '')
  );
  return new;
end;
$$;

create or replace function public.admin_update_profile(target uuid, new_role text, new_active boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_admin() then
    raise exception 'Solo un administrador puede cambiar roles' using errcode = '42501';
  end if;
  if new_role is null or new_role not in ('cliente', 'ventas', 'editor', 'admin') or new_active is null then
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
