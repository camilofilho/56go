-- The browser only says whether the person wants news (a date or null). The database decides the
-- date: now when consent is given, unchanged while it stays on, null when it is withdrawn.
-- This keeps a trustworthy record of when consent was given.
create function public.keep_consent_date() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.marketing_consent_at is null then
    return new;
  end if;
  if tg_op = 'UPDATE' and old.marketing_consent_at is not null then
    new.marketing_consent_at := old.marketing_consent_at;
  else
    new.marketing_consent_at := now();
  end if;
  return new;
end;
$$;
revoke execute on function public.keep_consent_date() from public, anon, authenticated;

create trigger profiles_keep_consent_date
  before insert or update of marketing_consent_at on public.profiles
  for each row execute function public.keep_consent_date();
