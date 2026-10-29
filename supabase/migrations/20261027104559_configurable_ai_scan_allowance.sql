-- Cloud-only configuration: daily_limit NULL = unlimited, otherwise 1–10,000.
-- Never expose this table to anon/authenticated clients: API spending is admin-managed.
create table private.ai_scan_settings (
  singleton boolean primary key default true check (singleton = true),
  daily_limit integer null check (daily_limit is null or daily_limit between 1 and 10000),
  updated_at timestamptz not null default now()
);
revoke all on private.ai_scan_settings from public, anon, authenticated;

insert into private.ai_scan_settings (singleton, daily_limit)
values (true, 100);

alter table private.ai_scan_quota drop constraint ai_scan_quota_used_check;
alter table private.ai_scan_quota
  add constraint ai_scan_quota_used_check check (used >= 1);

create or replace function public.claim_ai_scan_attempt()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_limit integer;
  v_used integer;
begin
  if v_user is null then
    raise exception 'Sign in to scan products' using errcode = '28000';
  end if;

  select daily_limit into v_limit
  from private.ai_scan_settings where singleton = true;
  if not found then
    raise exception 'AI scan policy is not configured';
  end if;

  -- A single atomic UPSERT prevents simultaneous scans bypassing a finite limit.
  insert into private.ai_scan_quota(user_id, usage_day, used)
    values (v_user, (now() at time zone 'UTC')::date, 1)
  on conflict (user_id, usage_day)
    do update set used = private.ai_scan_quota.used + 1
    where v_limit is null or private.ai_scan_quota.used < v_limit
  returning used into v_used;

  if v_used is null then
    raise exception 'Daily AI scan limit reached';
  end if;

  -- NULL means unlimited. The usage counter is still recorded for cost monitoring.
  if v_limit is null then return null; end if;
  return greatest(0, v_limit - v_used);
end;
$$;

revoke all on function public.claim_ai_scan_attempt() from public, anon, authenticated;
grant execute on function public.claim_ai_scan_attempt() to authenticated;
