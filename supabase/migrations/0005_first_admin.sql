-- Makes contacto@mi56go.cl the first administrator.
-- Run ONLY after its owner has created the account on the site («Crear cuenta»), confirmed the
-- email, and checked that they can sign in with their own password. That last check matters:
-- if someone else had registered the address first, the owner's password would not work.
do $$
declare n int;
begin
  update public.profiles p set role = 'admin', active = true
  from auth.users u
  where u.id = p.id
    and lower(u.email) = 'contacto@mi56go.cl'
    and u.email_confirmed_at is not null;
  get diagnostics n = row_count;
  if n <> 1 then
    raise exception 'No se encontró una cuenta contacto@mi56go.cl con el correo confirmado. Créala en el sitio y confirma el correo antes de ejecutar esto.';
  end if;
end $$;
