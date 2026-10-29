-- Smart Shop milestone 1: user-owned shopping data and atomic checkout.
-- Run in the Supabase SQL Editor or apply as a migration. No local Docker required.
create extension if not exists pgcrypto;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  currency_code text not null default 'PHP' check (currency_code ~ '^[A-Z]{3}$'),
  timezone text not null default 'Asia/Manila',
  created_at timestamptz not null default now()
);

create table public.budgets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  scope text not null default 'overall' check (scope = 'overall'),
  amount_minor bigint not null default 200000 check (amount_minor > 0 and amount_minor <= 999999999999),
  created_at timestamptz not null default now(),
  unique (user_id, scope)
);

create table public.shopping_trips (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  store_name text,
  status text not null default 'active' check (status in ('active', 'completed', 'cancelled')),
  created_at timestamptz not null default now(),
  completed_at timestamptz,
  unique (id, user_id)
);
create unique index one_active_trip_per_user on public.shopping_trips(user_id) where status = 'active';

create table public.cart_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  trip_id uuid not null,
  name text not null check (length(trim(name)) between 1 and 100),
  category text not null default 'Other' check (length(trim(category)) between 1 and 60),
  unit_price_minor bigint not null check (unit_price_minor > 0 and unit_price_minor <= 999999999999),
  quantity integer not null default 1 check (quantity between 1 and 999),
  created_at timestamptz not null default now(),
  foreign key (trip_id, user_id) references public.shopping_trips(id, user_id) on delete cascade
);
create index cart_items_trip_idx on public.cart_items(trip_id);

create table public.purchases (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  trip_id uuid not null unique,
  total_minor bigint not null check (total_minor > 0),
  purchased_at timestamptz not null default now(),
  unique (id, user_id),
  foreign key (trip_id, user_id) references public.shopping_trips(id, user_id)
);
create index purchases_user_date_idx on public.purchases(user_id, purchased_at desc);

create table public.purchase_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  purchase_id uuid not null,
  name text not null,
  category text not null,
  quantity integer not null check (quantity > 0),
  unit_price_minor bigint not null check (unit_price_minor > 0),
  foreign key (purchase_id, user_id) references public.purchases(id, user_id) on delete cascade
);
create index purchase_items_purchase_idx on public.purchase_items(purchase_id);

-- Explicit grants and policies, so public Data API access is never assumed safe.
alter table public.profiles enable row level security;
alter table public.budgets enable row level security;
alter table public.shopping_trips enable row level security;
alter table public.cart_items enable row level security;
alter table public.purchases enable row level security;
alter table public.purchase_items enable row level security;

revoke all on public.profiles, public.budgets, public.shopping_trips,
  public.cart_items, public.purchases, public.purchase_items from anon, authenticated;
grant select on public.profiles, public.budgets, public.shopping_trips,
  public.cart_items, public.purchases, public.purchase_items to authenticated;
grant update(amount_minor) on public.budgets to authenticated;
grant insert, update(quantity), delete on public.cart_items to authenticated;

create policy "profiles_own_read" on public.profiles for select to authenticated
  using (id = (select auth.uid()));
create policy "budgets_own_read" on public.budgets for select to authenticated
  using (user_id = (select auth.uid()));
create policy "budgets_own_update" on public.budgets for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "trips_own_read" on public.shopping_trips for select to authenticated
  using (user_id = (select auth.uid()));
create policy "cart_own_read" on public.cart_items for select to authenticated
  using (user_id = (select auth.uid()));
create policy "cart_own_insert_active" on public.cart_items for insert to authenticated
  with check (
    user_id = (select auth.uid()) and exists (
      select 1 from public.shopping_trips t
      where t.id = trip_id and t.user_id = (select auth.uid()) and t.status = 'active'
    )
  );
create policy "cart_own_update_active" on public.cart_items for update to authenticated
  using (
    user_id = (select auth.uid()) and exists (
      select 1 from public.shopping_trips t
      where t.id = trip_id and t.user_id = (select auth.uid()) and t.status = 'active'
    )
  )
  with check (
    user_id = (select auth.uid()) and exists (
      select 1 from public.shopping_trips t
      where t.id = trip_id and t.user_id = (select auth.uid()) and t.status = 'active'
    )
  );
create policy "cart_own_delete_active" on public.cart_items for delete to authenticated
  using (
    user_id = (select auth.uid()) and exists (
      select 1 from public.shopping_trips t
      where t.id = trip_id and t.user_id = (select auth.uid()) and t.status = 'active'
    )
  );
create policy "purchases_own_read" on public.purchases for select to authenticated
  using (user_id = (select auth.uid()));
create policy "purchase_items_own_read" on public.purchase_items for select to authenticated
  using (user_id = (select auth.uid()));

-- Bootstrap profile, default budget and single active trip for the caller.
create or replace function public.ensure_shopping_state()
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_trip uuid;
begin
  if v_user is null then
    raise exception 'Authentication is required' using errcode = '28000';
  end if;

  insert into public.profiles(id) values (v_user) on conflict do nothing;
  insert into public.budgets(user_id, scope, amount_minor)
    values (v_user, 'overall', 200000)
    on conflict (user_id, scope) do nothing;

  select id into v_trip from public.shopping_trips
    where user_id = v_user and status = 'active'
    order by created_at desc limit 1;

  if v_trip is null then
    begin
      insert into public.shopping_trips(user_id) values (v_user) returning id into v_trip;
    exception when unique_violation then
      select id into v_trip from public.shopping_trips
      where user_id = v_user and status = 'active' limit 1;
    end;
  end if;
  return v_trip;
end;
$$;

-- Transactions and snapshots are created together; repeat requests for
-- the same trip id safely return the existing purchase.
create or replace function public.checkout_trip(p_trip_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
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
  if not found then
    raise exception 'Shopping trip does not exist';
  end if;
  if v_status = 'completed' then
    select id into v_purchase from public.purchases
      where trip_id = p_trip_id and user_id = v_user;
    if v_purchase is null then
      raise exception 'Completed trip is missing its purchase';
    end if;
    return v_purchase;
  end if;
  if v_status <> 'active' then
    raise exception 'Only an active shopping trip can be checked out';
  end if;

  select count(*), coalesce(sum(unit_price_minor::numeric * quantity), 0)::bigint
    into v_count, v_total from public.cart_items
    where trip_id = p_trip_id and user_id = v_user;
  if v_count = 0 then
    raise exception 'Cannot checkout an empty cart';
  end if;

  insert into public.purchases (user_id, trip_id, total_minor)
    values (v_user, p_trip_id, v_total) returning id into v_purchase;

  insert into public.purchase_items
    (user_id, purchase_id, name, category, quantity, unit_price_minor)
  select v_user, v_purchase, name, category, quantity, unit_price_minor
    from public.cart_items where trip_id = p_trip_id and user_id = v_user;

  update public.shopping_trips set status = 'completed', completed_at = now()
    where id = p_trip_id and user_id = v_user;

  return v_purchase;
end;
$$;

revoke all on function public.ensure_shopping_state() from public, anon;
revoke all on function public.checkout_trip(uuid) from public, anon;
grant execute on function public.ensure_shopping_state() to authenticated;
grant execute on function public.checkout_trip(uuid) to authenticated;
