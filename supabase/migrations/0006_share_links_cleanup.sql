-- Cleans up expired share links and prevents late writes into revoked/expired rows.
-- Safe to run multiple times.

create index if not exists share_links_expires_at_idx on public.share_links (expires_at);

-- Only append submissions while the link is still active.
create or replace function public.append_share_submission(p_token text, p_submission jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.share_links
     set submissions = submissions || jsonb_build_array(p_submission)
   where token = p_token
     and not revoked
     and expires_at > now();
end;
$$;
revoke all on function public.append_share_submission(text, jsonb) from public, anon, authenticated;
grant execute on function public.append_share_submission(text, jsonb) to service_role;

-- Deletes share links 30 days after they expire. Until then the owner can still collect answers sent just before expiry.
create or replace function public.purge_expired_share_links()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare deleted_count integer;
begin
  delete from public.share_links
   where expires_at < now() - interval '30 days';
  get diagnostics deleted_count = row_count;
  return deleted_count;
end;
$$;
revoke all on function public.purge_expired_share_links() from public, anon, authenticated;
grant execute on function public.purge_expired_share_links() to service_role;

-- Optional: schedule automatic hourly cleanup if pg_cron is enabled in Supabase:
-- select cron.schedule('purge-expired-share-links', '0 * * * *', $$select public.purge_expired_share_links()$$);
