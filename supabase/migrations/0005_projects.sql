-- Projects saved to the account, so they survive logging out and follow the user to other devices.
-- Run once in the Supabase SQL editor.

create table if not exists public.projects (
  user_id uuid not null references auth.users on delete cascade,
  id text not null,
  -- null once the project is deleted: the content is gone, the empty row tells other devices to drop their copy
  data jsonb,
  updated_at timestamptz not null default now(),
  primary key (user_id, id),
  constraint projects_size check (data is null or octet_length(data::text) < 4000000)
);

alter table public.projects enable row level security;

create policy "projects: read own" on public.projects
  for select to authenticated using (user_id = (select auth.uid()));
create policy "projects: insert own" on public.projects
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "projects: update own" on public.projects
  for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

grant select, insert, update on public.projects to authenticated;
grant select, insert, update, delete on public.projects to service_role;
