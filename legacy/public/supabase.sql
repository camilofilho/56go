-- 56GO: proposed initial migration for a NEW Supabase project.
-- Not applied or tested against a live database. Review and run once.
begin;
create table public.workspaces (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null references auth.users(id),
 name text not null, created_at timestamptz not null default now()
);
create index on public.workspaces(owner_id);
create table public.workspace_members (
 workspace_id uuid references public.workspaces(id) on delete cascade,
 user_id uuid references auth.users(id) on delete cascade,
 primary key(workspace_id,user_id)
);
create index on public.workspace_members(user_id);
create function public.can_access_workspace(w uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.workspaces where id=w and owner_id=(select auth.uid()))
 or exists(select 1 from public.workspace_members where workspace_id=w and user_id=(select auth.uid()));
$$;
create function public.owns_workspace(w uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.workspaces where id=w and owner_id=(select auth.uid()));
$$;
revoke all on function public.can_access_workspace(uuid), public.owns_workspace(uuid) from public;
grant execute on function public.can_access_workspace(uuid), public.owns_workspace(uuid) to authenticated;
alter table public.workspaces enable row level security;
alter table public.workspace_members enable row level security;
revoke all on public.workspaces, public.workspace_members from anon, authenticated;
grant select,insert,update,delete on public.workspaces, public.workspace_members to authenticated;
create policy workspace_read on public.workspaces for select to authenticated using(public.can_access_workspace(id));
create policy workspace_create on public.workspaces for insert to authenticated with check(owner_id=(select auth.uid()));
create policy workspace_edit on public.workspaces for update to authenticated using(owner_id=(select auth.uid())) with check(owner_id=(select auth.uid()));
create policy workspace_delete on public.workspaces for delete to authenticated using(owner_id=(select auth.uid()));
create policy members_read on public.workspace_members for select to authenticated using(public.can_access_workspace(workspace_id));
create policy members_add on public.workspace_members for insert to authenticated with check(public.owns_workspace(workspace_id));
create policy members_delete on public.workspace_members for delete to authenticated using(public.owns_workspace(workspace_id));

create table public.campaigns (
 id uuid primary key default gen_random_uuid(), workspace_id uuid not null references public.workspaces(id) on delete cascade,
 name text not null, industry text not null, country text not null default 'CL',
 goal text, audience text, budget numeric not null default 0 check(budget>=0), currency text not null default 'CLP',
 channels text[] not null default '{}', planned_date date,
 status text not null default 'draft' check(status in('draft','planned','archived')),
 created_at timestamptz not null default now(), unique(workspace_id,id)
);
create table public.contacts (
 id uuid primary key default gen_random_uuid(), workspace_id uuid not null references public.workspaces(id) on delete cascade,
 campaign_id uuid, name text not null, email text, phone text, company text,
 stage text not null default 'new' check(stage in('new','conversation','proposal','customer')),
 source text, notes text, marketing_consent_at timestamptz, consent_source text,
 created_at timestamptz not null default now(),
 foreign key(workspace_id,campaign_id) references public.campaigns(workspace_id,id)
);
create table public.contents (
 id uuid primary key default gen_random_uuid(), workspace_id uuid not null references public.workspaces(id) on delete cascade,
 campaign_id uuid not null, title text, body text, cta text, storage_path text,
 media_type text check(media_type in('image','video')), channel text,
 planned_at timestamptz, timezone text not null default 'America/Santiago',
 status text not null default 'draft' check(status in('draft','review','approved')),
 created_at timestamptz not null default now(),
 foreign key(workspace_id,campaign_id) references public.campaigns(workspace_id,id) on delete cascade
);
create table public.offline_actions (
 id uuid primary key default gen_random_uuid(), workspace_id uuid not null references public.workspaces(id) on delete cascade,
 campaign_id uuid not null, channel text not null, destination_url text, tracking_url text, reference_code text,
 planned_date date, notes text, created_at timestamptz not null default now(),
 foreign key(workspace_id,campaign_id) references public.campaigns(workspace_id,id) on delete cascade
);
do $$ declare t text; begin
 foreach t in array array['campaigns','contacts','contents','offline_actions'] loop
 execute format('alter table public.%I enable row level security',t);
 execute format('revoke all on public.%I from anon, authenticated',t);
 execute format('grant select, insert, update, delete on public.%I to authenticated',t);
 execute format('create index on public.%I(workspace_id)',t);
 execute format('create policy tenant_read on public.%I for select to authenticated using(public.can_access_workspace(workspace_id))',t);
 execute format('create policy tenant_insert on public.%I for insert to authenticated with check(public.can_access_workspace(workspace_id))',t);
 execute format('create policy tenant_update on public.%I for update to authenticated using(public.can_access_workspace(workspace_id)) with check(public.can_access_workspace(workspace_id))',t);
 execute format('create policy tenant_delete on public.%I for delete to authenticated using(public.can_access_workspace(workspace_id))',t);
 end loop;
end $$;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('campaign-assets','campaign-assets',false,52428800,array['image/jpeg','image/png','image/webp','video/mp4']);
-- Object paths: <workspace UUID>/<asset UUID>.<extension>. Bucket remains private.
create function public.can_access_asset(path text) returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.workspaces w where w.id::text=split_part(path,'/',1)
 and (w.owner_id=(select auth.uid()) or exists(select 1 from public.workspace_members m where m.workspace_id=w.id and m.user_id=(select auth.uid()))));
$$;
revoke all on function public.can_access_asset(text) from public;
grant execute on function public.can_access_asset(text) to authenticated;
create policy asset_read on storage.objects for select to authenticated using(bucket_id='campaign-assets' and public.can_access_asset(name));
create policy asset_insert on storage.objects for insert to authenticated with check(bucket_id='campaign-assets' and public.can_access_asset(name));
create policy asset_update on storage.objects for update to authenticated using(bucket_id='campaign-assets' and public.can_access_asset(name)) with check(bucket_id='campaign-assets' and public.can_access_asset(name));
create policy asset_delete on storage.objects for delete to authenticated using(bucket_id='campaign-assets' and public.can_access_asset(name));
commit;
