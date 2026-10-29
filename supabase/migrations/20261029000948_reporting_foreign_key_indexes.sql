-- Cover the two remaining foreign keys flagged by the Supabase performance advisor.
-- Parent trip deletion, RLS owner filtering, and cursor reads can use these.
create index if not exists profiles_selected_trip_id_idx
  on public.profiles(selected_trip_id) where selected_trip_id is not null;
create index if not exists purchases_trip_owner_cursor_idx
  on public.purchases(trip_id,user_id,purchased_at desc,id desc);
-- The newer index has the same trip prefix and additionally covers the
-- foreign key owner column and stable timestamp+id order.
drop index if exists public.purchases_trip_cursor_idx;
