-- Show who is who in the Users screen: keep the account email on the profile.
alter table public.profiles add column email text not null default '';

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, full_name, email)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', ''), coalesce(new.email, ''));
  return new;
end;
$$;

update public.profiles p set email = coalesce(u.email, '') from auth.users u where u.id = p.id;
