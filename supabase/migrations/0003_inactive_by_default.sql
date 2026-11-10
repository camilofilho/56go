-- Deny by default: a new account has no access until an administrator activates it.
-- This keeps the panel closed even if public sign-up is ever left enabled in Auth settings.
alter table public.profiles alter column active set default false;
