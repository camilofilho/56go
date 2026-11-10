# Check for migration 0005 (first administrator)

Run each block with the contents of `supabase/migrations/0005_first_admin.sql` pasted where indicated.
Both blocks roll back and leave no data.

**1. An account whose email was never confirmed must not be promoted.** Expected: the migration raises
«No se encontró una cuenta … con el correo confirmado».

```sql
begin;
insert into auth.users (id, instance_id, aud, role, email)
values (gen_random_uuid(), '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'contacto@mi56go.cl');
-- paste 0005_first_admin.sql here
rollback;
```

**2. A confirmed account is promoted.** Expected: one row, `admin`, `true`.

```sql
begin;
insert into auth.users (id, instance_id, aud, role, email, email_confirmed_at)
values (gen_random_uuid(), '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'contacto@mi56go.cl', now());
-- paste 0005_first_admin.sql here
select role, active from public.profiles where lower(email) = 'contacto@mi56go.cl';
rollback;
```
