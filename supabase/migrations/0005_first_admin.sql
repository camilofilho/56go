-- Makes contacto@mi56go.cl the first administrator.
-- Run AFTER that account has been invited from Authentication → Users and its owner has opened the email.
-- Only an account that was invited from the dashboard and confirmed through that mailbox qualifies:
-- an account someone merely registered with this address is never promoted.
do $$
declare n int;
begin
  update public.profiles p set role = 'admin', active = true
  from auth.users u
  where u.id = p.id
    and lower(u.email) = 'contacto@mi56go.cl'
    and u.invited_at is not null
    and u.email_confirmed_at is not null;
  get diagnostics n = row_count;
  if n <> 1 then
    raise exception 'No se encontró una cuenta contacto@mi56go.cl invitada y confirmada. Invítala desde Authentication → Users y abre el correo de invitación antes de ejecutar esto.';
  end if;
end $$;
