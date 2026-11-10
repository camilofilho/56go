-- Makes contacto@mi56go.cl the first administrator.
-- Run AFTER that account has been invited from Authentication → Users.
do $$
declare n int;
begin
  update public.profiles p set role = 'admin', active = true
  from auth.users u
  where u.id = p.id and lower(u.email) = 'contacto@mi56go.cl';
  get diagnostics n = row_count;
  if n <> 1 then
    raise exception 'No se encontró la cuenta contacto@mi56go.cl. Invítala primero desde Authentication → Users.';
  end if;
end $$;
