-- Compatibility migration for an existing shop-mart Cloud database.
-- Preserves all carts, purchase snapshots, photos, and legacy trip IDs.
-- The existing 20261028094929 migration already added label, budget_minor,
-- request_key, purchase indexes and removed the one-purchase-per-trip constraint.
-- Old completed trips did not save their historic limits; backfill those from
-- their owner's existing overall budget as a legacy fallback.
alter table public.shopping_trips add column if not exists name text;
update public.shopping_trips
  set name = nullif(btrim(coalesce(label, store_name)), '')
  where name is null and coalesce(nullif(btrim(label), ''), nullif(btrim(store_name), '')) is not null;
update public.shopping_trips t
  set budget_minor = coalesce(
    (select b.amount_minor from public.budgets b
     where b.user_id = t.user_id and b.scope = 'overall'), 200000)
  where t.budget_minor is null;
alter table public.shopping_trips alter column budget_minor set not null;
alter table public.shopping_trips
  add constraint shopping_trips_name_length
  check (name is null or length(btrim(name)) between 1 and 80);

alter table public.profiles
  add column if not exists selected_trip_id uuid references public.shopping_trips(id) on delete set null;
update public.profiles p
  set selected_trip_id = (
    select t.id from public.shopping_trips t
    where t.user_id = p.id and t.status = 'active'
    order by t.created_at desc, t.id desc limit 1)
  where p.selected_trip_id is null;
-- The app can now maintain multiple ongoing trips for the same owner.
drop index if exists public.one_active_trip_per_user;
create index if not exists shopping_trips_owner_created_idx
  on public.shopping_trips(user_id, created_at desc);

create or replace function public.ensure_shopping_state()
returns uuid language plpgsql security definer set search_path = ''
as $$
declare v_user uuid := auth.uid(); v_trip uuid;
begin
  if v_user is null then
    raise exception 'Authentication is required' using errcode = '28000';
  end if;
  insert into public.profiles(id) values (v_user) on conflict do nothing;
  insert into public.budgets(user_id, scope, amount_minor)
    values (v_user, 'overall', 200000) on conflict (user_id, scope) do nothing;
  perform 1 from public.profiles where id = v_user for update;
  select t.id into v_trip
    from public.profiles p
    join public.shopping_trips t on t.id = p.selected_trip_id and t.user_id = p.id
    where p.id = v_user and t.status = 'active';
  if v_trip is null then
    select t.id into v_trip from public.shopping_trips t
      where t.user_id = v_user and t.status = 'active'
      order by t.created_at desc, t.id desc limit 1;
    update public.profiles set selected_trip_id = v_trip where id = v_user;
  end if;
  return v_trip;
end;
$$;

create or replace function public.create_shopping_trip(
  p_budget_minor bigint, p_name text default null)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare v_user uuid := auth.uid(); v_id uuid; v_name text := nullif(btrim(p_name), '');
begin
  if v_user is null then
    raise exception 'Authentication is required' using errcode = '28000';
  end if;
  if p_budget_minor is null or p_budget_minor <= 0 or p_budget_minor > 999999999999 then
    raise exception 'Enter a positive trip budget';
  end if;
  if v_name is not null and length(v_name) > 80 then
    raise exception 'Trip name is too long';
  end if;
  perform public.ensure_shopping_state();
  perform 1 from public.profiles where id = v_user for update;
  insert into public.shopping_trips(user_id, name, budget_minor)
    values (v_user, v_name, p_budget_minor) returning id into v_id;
  update public.profiles set selected_trip_id = v_id where id = v_user;
  return v_id;
end;
$$;

create or replace function public.select_shopping_trip(p_trip_id uuid)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare v_user uuid := auth.uid();
begin
  if v_user is null then
    raise exception 'Authentication is required' using errcode = '28000';
  end if;
  perform 1 from public.profiles where id = v_user for update;
  if not exists (select 1 from public.shopping_trips
    where id = p_trip_id and user_id = v_user and status = 'active') then
    raise exception 'Ongoing trip not found';
  end if;
  update public.profiles set selected_trip_id = p_trip_id where id = v_user;
  return p_trip_id;
end;
$$;

create or replace function public.update_shopping_trip(
  p_trip_id uuid, p_name text, p_budget_minor bigint)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_status text;
  v_old_budget bigint;
  v_name text := nullif(btrim(p_name), '');
begin
  if v_user is null then
    raise exception 'Authentication is required' using errcode = '28000';
  end if;
  if p_budget_minor is null or p_budget_minor <= 0 or p_budget_minor > 999999999999 then
    raise exception 'Enter a positive trip budget';
  end if;
  if v_name is not null and length(v_name) > 80 then
    raise exception 'Trip name is too long';
  end if;
  select status, budget_minor into v_status, v_old_budget
    from public.shopping_trips
    where id = p_trip_id and user_id = v_user for update;
  if not found then raise exception 'Trip not found'; end if;
  if v_status <> 'active' and p_budget_minor <> v_old_budget then
    raise exception 'Budgets for finished trips cannot be changed';
  end if;
  update public.shopping_trips set name = v_name, budget_minor = p_budget_minor
    where id = p_trip_id and user_id = v_user;
end;
$$;

create or replace function public.finish_shopping_trip(p_trip_id uuid)
returns void language plpgsql security definer set search_path = ''
as $$
declare v_user uuid := auth.uid();
begin
  if v_user is null then
    raise exception 'Authentication is required' using errcode = '28000';
  end if;
  perform 1 from public.profiles where id = v_user for update;
  update public.shopping_trips
    set status = 'completed', completed_at = now()
    where id = p_trip_id and user_id = v_user and status = 'active';
  if not found then raise exception 'Ongoing trip not found'; end if;
  update public.profiles set selected_trip_id = null
    where id = v_user and selected_trip_id = p_trip_id;
  -- Unpurchased cart items remain unspent and retained, not silently purchased.
end;
$$;

-- Keep the one-argument RPC used by the Expo client.
-- Trip row locks serialize simultaneous checkouts. A repeated request with an
-- empty cart returns its most recent checkout; a new cart makes a new purchase.
create or replace function public.checkout_trip(p_trip_id uuid)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_status text;
  v_purchase uuid;
  v_total bigint;
  v_count bigint;
begin
  if v_user is null then
    raise exception 'Authentication is required' using errcode = '28000';
  end if;
  select status into v_status from public.shopping_trips
    where id = p_trip_id and user_id = v_user for update;
  if not found or v_status <> 'active' then
    raise exception 'Ongoing trip not found';
  end if;
  select count(*), coalesce(sum(unit_price_minor::numeric * quantity),0)::bigint
    into v_count, v_total from public.cart_items
    where trip_id = p_trip_id and user_id = v_user;
  if v_count = 0 then
    select id into v_purchase from public.purchases
      where trip_id = p_trip_id and user_id = v_user
      order by purchased_at desc, id desc limit 1;
    if v_purchase is not null then return v_purchase; end if;
    raise exception 'Cannot checkout an empty cart';
  end if;
  insert into public.purchases(user_id, trip_id, total_minor)
    values (v_user, p_trip_id, v_total) returning id into v_purchase;
  insert into public.purchase_items
    (user_id, purchase_id, name, category, quantity, unit_price_minor, image_path)
    select v_user, v_purchase, name, category, quantity, unit_price_minor, image_path
    from public.cart_items where trip_id = p_trip_id and user_id = v_user;
  delete from public.cart_items where trip_id = p_trip_id and user_id = v_user;
  return v_purchase;
end;
$$;

-- All existing owner-scoped read policies remain enabled and unchanged.
-- These definer functions explicitly verify auth.uid and trip ownership.
revoke all on function public.ensure_shopping_state() from PUBLIC, anon;
revoke all on function public.checkout_trip(uuid) from PUBLIC, anon;
revoke all on function public.create_shopping_trip(bigint,text) from PUBLIC, anon;
revoke all on function public.select_shopping_trip(uuid) from PUBLIC, anon;
revoke all on function public.update_shopping_trip(uuid,text,bigint) from PUBLIC, anon;
revoke all on function public.finish_shopping_trip(uuid) from PUBLIC, anon;
grant execute on function public.ensure_shopping_state() to authenticated;
grant execute on function public.checkout_trip(uuid) to authenticated;
grant execute on function public.create_shopping_trip(bigint,text) to authenticated;
grant execute on function public.select_shopping_trip(uuid) to authenticated;
grant execute on function public.update_shopping_trip(uuid,text,bigint) to authenticated;
grant execute on function public.finish_shopping_trip(uuid) to authenticated;
