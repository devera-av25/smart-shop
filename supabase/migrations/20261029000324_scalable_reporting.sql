-- Read-only, owner-scoped reporting and keyset pagination for large histories.
-- No user records are deleted or modified.
create extension if not exists pg_trgm with schema extensions;

-- A page can be found by owner + stable (created_at, id) ordering.
create index if not exists shopping_trips_owner_cursor_idx
  on public.shopping_trips(user_id, created_at desc, id desc);
create index if not exists shopping_trips_name_trgm_idx
  on public.shopping_trips using gin (lower(name) extensions.gin_trgm_ops);
create index if not exists purchases_owner_cursor_idx
  on public.purchases(user_id, purchased_at desc, id desc);
create index if not exists purchases_trip_cursor_idx
  on public.purchases(trip_id, purchased_at desc, id desc);
create index if not exists purchase_items_purchase_owner_idx
  on public.purchase_items(purchase_id, user_id);
create index if not exists cart_items_trip_owner_idx
  on public.cart_items(trip_id, user_id);
-- These older indexes had identical definitions; keep the other for rollback safety.
drop index if exists public.shopping_trips_owner_created_idx;

-- Returns one actual-spending total without downloading all purchases to the app.
create or replace function public.get_trip_spending_total(p_trip_id uuid)
returns bigint
language plpgsql stable security invoker set search_path = ''
as $$
declare v_owner uuid := auth.uid(); v_total bigint;
begin
  if v_owner is null then raise exception 'Authentication is required' using errcode='28000'; end if;
  if not exists (select 1 from public.shopping_trips
    where id=p_trip_id and user_id=v_owner) then
    raise exception 'Trip not found';
  end if;
  select coalesce(sum(total_minor),0)::bigint into v_total
    from public.purchases where user_id=v_owner and trip_id=p_trip_id;
  return v_total;
end;
$$;

-- Searchable keyset pages; total and checkouts are derived only for visible trips.
create or replace function public.list_trip_summaries(
  p_search text default '',
  p_status text default 'all',
  p_before_at timestamptz default null,
  p_before_id uuid default null,
  p_limit integer default 20)
returns table(
  id uuid, name text, budget_minor bigint, status text, created_at timestamptz,
  spent_minor bigint, checkout_count bigint)
language plpgsql stable security invoker set search_path = ''
as $$
declare v_owner uuid := auth.uid();
begin
  if v_owner is null then raise exception 'Authentication is required' using errcode='28000'; end if;
  if p_limit is null or p_limit < 1 or p_limit > 50 then raise exception 'Invalid page size'; end if;
  if p_status not in ('all','active','completed') then raise exception 'Invalid trip status'; end if;
  if length(coalesce(p_search,'')) > 80 then raise exception 'Search text too long'; end if;
  if (p_before_at is null) <> (p_before_id is null) then
    raise exception 'Both cursor fields are required';
  end if;
  return query
    select t.id,t.name,t.budget_minor,t.status,t.created_at,
      coalesce(stats.spent,0)::bigint,coalesce(stats.checkouts,0)::bigint
    from public.shopping_trips t
    left join lateral (
      select sum(p.total_minor) spent, count(*) checkouts
        from public.purchases p where p.user_id=v_owner and p.trip_id=t.id
    ) stats on true
    where t.user_id=v_owner
      and (p_status='all' or t.status=p_status)
      and (nullif(btrim(p_search),'') is null
        or lower(coalesce(t.name,'')) like '%' || lower(btrim(p_search)) || '%')
      and (p_before_at is null or (t.created_at,t.id) < (p_before_at,p_before_id))
    order by t.created_at desc,t.id desc
    limit p_limit;
end;
$$;

-- Analytical aggregation stays inside Postgres. Response size is bounded:
-- 7 (daily) or 6 (period) trend bars, 10 products, and finite categories.
create or replace function public.get_spending_overview(
  p_trip_id uuid default null,
  p_period text default '30d',
  p_category text default null)
returns jsonb
language plpgsql stable security invoker set search_path = ''
as $$
declare
  v_owner uuid := auth.uid();
  v_today date := (now() at time zone 'Asia/Manila')::date;
  v_days integer;
  v_step integer;
  v_start timestamptz;
  v_end timestamptz;
  v_prev_start timestamptz;
  v_total bigint;
  v_prev bigint;
  v_count bigint;
  v_categories jsonb;
  v_products jsonb;
  v_trend jsonb;
begin
  if v_owner is null then raise exception 'Authentication is required' using errcode='28000'; end if;
  if p_period not in ('7d','30d','90d','all') then raise exception 'Invalid period'; end if;
  if p_category is not null and length(p_category)>60 then raise exception 'Invalid category'; end if;
  if p_trip_id is not null and not exists (
    select 1 from public.shopping_trips where id=p_trip_id and user_id=v_owner
  ) then raise exception 'Trip not found'; end if;
  v_days := case p_period when '7d' then 7 when '30d' then 30 when '90d' then 90 else null end;
  v_step := case p_period when '7d' then 1 when '30d' then 5 when '90d' then 15 else null end;
  if v_days is not null then
    v_start := (v_today + 1 - v_days)::timestamp at time zone 'Asia/Manila';
    v_end := (v_today + 1)::timestamp at time zone 'Asia/Manila';
    v_prev_start := (v_today + 1 - 2*v_days)::timestamp at time zone 'Asia/Manila';
  end if;

  with current_purchases as materialized (
    select p.id,p.purchased_at,p.total_minor
      from public.purchases p
      where p.user_id=v_owner and (p_trip_id is null or p.trip_id=p_trip_id)
        and (v_start is null or p.purchased_at>=v_start)
        and (v_end is null or p.purchased_at<v_end)
  ), chosen as materialized (
    select p.id,p.purchased_at,
      case when p_category is null then p.total_minor
        else coalesce((select sum(i.quantity::numeric*i.unit_price_minor)::bigint
          from public.purchase_items i
          where i.purchase_id=p.id and i.user_id=v_owner and i.category=p_category),0)
      end as amount_minor
    from current_purchases p
  ), grouped_categories as (
    select i.category, sum(i.unit_price_minor::numeric*i.quantity)::bigint amount
      from current_purchases p
      join public.purchase_items i on i.purchase_id=p.id and i.user_id=v_owner
      group by i.category
  ), grouped_products as (
    select min(i.name) product_name,i.category,
      sum(i.unit_price_minor::numeric*i.quantity)::bigint amount,
      sum(i.quantity)::bigint qty
      from current_purchases p
      join public.purchase_items i on i.purchase_id=p.id and i.user_id=v_owner
      where p_category is null or i.category=p_category
      group by lower(btrim(i.name)),i.category
      order by amount desc,product_name asc
      limit 10
  )
  select
    (select coalesce(sum(amount_minor),0)::bigint from chosen where amount_minor>0),
    (select count(*) from chosen where amount_minor>0),
    (select coalesce(jsonb_agg(jsonb_build_object('name',category,'amountMinor',amount,'share',
       case when (select sum(g.amount) from grouped_categories g)>0 then amount::numeric / (select sum(g.amount) from grouped_categories g) else 0 end)
       order by amount desc,category), '[]'::jsonb) from grouped_categories),
    (select coalesce(jsonb_agg(jsonb_build_object('key',lower(product_name)||'|'||lower(category),
       'name',product_name,'category',category,'amountMinor',amount,'quantity',qty)
       order by amount desc,product_name), '[]'::jsonb) from grouped_products),
    (select coalesce(jsonb_agg(jsonb_build_object('index',bucket,'amountMinor',amount)
      order by bucket),'[]'::jsonb) from (
        select
          case when p_period='all' then
            (extract(year from age(date_trunc('month',v_today::timestamp),
              date_trunc('month',purchased_at at time zone 'Asia/Manila')))*12
            + extract(month from age(date_trunc('month',v_today::timestamp),
              date_trunc('month',purchased_at at time zone 'Asia/Manila'))))::integer
          else ((purchased_at at time zone 'Asia/Manila')::date
            - (v_today+1-v_days)) / v_step end as bucket,
          sum(amount_minor)::bigint amount
          from chosen where amount_minor>0
          group by 1
      ) values_for_bucket
      where (p_period='all' and bucket between 0 and 5)
         or (p_period<>'all' and bucket between 0 and (v_days/v_step)-1))
  into v_total,v_count,v_categories,v_products,v_trend;

  if v_days is not null then
    select coalesce(sum(case when p_category is null then p.total_minor
      else coalesce((select sum(i.quantity::numeric*i.unit_price_minor)::bigint
        from public.purchase_items i
        where i.purchase_id=p.id and i.user_id=v_owner and i.category=p_category),0)
      end),0)::bigint
    into v_prev
    from public.purchases p
    where p.user_id=v_owner and (p_trip_id is null or p.trip_id=p_trip_id)
      and p.purchased_at>=v_prev_start and p.purchased_at<v_start;
  end if;
  return jsonb_build_object(
    'totalMinor',v_total,
    'previousMinor',v_prev,
    'checkoutCount',v_count,
    'averageCheckoutMinor',case when v_count>0 then round(v_total::numeric/v_count)::bigint else 0 end,
    'categories',v_categories,
    'products',v_products,
    'buckets',v_trend);
end;
$$;

-- One page of receipts only, with a stable cursor and bounded nested item data.
-- Supports both History (period='all') and an Insights category drill-down.
create or replace function public.list_purchase_receipts(
  p_trip_id uuid default null,
  p_period text default 'all',
  p_category text default null,
  p_before_at timestamptz default null,
  p_before_id uuid default null,
  p_limit integer default 10)
returns jsonb
language plpgsql stable security invoker set search_path = ''
as $$
declare
  v_owner uuid := auth.uid();
  v_today date := (now() at time zone 'Asia/Manila')::date;
  v_days integer;
  v_start timestamptz;
  v_end timestamptz;
  v_output jsonb;
begin
  if v_owner is null then raise exception 'Authentication is required' using errcode='28000'; end if;
  if p_limit is null or p_limit<1 or p_limit>50 then raise exception 'Invalid page size'; end if;
  if p_period not in ('7d','30d','90d','all') then raise exception 'Invalid period'; end if;
  if p_category is not null and length(p_category)>60 then raise exception 'Invalid category'; end if;
  if (p_before_at is null) <> (p_before_id is null) then raise exception 'Both cursor fields are required'; end if;
  if p_trip_id is not null and not exists (
    select 1 from public.shopping_trips t where t.id=p_trip_id and t.user_id=v_owner
  ) then raise exception 'Trip not found'; end if;
  v_days := case p_period when '7d' then 7 when '30d' then 30 when '90d' then 90 else null end;
  if v_days is not null then
    v_start := (v_today + 1 - v_days)::timestamp at time zone 'Asia/Manila';
    v_end := (v_today + 1)::timestamp at time zone 'Asia/Manila';
  end if;
  with page as materialized (
    select p.id,p.trip_id,p.purchased_at,p.total_minor,t.name
      from public.purchases p
      join public.shopping_trips t on t.id=p.trip_id and t.user_id=v_owner
      where p.user_id=v_owner and (p_trip_id is null or p.trip_id=p_trip_id)
        and (v_start is null or p.purchased_at>=v_start)
        and (v_end is null or p.purchased_at<v_end)
        and (p_before_at is null or (p.purchased_at,p.id)<(p_before_at,p_before_id))
        and (p_category is null or exists (
          select 1 from public.purchase_items i
          where i.purchase_id=p.id and i.user_id=v_owner and i.category=p_category))
      order by p.purchased_at desc,p.id desc
      limit p_limit
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'id',page.id,
    'tripId',page.trip_id,
    'tripName',page.name,
    'purchasedAt',page.purchased_at,
    'amountMinor',case when p_category is null then page.total_minor
      else coalesce(items.amount_minor,0) end,
    'matchedItems',coalesce(items.rows,'[]'::jsonb))
      order by page.purchased_at desc,page.id desc),'[]'::jsonb)
  into v_output
  from page
  left join lateral (
    select sum(i.unit_price_minor::numeric*i.quantity)::bigint amount_minor,
      jsonb_agg(jsonb_build_object(
        'id',i.id,'name',i.name,'category',i.category,'quantity',i.quantity,
        'unitPriceMinor',i.unit_price_minor,'imagePath',i.image_path)
      order by i.name) as rows
    from public.purchase_items i
    where i.purchase_id=page.id and i.user_id=v_owner
      and (p_category is null or i.category=p_category)
  ) items on true;
  return v_output;
end;
$$;

revoke all on function public.get_trip_spending_total(uuid) from public,anon;
revoke all on function public.list_trip_summaries(text,text,timestamptz,uuid,integer) from public,anon;
revoke all on function public.get_spending_overview(uuid,text,text) from public,anon;
revoke all on function public.list_purchase_receipts(uuid,text,text,timestamptz,uuid,integer) from public,anon;
grant execute on function public.get_trip_spending_total(uuid) to authenticated;
grant execute on function public.list_trip_summaries(text,text,timestamptz,uuid,integer) to authenticated;
grant execute on function public.get_spending_overview(uuid,text,text) to authenticated;
grant execute on function public.list_purchase_receipts(uuid,text,text,timestamptz,uuid,integer) to authenticated;
