-- Keep the role helpers out of the public API: they are meant for access rules, not for RPC calls.
-- Policies keep working because they reference the functions by identity, not by name.
create schema if not exists private;
grant usage on schema private to authenticated;

alter function public.app_role() set schema private;
alter function public.is_admin() set schema private;

create or replace function private.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(private.app_role() = 'admin', false);
$$;

create or replace function public.admin_update_profile(target uuid, new_role text, new_active boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_admin() then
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
