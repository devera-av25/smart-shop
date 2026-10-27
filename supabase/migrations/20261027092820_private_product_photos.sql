-- Private, user-specific product photos persisted across cart and purchase history.
alter table public.cart_items add column if not exists image_path text;
alter table public.purchase_items add column if not exists image_path text;

alter table public.cart_items add constraint cart_photo_user_prefix
  check (image_path is null or (length(image_path) <= 300
    and split_part(image_path, '/', 1) = user_id::text));
alter table public.purchase_items add constraint purchase_photo_user_prefix
  check (image_path is null or (length(image_path) <= 300
    and split_part(image_path, '/', 1) = user_id::text));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('product-photos', 'product-photos', false, 5242880, array['image/jpeg'])
on conflict (id) do update set public = false,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create policy "smart_shop_photos_own_read" on storage.objects for select to authenticated
using (bucket_id = 'product-photos'
  and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "smart_shop_photos_own_upload" on storage.objects for insert to authenticated
with check (bucket_id = 'product-photos'
  and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "smart_shop_photos_own_delete" on storage.objects for delete to authenticated
using (bucket_id = 'product-photos'
  and (storage.foldername(name))[1] = (select auth.uid())::text);

-- Checkout is idempotent and includes image paths in immutable purchase snapshots.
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
    (user_id, purchase_id, name, category, quantity, unit_price_minor, image_path)
  select v_user, v_purchase, name, category, quantity, unit_price_minor, image_path
    from public.cart_items where trip_id = p_trip_id and user_id = v_user;

  update public.shopping_trips set status = 'completed', completed_at = now()
    where id = p_trip_id and user_id = v_user;

  return v_purchase;
end;
$$;


