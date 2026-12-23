-- Explicit grants for service_role (required on Supabase projects where default privileges do not auto-grant).
-- Safe to run multiple times.

grant select, update on public.profiles to authenticated;
grant select, insert, update, delete on public.profiles to service_role;

grant select, insert, update, delete on public.ai_usage to service_role;
grant execute on function public.bump_ai_usage(text, integer) to service_role;
grant execute on function public.refund_ai_usage(text) to service_role;

grant select, insert, update, delete on public.share_links to service_role;
grant execute on function public.append_share_submission(text, jsonb) to service_role;
