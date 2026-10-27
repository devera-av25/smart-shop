-- Atomic per-account daily cap for billable image recognition.
-- Records are stored in an unexposed schema and cannot be read/edited by clients.
create schema if not exists private;

create table private.ai_scan_quota (
  user_id uuid not null references auth.users(id) on delete cascade,
  usage_day date not null,
  used integer not null check (used between 1 and 10),
  primary key (user_id, usage_day)
);
revoke all on schema private from anon, authenticated;
revoke all on private.ai_scan_quota from anon, authenticated;

create or replace function public.claim_ai_scan_attempt()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_count integer;
begin
  if v_user is null then
    raise exception 'Sign in to scan products' using errcode = '28000';
  end if;

  insert into private.ai_scan_quota(user_id, usage_day, used)
    values (v_user, (now() at time zone 'UTC')::date, 1)
  on conflict (user_id, usage_day)
    do update set used = private.ai_scan_quota.used + 1
    where private.ai_scan_quota.used < 10
  returning used into v_count;

  if v_count is null then
    raise exception 'Daily AI scan limit reached (10 per UTC day)';
  end if;

  return 10 - v_count;
end;
$$;

revoke all on function public.claim_ai_scan_attempt() from public, anon, authenticated;
grant execute on function public.claim_ai_scan_attempt() to authenticated;
