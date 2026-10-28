-- Trip-scoped spending plans, multiple store checkouts per trip.
-- Backward compatible with checkout_trip(uuid) used by older installed clients.
-- IMPORTANT: Do not invent budgets for historical completed trips.
alter table public.shopping_trips
  add column if not exists label text,
  add column if not exists budget_minor bigint;
alter table public.shopping_trips
  add constraint shopping_trips_label_length check
    (label is null or length(btrim(label)) between 1 and 80),
  add constraint shopping_trips_budget_range check
    (budget_minor is null or (budget_minor > 0 and budget_minor <= 999999999999));

-- Only the currently open trip gets the former lifetime budget. Previous
-- completed trips had no historical budget snapshot to reconstruct reliably.
update public.shopping_trips t
set budget_minor = b.amount_minor
from public.budgets b
where t.user_id=b.user_id and t.status='active'
  and b.scope='overall' and t.budget_minor is null;

-- A trip may include several paid checkouts at separate stores. Older
-- checkout_trip(uuid) continues to close a trip and remains idempotent.
alter table public.purchases drop constraint if exists purchases_trip_id_key;
alter table public.purchases add column if not exists request_key uuid;
create unique index if not exists purchase_checkout_request_unique
  on public.purchases(user_id, request_key) where request_key is not null;
create index if not exists purchases_trip_date_idx
  on public.purchases(trip_id, purchased_at desc);
create index if not exists trips_owner_date_idx
  on public.shopping_trips(user_id, created_at desc);

-- Account owners may edit only their currently active trip's label and budget.
-- Starting/closing trips is server-only through a user-authenticated function.
grant update(label,budget_minor) on public.shopping_trips to authenticated;
create policy "trips_own_update_active_plan" on public.shopping_trips
  for update to authenticated
  using (user_id=(select auth.uid()) and status='active')
  with check (user_id=(select auth.uid()) and status='active');

create or replace function public.checkout_trip_batch(p_trip_id uuid, p_request_key uuid)
returns uuid language plpgsql security definer set search_path=''
as $$
declare
  v_user uuid := auth.uid();
  v_status text;
  v_purchase uuid;
  v_total bigint;
begin
  if v_user is null then raise exception 'Authentication required'; end if;
  if p_request_key is null then raise exception 'Missing checkout request key'; end if;
  -- Serialize all checkouts/new-trip actions for the same shopping trip.
  select status into v_status from public.shopping_trips
    where id=p_trip_id and user_id=v_user for update;
  if not found then raise exception 'Shopping trip not found'; end if;

  select id into v_purchase from public.purchases
    where user_id=v_user and request_key=p_request_key;
  if found then return v_purchase; end if;
  if v_status <> 'active' then
    raise exception 'This shopping trip is no longer active';
  end if;

  select sum(unit_price_minor::numeric * quantity)::bigint into v_total
    from public.cart_items where trip_id=p_trip_id and user_id=v_user;
  if v_total is null or v_total <= 0 then
    raise exception 'Cannot checkout an empty cart';
  end if;

  insert into public.purchases(user_id,trip_id,total_minor,request_key)
    values(v_user,p_trip_id,v_total,p_request_key) returning id into v_purchase;
  insert into public.purchase_items
    (user_id,purchase_id,name,category,quantity,unit_price_minor,image_path)
  select v_user,v_purchase,name,category,quantity,unit_price_minor,image_path
    from public.cart_items where trip_id=p_trip_id and user_id=v_user;
  delete from public.cart_items where trip_id=p_trip_id and user_id=v_user;
  -- Keep shopping_trips.status='active' so the next store shares the budget.
  return v_purchase;
end; $$;

-- A new trip never silently destroys an unsaved cart. Closing the old trip
-- freezes its budget and all associated receipts for later Insights.
create or replace function public.start_new_shopping_trip(
  p_label text default null, p_budget_minor bigint default null
) returns uuid language plpgsql security definer set search_path=''
as $$
declare
  v_user uuid := auth.uid();
  v_old uuid;
  v_new uuid;
  v_label text := nullif(btrim(p_label),'');
begin
  if v_user is null then raise exception 'Authentication required'; end if;
  if v_label is not null and length(v_label)>80 then
    raise exception 'Trip name is too long';
  end if;
  if p_budget_minor is not null and
    (p_budget_minor <= 0 or p_budget_minor > 999999999999) then
    raise exception 'Enter a positive trip budget';
  end if;
  -- Per-user advisory lock also covers a concurrent new-trip attempt.
  perform pg_advisory_xact_lock(hashtextextended(v_user::text,20261028));
  select id into v_old from public.shopping_trips
    where user_id=v_user and status='active' for update;
  if v_old is not null then
    if exists (select 1 from public.cart_items
               where user_id=v_user and trip_id=v_old) then
      raise exception 'Checkout or remove current cart items before starting a new trip';
    end if;
    update public.shopping_trips set status='completed', completed_at=now()
      where id=v_old and user_id=v_user;
  end if;
  insert into public.shopping_trips(user_id,label,budget_minor)
    values(v_user,v_label,p_budget_minor) returning id into v_new;
  return v_new;
end; $$;

revoke all on function public.checkout_trip_batch(uuid,uuid) from public,anon;
revoke all on function public.start_new_shopping_trip(text,bigint) from public,anon;
grant execute on function public.checkout_trip_batch(uuid,uuid) to authenticated;
grant execute on function public.start_new_shopping_trip(text,bigint) to authenticated;

-- Existing owner-select RLS policies on shopping_trips and purchases apply.
-- A grant for a budget is scoped to an existing active user-owned trip only.
