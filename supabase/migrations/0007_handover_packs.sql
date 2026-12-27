-- Handover pages: what a client sees when a project is done. Only the server (secret key) reads or writes this table.
-- Run once in the Supabase SQL editor. Safe to run multiple times.

create table if not exists public.handover_packs (
  token text primary key,
  owner_hash text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  expires_at timestamptz not null,
  revoked boolean not null default false,
  -- null once the page is turned off: the content is gone, the empty row tells visitors it was turned off
  pack jsonb,
  constraint handover_packs_size check (pack is null or octet_length(pack::text) < 1000000)
);

alter table public.handover_packs enable row level security;
-- No policies: only the server (secret key) reads or writes this table.

create index if not exists handover_packs_expires_at_idx on public.handover_packs (expires_at);
revoke all on public.handover_packs from anon, authenticated;
grant select, insert, update, delete on public.handover_packs to service_role;

-- Deletes pages 30 days after they expire. Until then the owner can still renew them.
create or replace function public.purge_expired_handover_packs()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare deleted_count integer;
begin
  delete from public.handover_packs
   where expires_at < now() - interval '30 days';
  get diagnostics deleted_count = row_count;
  return deleted_count;
end;
$$;
revoke all on function public.purge_expired_handover_packs() from public, anon, authenticated;
grant execute on function public.purge_expired_handover_packs() to service_role;

-- Optional: schedule automatic daily cleanup if pg_cron is enabled in Supabase:
-- select cron.schedule('purge-expired-handover-packs', '0 3 * * *', $$select public.purge_expired_handover_packs()$$);
