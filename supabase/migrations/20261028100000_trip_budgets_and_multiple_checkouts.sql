-- Trip-specific budgets and multiple checkouts per trip.
-- Existing purchases and carts are preserved; old budget amounts seed existing trips.
alter table public.shopping_trips add column name text;
alter table public.shopping_trips add column budget_minor bigint;
update public.shopping_trips t
set budget_minor = coalesce(
  (select b.amount_minor from public.budgets b where b.user_id = t.user_id and b.scope = 'overall'),
  200000
), name = nullif(trim(t.store_name), '')
where t.budget_minor is null;
alter table public.shopping_trips alter column budget_minor set not null;
alter table public.shopping_trips add constraint shopping_trips_budget_positive check (budget_minor > 0 and budget_minor <= 999999999999);
alter table public.shopping_trips add constraint shopping_trips_name_length check (name is null or length(trim(name)) between 1 and 80);

alter table public.profiles add column selected_trip_id uuid references public.shopping_trips(id) on delete set null;
update public.profiles p set selected_trip_id = (
  select t.id from public.shopping_trips t where t.user_id = p.id and t.status = 'active'
  order by t.created_at desc limit 1
);
drop index public.one_active_trip_per_user;
alter table public.purchases drop constraint purchases_trip_id_key;
create index if not exists shopping_trips_owner_created_idx on public.shopping_trips(user_id, created_at desc);
create index if not exists purchases_trip_date_idx on public.purchases(trip_id, purchased_at desc);

-- The active selection is independent of the number of ongoing trips.
-- New accounts must explicitly create a trip with a positive budget.
create or replace function public.ensure_shopping_state()
returns uuid language plpgsql security definer set search_path = ''
as $$
declare v_user uuid := auth.uid(); v_trip uuid;
begin
  if v_user is null then raise exception 'Authentication is required' using errcode = '28000'; end if;
  insert into public.profiles(id) values (v_user) on conflict do nothing;
  insert into public.budgets(user_id, scope, amount_minor) values (v_user, 'overall', 200000)
    on conflict (user_id, scope) do nothing;

  select t.id into v_trip from public.profiles p
    join public.shopping_trips t on t.id = p.selected_trip_id and t.user_id = p.id
    where p.id = v_user and t.status = 'active';
  if v_trip is null then
    update public.profiles set selected_trip_id = null where id = v_user and selected_trip_id is not null;
  end if;
  return v_trip;
end;
$$;

create function public.create_shopping_trip(p_budget_minor bigint, p_name text default null)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare v_user uuid := auth.uid(); v_id uuid; v_name text := nullif(trim(p_name), '');
begin
  if v_user is null then raise exception 'Authentication is required' using errcode = '28000'; end if;
  if p_budget_minor is null or p_budget_minor <= 0 or p_budget_minor > 999999999999 then
    raise exception 'Enter a positive trip budget';
  end if;
  if v_name is not null and length(v_name) > 80 then raise exception 'Trip name is too long'; end if;
  perform public.ensure_shopping_state();
  perform 1 from public.profiles where id = v_user for update;
  insert into public.shopping_trips(user_id, name, budget_minor)
    values (v_user, v_name, p_budget_minor) returning id into v_id;
  update public.profiles set selected_trip_id = v_id where id = v_user;
  return v_id;
end;
$$;

create function public.select_shopping_trip(p_trip_id uuid)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare v_user uuid := auth.uid();
begin
  if v_user is null then raise exception 'Authentication is required' using errcode = '28000'; end if;
  perform 1 from public.profiles where id = v_user for update;
  if not exists (select 1 from public.shopping_trips
    where id = p_trip_id and user_id = v_user and status = 'active') then
    raise exception 'Ongoing trip not found';
  end if;
  update public.profiles set selected_trip_id = p_trip_id where id = v_user;
  return p_trip_id;
end;
$$;

create function public.update_shopping_trip(p_trip_id uuid, p_name text, p_budget_minor bigint)
returns void language plpgsql security definer set search_path = ''
as $$
declare v_user uuid := auth.uid(); v_status text; v_old_budget bigint; v_name text := nullif(trim(p_name), '');
begin
  if v_user is null then raise exception 'Authentication is required' using errcode = '28000'; end if;
  if p_budget_minor is null or p_budget_minor <= 0 or p_budget_minor > 999999999999 then
    raise exception 'Enter a positive trip budget';
  end if;
  if v_name is not null and length(v_name) > 80 then raise exception 'Trip name is too long'; end if;
  select status, budget_minor into v_status, v_old_budget from public.shopping_trips
    where id = p_trip_id and user_id = v_user for update;
  if not found then raise exception 'Trip not found'; end if;
  if v_status <> 'active' and p_budget_minor <> v_old_budget then
    raise exception 'Budgets for finished trips cannot be changed';
  end if;
  update public.shopping_trips set name = v_name, budget_minor = p_budget_minor
    where id = p_trip_id and user_id = v_user;
end;
$$;

create function public.finish_shopping_trip(p_trip_id uuid)
returns void language plpgsql security definer set search_path = ''
as $$
declare v_user uuid := auth.uid();
begin
  if v_user is null then raise exception 'Authentication is required' using errcode = '28000'; end if;
  perform 1 from public.profiles where id = v_user for update;
  update public.shopping_trips set status = 'completed', completed_at = now()
    where id = p_trip_id and user_id = v_user and status = 'active';
  if not found then raise exception 'Ongoing trip not found'; end if;
  update public.profiles set selected_trip_id = null where id = v_user and selected_trip_id = p_trip_id;
  -- Unpurchased cart estimates remain stored but are not counted as purchases.
end;
$$;

-- Each checkout creates a new immutable purchase snapshot and clears only that trip's cart.
-- Locking the trip serializes concurrent checkouts; an empty retry returns the latest purchase.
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
  if v_user is null then raise exception 'Authentication is required' using errcode = '28000'; end if;
  select status into v_status from public.shopping_trips
    where id = p_trip_id and user_id = v_user for update;
  if not found or v_status <> 'active' then raise exception 'Ongoing trip not found'; end if;
  select count(*), coalesce(sum(unit_price_minor::numeric * quantity), 0)::bigint
    into v_count, v_total from public.cart_items
    where trip_id = p_trip_id and user_id = v_user;
  if v_count = 0 then
    select id into v_purchase from public.purchases
      where trip_id = p_trip_id and user_id = v_user
      order by purchased_at desc, id desc limit 1;
    if v_purchase is not null then return v_purchase; end if;
    raise exception 'Cannot checkout an empty cart';
  end if;
  insert into public.purchases (user_id, trip_id, total_minor)
    values (v_user, p_trip_id, v_total) returning id into v_purchase;
  insert into public.purchase_items
    (user_id, purchase_id, name, category, quantity, unit_price_minor, image_path)
    select v_user, v_purchase, name, category, quantity, unit_price_minor, image_path
      from public.cart_items where trip_id = p_trip_id and user_id = v_user;
  delete from public.cart_items where trip_id = p_trip_id and user_id = v_user;
  return v_purchase;
end;
$$;

revoke all on function public.create_shopping_trip(bigint, text) from public, anon;
revoke all on function public.select_shopping_trip(uuid) from public, anon;
revoke all on function public.update_shopping_trip(uuid, text, bigint) from public, anon;
revoke all on function public.finish_shopping_trip(uuid) from public, anon;
grant execute on function public.create_shopping_trip(bigint, text) to authenticated;
grant execute on function public.select_shopping_trip(uuid) to authenticated;
grant execute on function public.update_shopping_trip(uuid, text, bigint) to authenticated;
grant execute on function public.finish_shopping_trip(uuid) to authenticated;
