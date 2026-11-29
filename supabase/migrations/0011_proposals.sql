-- Private sales proposals, opened on propuesta.html with an access code.
-- The text lives only in the database: the public site never ships it. A visitor sends a code
-- and gets the proposal back only while that code is valid (10 days by default) and not revoked.

create table public.proposals (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  client text not null,
  body_html text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.proposal_codes (
  code text primary key check (code ~ '^[A-Z0-9]{8,16}$'),
  proposal_id uuid not null references public.proposals(id) on delete cascade,
  label text,
  expires_at timestamptz not null,
  revoked boolean not null default false,
  opens integer not null default 0,
  last_opened_at timestamptz,
  created_at timestamptz not null default now()
);

-- Failed attempts, to slow down anyone guessing codes.
create table public.proposal_attempts (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  ok boolean not null
);
create index proposal_attempts_at on public.proposal_attempts (at);

alter table public.proposals enable row level security;
alter table public.proposal_codes enable row level security;
alter table public.proposal_attempts enable row level security;

create policy "Admins manage proposals" on public.proposals for all to authenticated
  using (private.is_admin()) with check (private.is_admin());
create policy "Admins manage proposal codes" on public.proposal_codes for all to authenticated
  using (private.is_admin()) with check (private.is_admin());
create policy "Admins read proposal attempts" on public.proposal_attempts for select to authenticated
  using (private.is_admin());

-- Codes are typed with or without dashes or spaces, in any case.
create or replace function private.normalize_code(raw text) returns text
language sql immutable set search_path = '' as $$
  select upper(regexp_replace(coalesce(raw, ''), '[^A-Za-z0-9]', '', 'g'));
$$;

-- Returns one row. status is ok, invalid, expired or limited; the text comes only with ok.
-- It answers with a status instead of raising, so failed attempts stay logged.
create or replace function public.open_proposal(p_code text)
returns table (status text, title text, client text, body_html text, expires_at timestamptz)
language plpgsql security definer set search_path = '' as $$
declare
  c text := private.normalize_code(p_code);
  row_code public.proposal_codes%rowtype;
  known boolean;
begin
  if (select count(*) from public.proposal_attempts a where not a.ok and a.at > now() - interval '10 minutes') >= 40 then
    return query select 'limited'::text, null::text, null::text, null::text, null::timestamptz;
    return;
  end if;

  select * into row_code from public.proposal_codes pc where pc.code = c;
  known := found;
  if not known or row_code.revoked or row_code.expires_at <= now() then
    insert into public.proposal_attempts (ok) values (false);
    return query select (case when known and not row_code.revoked then 'expired' else 'invalid' end)::text,
      null::text, null::text, null::text, null::timestamptz;
    return;
  end if;

  update public.proposal_codes pc set opens = pc.opens + 1, last_opened_at = now() where pc.code = c;
  delete from public.proposal_attempts a where a.at < now() - interval '1 day';

  return query
    select 'ok'::text, p.title, p.client, p.body_html, row_code.expires_at
    from public.proposals p where p.id = row_code.proposal_id;
end;
$$;

-- An admin creates a new code for a proposal. The code is random and lasts p_days (10 by default).
create or replace function public.admin_create_proposal_code(p_slug text, p_label text default null, p_days integer default 10)
returns table (code text, expires_at timestamptz)
language plpgsql security definer set search_path = '' as $$
declare
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  bytes bytea := extensions.gen_random_bytes(10);
  new_code text := '';
  pid uuid;
  ends timestamptz := now() + make_interval(days => greatest(1, least(coalesce(p_days, 10), 60)));
begin
  if not private.is_admin() then
    raise exception 'Solo un administrador puede crear códigos' using errcode = '42501';
  end if;
  select p.id into pid from public.proposals p where p.slug = p_slug;
  if pid is null then
    raise exception 'La propuesta no existe' using errcode = 'P0002';
  end if;
  for i in 0..9 loop
    new_code := new_code || substr(alphabet, (get_byte(bytes, i) % 32) + 1, 1);
  end loop;
  insert into public.proposal_codes (code, proposal_id, label, expires_at) values (new_code, pid, p_label, ends);
  return query select new_code, ends;
end;
$$;

revoke all on function public.open_proposal(text) from public;
grant execute on function public.open_proposal(text) to anon, authenticated;
revoke all on function public.admin_create_proposal_code(text, text, integer) from public, anon;
grant execute on function public.admin_create_proposal_code(text, text, integer) to authenticated;
