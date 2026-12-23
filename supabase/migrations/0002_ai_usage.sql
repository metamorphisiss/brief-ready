-- Daily AI usage counters. Counts only: never text, never names, never payloads.
create table if not exists public.ai_usage (
  day date not null default current_date,
  scope text not null,          -- 'provider:<id>' or 'user:<uuid>'
  calls integer not null default 0,
  primary key (day, scope)
);

alter table public.ai_usage enable row level security;
-- No policies: only the server (secret key) reads or writes this table.

create or replace function public.bump_ai_usage(p_scope text, p_cap integer)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare used integer;
begin
  insert into public.ai_usage (day, scope, calls) values (current_date, p_scope, 0)
  on conflict (day, scope) do nothing;
  update public.ai_usage set calls = calls + 1
   where day = current_date and scope = p_scope and calls < p_cap
  returning calls into used;
  return used is not null;
end;
$$;
revoke all on function public.bump_ai_usage(text, integer) from public, anon, authenticated;
grant execute on function public.bump_ai_usage(text, integer) to service_role;

create or replace function public.refund_ai_usage(p_scope text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.ai_usage set calls = greatest(calls - 1, 0)
   where day = current_date and scope = p_scope;
end;
$$;
revoke all on function public.refund_ai_usage(text) from public, anon, authenticated;
grant execute on function public.refund_ai_usage(text) to service_role;
grant select, insert, update, delete on public.ai_usage to service_role;
