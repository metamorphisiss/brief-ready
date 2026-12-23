-- Share links and client answers. Only the server (secret key) reads or writes this table.
create table if not exists public.share_links (
  token text primary key,
  owner_hash text not null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  revoked boolean not null default false,
  from_name text not null default '',
  questions jsonb not null,
  submissions jsonb not null default '[]'::jsonb
);

alter table public.share_links enable row level security;
-- No policies: only the server (secret key) reads or writes this table.

-- Atomic append so concurrent client submissions never overwrite each other.
create or replace function public.append_share_submission(p_token text, p_submission jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.share_links
     set submissions = submissions || jsonb_build_array(p_submission)
   where token = p_token;
end;
$$;
revoke all on function public.append_share_submission(text, jsonb) from public, anon, authenticated;
grant execute on function public.append_share_submission(text, jsonb) to service_role;
grant select, insert, update, delete on public.share_links to service_role;
