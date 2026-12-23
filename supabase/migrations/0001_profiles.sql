-- Phase 0: profiles. Run in the Supabase SQL editor, or with the Supabase CLI (supabase db push).

create table if not exists public.profiles (
  id uuid primary key references auth.users on delete cascade,
  name text,
  currency text not null default 'INR',
  base_rate numeric,
  page_rate numeric,
  deposit_pct int not null default 50,
  revision_rounds int not null default 2,
  tone text not null default 'friendly' check (tone in ('friendly', 'neutral', 'formal')),
  ai_mode text not null default 'hosted' check (ai_mode in ('hosted', 'own_key', 'local', 'rules_only')),
  allow_training_providers boolean not null default false,
  reduce_motion boolean not null default false,
  ai_daily_count int not null default 0,
  ai_count_day date,
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "profiles: read own" on public.profiles
  for select to authenticated using (id = (select auth.uid()));
create policy "profiles: update own" on public.profiles
  for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));
-- No insert policy: rows are created by the trigger below. No delete policy: deleted with the auth user.

-- Create a profile row whenever someone signs up.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, name)
  values (new.id, nullif(trim(coalesce(new.raw_user_meta_data ->> 'name', '')), ''));
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

grant select, update on public.profiles to authenticated;
grant select, insert, update, delete on public.profiles to service_role;
