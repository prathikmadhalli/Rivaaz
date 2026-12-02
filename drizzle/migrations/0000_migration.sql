-- ===== Enums (safe creation) =====
do $$ begin
  create type public.app_role as enum ('admin', 'customer');
exception when duplicate_object then null;
end $$;

do $$ begin
  create type public.saree_category as enum ('normal', 'premium');
exception when duplicate_object then null;
end $$;

do $$ begin
  create type public.payment_method as enum ('upi', 'card', 'netbanking', 'wallet', 'cod');
exception when duplicate_object then null;
end $$;

do $$ begin
  create type public.payment_status as enum ('pending', 'paid', 'failed', 'cod_pending');
exception when duplicate_object then null;
end $$;

do $$ begin
  create type public.order_status as enum ('processing', 'shipped', 'delivered', 'cancelled');
exception when duplicate_object then null;
end $$;

-- ===== Roles (separate table: nobody can self-escalate) =====
create table if not exists public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  role public.app_role not null,
  unique (user_id, role)
);
grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;
drop policy if exists "Users read own roles" on public.user_roles;
create policy "Users read own roles" on public.user_roles for select to authenticated using (auth.uid() = user_id);

create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
$$;

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select auth.uid() is not null and public.has_role(auth.uid(), 'admin')
$$;

-- ===== Profiles =====
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text check (char_length(full_name) <= 120),
  phone text check (char_length(phone) <= 20),
  created_at timestamptz not null default now()
);
grant select, update on public.profiles to authenticated;
grant all on public.profiles to service_role;
alter table public.profiles enable row level security;
drop policy if exists "Users read own profile" on public.profiles;
create policy "Users read own profile" on public.profiles for select to authenticated using (auth.uid() = id or public.is_admin());
drop policy if exists "Users update own profile" on public.profiles;
create policy "Users update own profile" on public.profiles for update to authenticated using (auth.uid() = id) with check (auth.uid() = id);

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, left(coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', ''), 120))
  on conflict (id) do nothing;
  insert into public.user_roles (user_id, role) values (new.id, 'customer') on conflict do nothing;
  return new;
end;
$$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

-- ===== Products =====
create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 140),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  description text not null default '',
  category public.saree_category not null,
  fabric_type text not null default '',
  weave_technique text not null default '',
  weave_origin text not null default '',
  dimensions text not null default '5.5 m length x 1.15 m width',
  blouse_details text not null default '',
  weight_feel text not null default '',
  care_instructions jsonb not null default '{"wash":"","iron":"","storage":""}'::jsonb,
  price_inr integer not null check (price_inr > 0),
  stock_count integer not null default 0 check (stock_count >= 0),
  cod_available boolean not null default true,
  images text[] not null default '{}',
  zari_detail_image text,
  craft_hours integer check (craft_hours >= 0),
  silk_mark boolean not null default false,
  avg_rating numeric(2,1) not null default 0,
  review_count integer not null default 0,
  is_featured boolean not null default false,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);
grant select on public.products to anon, authenticated;
grant insert, update, delete on public.products to authenticated;
grant all on public.products to service_role;
alter table public.products enable row level security;
drop policy if exists "Public reads active products" on public.products;
create policy "Public reads active products" on public.products for select to anon, authenticated using (is_active or public.is_admin());
drop policy if exists "Admins insert products" on public.products;
create policy "Admins insert products" on public.products for insert to authenticated with check (public.is_admin());
drop policy if exists "Admins update products" on public.products;
create policy "Admins update products" on public.products for update to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "Admins delete products" on public.products;
create policy "Admins delete products" on public.products for delete to authenticated using (public.is_admin());

-- ===== Coupons (admin managed; checked via function) =====
create table if not exists public.coupons (
  code text primary key check (code = upper(code) and char_length(code) between 3 and 24),
  percent_off integer not null check (percent_off between 1 and 90),
  min_subtotal integer not null default 0 check (min_subtotal >= 0),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);
grant select, insert, update, delete on public.coupons to authenticated;
grant all on public.coupons to service_role;
alter table public.coupons enable row level security;
drop policy if exists "Admins manage coupons" on public.coupons;
create policy "Admins manage coupons" on public.coupons for all to authenticated using (public.is_admin()) with check (public.is_admin());

create or replace function public.check_coupon(_code text)
returns table (code text, percent_off integer, min_subtotal integer)
language sql stable security definer set search_path = public as $$
  select c.code, c.percent_off, c.min_subtotal from public.coupons c
  where c.code = upper(trim(_code)) and c.is_active
$$;
grant execute on function public.check_coupon(text) to anon, authenticated;

-- ===== Cart =====
create table if not exists public.cart_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  product_id uuid not null references public.products(id) on delete cascade,
  quantity integer not null check (quantity > 0 and quantity <= 10),
  created_at timestamptz not null default now(),
  unique (user_id, product_id)
);
grant select, insert, update, delete on public.cart_items to authenticated;
grant all on public.cart_items to service_role;
alter table public.cart_items enable row level security;
drop policy if exists "Users manage own cart" on public.cart_items;
create policy "Users manage own cart" on public.cart_items for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ===== Orders =====
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number text not null unique,
  user_id uuid not null,
  customer_name text not null,
  customer_phone text not null,
  customer_email text,
  shipping_address jsonb not null,
  subtotal integer not null check (subtotal >= 0),
  discount integer not null default 0 check (discount >= 0),
  shipping_fee integer not null default 0 check (shipping_fee >= 0),
  total_amount integer not null check (total_amount >= 0),
  coupon_code text,
  payment_method public.payment_method not null,
  payment_status public.payment_status not null default 'pending',
  order_status public.order_status not null default 'processing',
  payment_gateway_id text,
  gateway_order_id text unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists orders_user_idx on public.orders (user_id, created_at desc);
grant select, update on public.orders to authenticated;
grant all on public.orders to service_role;
alter table public.orders enable row level security;
drop policy if exists "Users read own orders" on public.orders;
create policy "Users read own orders" on public.orders for select to authenticated using (auth.uid() = user_id or public.is_admin());
drop policy if exists "Admins update orders" on public.orders;
create policy "Admins update orders" on public.orders for update to authenticated using (public.is_admin()) with check (public.is_admin());

create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  product_title text not null,
  product_image text,
  quantity integer not null check (quantity > 0),
  unit_price integer not null check (unit_price >= 0)
);
create index if not exists order_items_order_idx on public.order_items (order_id);
grant select on public.order_items to authenticated;
grant all on public.order_items to service_role;
alter table public.order_items enable row level security;
drop policy if exists "Users read own order items" on public.order_items;
create policy "Users read own order items" on public.order_items for select to authenticated using (
  exists (select 1 from public.orders o where o.id = order_id and (o.user_id = auth.uid() or public.is_admin()))
);

create or replace function public.touch_updated_at()
returns trigger language plpgsql set search_path = public as $$
begin new.updated_at = now(); return new; end; $$;
drop trigger if exists orders_touch on public.orders;
create trigger orders_touch before update on public.orders for each row execute function public.touch_updated_at();

-- Restore stock when an order is cancelled (by admin or failed payment)
create or replace function public.restore_stock_on_cancel()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.order_status = 'cancelled' and old.order_status <> 'cancelled' then
    update public.products p set stock_count = p.stock_count + oi.quantity
    from public.order_items oi where oi.order_id = new.id and oi.product_id = p.id;
  end if;
  return new;
end; $$;
drop trigger if exists orders_restore_stock on public.orders;
create trigger orders_restore_stock after update of order_status on public.orders for each row execute function public.restore_stock_on_cancel();

-- ===== Reviews =====
create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  user_id uuid not null,
  order_id uuid not null references public.orders(id) on delete cascade,
  reviewer_name text not null default 'Customer',
  rating integer not null check (rating between 1 and 5),
  title text not null check (char_length(title) between 1 and 120),
  comment text not null check (char_length(comment) between 1 and 2000),
  review_image text,
  is_verified_purchase boolean not null default false,
  is_approved boolean not null default true,
  created_at timestamptz not null default now(),
  unique (user_id, product_id)
);
create index if not exists reviews_product_idx on public.reviews (product_id, created_at desc);
grant select on public.reviews to anon, authenticated;
grant insert, update, delete on public.reviews to authenticated;
grant all on public.reviews to service_role;
alter table public.reviews enable row level security;

create or replace function public.has_delivered_purchase(_user_id uuid, _product_id uuid, _order_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.orders o join public.order_items oi on oi.order_id = o.id
    where o.id = _order_id and o.user_id = _user_id and o.order_status = 'delivered' and oi.product_id = _product_id
  )
$$;

create or replace function public.my_reviewable_order(_product_id uuid)
returns uuid language sql stable security definer set search_path = public as $$
  select o.id from public.orders o join public.order_items oi on oi.order_id = o.id
  where o.user_id = auth.uid() and o.order_status = 'delivered' and oi.product_id = _product_id
    and not exists (select 1 from public.reviews r where r.user_id = auth.uid() and r.product_id = _product_id)
  order by o.created_at desc limit 1
$$;
grant execute on function public.my_reviewable_order(uuid) to authenticated;

drop policy if exists "Public reads approved reviews" on public.reviews;
create policy "Public reads approved reviews" on public.reviews for select to anon, authenticated using (is_approved or user_id = auth.uid() or public.is_admin());
drop policy if exists "Verified buyers insert reviews" on public.reviews;
create policy "Verified buyers insert reviews" on public.reviews for insert to authenticated with check (
  auth.uid() = user_id and public.has_delivered_purchase(auth.uid(), product_id, order_id)
);
drop policy if exists "Admins moderate reviews" on public.reviews;
create policy "Admins moderate reviews" on public.reviews for update to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "Admins or authors delete reviews" on public.reviews;
create policy "Admins or authors delete reviews" on public.reviews for delete to authenticated using (public.is_admin() or user_id = auth.uid());

create or replace function public.prepare_review()
returns trigger language plpgsql security definer set search_path = public as $$
declare _name text;
begin
  if not public.has_delivered_purchase(new.user_id, new.product_id, new.order_id) then
    raise exception 'REVIEW_NOT_ALLOWED: only buyers with a delivered order can review';
  end if;
  select nullif(trim(full_name), '') into _name from public.profiles where id = new.user_id;
  new.reviewer_name := coalesce(split_part(_name, ' ', 1) || coalesce(' ' || left(nullif(split_part(_name, ' ', 2), ''), 1) || '.', ''), 'Verified Buyer');
  new.title := regexp_replace(new.title, '<[^>]*>', '', 'g');
  new.comment := regexp_replace(new.comment, '<[^>]*>', '', 'g');
  new.is_verified_purchase := true;
  new.is_approved := true;
  new.created_at := now();
  return new;
end; $$;
drop trigger if exists reviews_prepare on public.reviews;
create trigger reviews_prepare before insert on public.reviews for each row execute function public.prepare_review();

create or replace function public.refresh_product_rating()
returns trigger language plpgsql security definer set search_path = public as $$
declare _pid uuid := coalesce(new.product_id, old.product_id);
begin
  update public.products p set
    avg_rating = coalesce((select round(avg(rating)::numeric, 1) from public.reviews where product_id = _pid and is_approved), 0),
    review_count = (select count(*) from public.reviews where product_id = _pid and is_approved)
  where p.id = _pid;
  return null;
end; $$;
drop trigger if exists reviews_refresh_rating on public.reviews;
create trigger reviews_refresh_rating after insert or update or delete on public.reviews for each row execute function public.refresh_product_rating();

-- ===== Atomic, server-priced order placement (service role only) =====
create or replace function public.place_order(
  _user_id uuid, _items jsonb, _customer jsonb, _shipping jsonb, _payment_method public.payment_method, _coupon text
) returns public.orders
language plpgsql security definer set search_path = public as $$
declare
  _row record;
  _p public.products%rowtype;
  _subtotal integer := 0;
  _discount integer := 0;
  _fee integer := 0;
  _total integer;
  _all_cod boolean := true;
  _intl boolean;
  _c record;
  _order public.orders%rowtype;
  _recent integer;
begin
  if _items is null or jsonb_typeof(_items) <> 'array' or jsonb_array_length(_items) = 0 or jsonb_array_length(_items) > 20 then
    raise exception 'INVALID_ITEMS';
  end if;

  -- release stale unpaid online orders (frees reserved stock)
  update public.orders set order_status = 'cancelled', payment_status = 'failed'
  where payment_status = 'pending' and order_status = 'processing' and created_at < now() - interval '45 minutes';

  select count(*) into _recent from public.orders where user_id = _user_id and created_at > now() - interval '10 minutes';
  if _recent >= 5 then raise exception 'RATE_LIMITED'; end if;

  for _row in
    select (value->>'product_id')::uuid as pid, sum((value->>'quantity')::integer) as qty
    from jsonb_array_elements(_items) group by 1 order by 1
  loop
    if _row.qty is null or _row.qty < 1 or _row.qty > 10 then raise exception 'INVALID_QUANTITY'; end if;
    select * into _p from public.products where id = _row.pid for update;
    if not found or not _p.is_active then raise exception 'PRODUCT_UNAVAILABLE'; end if;
    if _p.stock_count < _row.qty then raise exception 'OUT_OF_STOCK:%', _p.title; end if;
    _subtotal := _subtotal + _p.price_inr * _row.qty;
    if not _p.cod_available then _all_cod := false; end if;
  end loop;

  if _coupon is not null and trim(_coupon) <> '' then
    select * into _c from public.coupons where code = upper(trim(_coupon)) and is_active;
    if not found then raise exception 'INVALID_COUPON'; end if;
    if _subtotal < _c.min_subtotal then raise exception 'COUPON_MINIMUM'; end if;
    _discount := floor(_subtotal * _c.percent_off / 100.0);
  end if;

  _intl := upper(coalesce(_shipping->>'country', 'IN')) <> 'IN';
  if _intl then _fee := 2500;
  elsif (_subtotal - _discount) >= 5000 then _fee := 0;
  else _fee := 150;
  end if;
  _total := _subtotal - _discount + _fee;

  if _payment_method = 'cod' and (_intl or not _all_cod or _total > 25000) then
    raise exception 'COD_NOT_ALLOWED';
  end if;

  insert into public.orders (order_number, user_id, customer_name, customer_phone, customer_email, shipping_address,
    subtotal, discount, shipping_fee, total_amount, coupon_code, payment_method, payment_status)
  values (
    'RW' || to_char(now(), 'YYMMDD') || '-' || upper(substr(md5(gen_random_uuid()::text), 1, 5)),
    _user_id, _customer->>'name', _customer->>'phone', _customer->>'email', _shipping,
    _subtotal, _discount, _fee, _total, nullif(upper(trim(coalesce(_coupon, ''))), ''), _payment_method,
    case when _payment_method = 'cod' then 'cod_pending'::public.payment_status else 'pending'::public.payment_status end
  ) returning * into _order;

  for _row in
    select (value->>'product_id')::uuid as pid, sum((value->>'quantity')::integer) as qty
    from jsonb_array_elements(_items) group by 1 order by 1
  loop
    select * into _p from public.products where id = _row.pid;
    insert into public.order_items (order_id, product_id, product_title, product_image, quantity, unit_price)
    values (_order.id, _p.id, _p.title, _p.images[1], _row.qty, _p.price_inr);
    update public.products set stock_count = stock_count - _row.qty where id = _p.id;
  end loop;

  delete from public.cart_items where user_id = _user_id;
  return _order;
end; $$;
revoke execute on function public.place_order(uuid, jsonb, jsonb, jsonb, public.payment_method, text) from public, anon;
grant execute on function public.place_order(uuid, jsonb, jsonb, jsonb, public.payment_method, text) to authenticated, service_role;
grant execute on function public.record_payment(text, text, boolean) to authenticated, service_role;

-- Gateway result (service role only, idempotent)
create or replace function public.record_payment(_gateway_order_id text, _payment_id text, _success boolean)
returns public.orders language plpgsql security definer set search_path = public as $$
declare _order public.orders%rowtype;
begin
  select * into _order from public.orders where gateway_order_id = _gateway_order_id for update;
  if not found then raise exception 'ORDER_NOT_FOUND'; end if;
  if _order.payment_status = 'paid' then return _order; end if;
  if _success then
    update public.orders set payment_status = 'paid', payment_gateway_id = _payment_id,
      order_status = case when order_status = 'cancelled' then 'processing' else order_status end
    where id = _order.id returning * into _order;
  elsif _order.payment_status = 'pending' then
    update public.orders set payment_status = 'failed', order_status = 'cancelled' where id = _order.id returning * into _order;
  end if;
  return _order;
end; $$;
revoke execute on function public.record_payment(text, text, boolean) from public, anon, authenticated;
grant execute on function public.record_payment(text, text, boolean) to service_role;

-- ===== Storage policies =====
drop policy if exists "Public read saree and review images" on storage.objects;
create policy "Public read saree and review images" on storage.objects for select to anon, authenticated
  using (bucket_id in ('saree-images', 'review-images'));

drop policy if exists "Admins upload saree images" on storage.objects;
create policy "Admins upload saree images" on storage.objects for insert to authenticated
  with check (bucket_id = 'saree-images' and public.is_admin() and lower(storage.extension(name)) in ('jpg','jpeg','png','webp'));

drop policy if exists "Admins update saree images" on storage.objects;
create policy "Admins update saree images" on storage.objects for update to authenticated
  using (bucket_id = 'saree-images' and public.is_admin());

drop policy if exists "Admins delete saree images" on storage.objects;
create policy "Admins delete saree images" on storage.objects for delete to authenticated
  using (bucket_id = 'saree-images' and public.is_admin());

drop policy if exists "Verified buyers upload review images" on storage.objects;
create policy "Verified buyers upload review images" on storage.objects for insert to authenticated
  with check (
    bucket_id = 'review-images'
    and (storage.foldername(name))[1] = auth.uid()::text
    and lower(storage.extension(name)) in ('jpg','jpeg','png','webp')
    and exists (select 1 from public.orders o where o.user_id = auth.uid() and o.order_status = 'delivered')
  );

-- ===== Seed data =====
insert into public.coupons (code, percent_off, min_subtotal) values
  ('WELCOME10', 10, 0),
  ('ROYAL15', 15, 50000)
on conflict (code) do update set
  percent_off = excluded.percent_off,
  min_subtotal = excluded.min_subtotal;

insert into public.products (title, slug, description, category, fabric_type, weave_technique, weave_origin, dimensions, blouse_details, weight_feel, care_instructions, price_inr, stock_count, cod_available, images, zari_detail_image, craft_hours, silk_mark, is_featured) values
('Mulmul Morning', 'mulmul-morning', 'Feather-light Bengal mulmul hand block-printed with ochre florals — the saree you reach for on slow, sunlit days.', 'normal', '100% Handloom Bengal Mulmul Cotton', 'Hand Block Print (Dabu)', 'Bagru, Rajasthan', '5.5 m length x 1.15 m width', 'Included, unstitched, 0.8 m, matching print', 'Lightweight, airy drape', '{"wash":"Gentle cold hand wash with mild detergent; wash separately the first time","iron":"Medium heat (cotton setting) on the reverse while slightly damp","storage":"Fold loosely and store in a breathable cotton bag away from direct sunlight"}', 2450, 14, true, array['/images/sarees/mulmul-morning.jpg','/images/sarees/weave-macro-cotton.jpg'], '/images/sarees/weave-macro-cotton.jpg', 18, false, true),
('Chanderi Dawn', 'chanderi-dawn', 'Ivory Chanderi cotton-silk scattered with tiny gold buttis and a slim zari border. Sheer, luminous and quietly festive.', 'normal', 'Chanderi Cotton-Silk Blend', 'Handloom Butti Weave', 'Chanderi, Madhya Pradesh', '5.5 m length x 1.15 m width', 'Included, unstitched, 0.8 m, contrast zari border', 'Lightweight with a crisp fall', '{"wash":"Dry clean recommended; or gentle cold hand wash","iron":"Low heat with a cotton cloth over the zari","storage":"Wrap in muslin; refold every 3 months to protect the zari"}', 4200, 9, true, array['/images/sarees/chanderi-dawn.jpg','/images/sarees/weave-macro-cotton.jpg'], '/images/sarees/weave-macro-cotton.jpg', 36, false, true),
('Linen Terracotta', 'linen-terracotta', 'Pure linen in sun-baked terracotta with a silver-tissue border. Breathes beautifully through long workdays.', 'normal', '100% Pure Linen', 'Handloom Jamdani Border', 'Phulia, West Bengal', '5.5 m length x 1.12 m width', 'Included, unstitched, 0.8 m, matching border', 'Medium, structured drape', '{"wash":"Gentle cold hand wash; do not wring","iron":"Medium-high steam on the reverse","storage":"Hang or fold loosely; linen loves air"}', 3600, 11, true, array['/images/sarees/linen-terracotta.jpg','/images/sarees/weave-macro-cotton.jpg'], '/images/sarees/weave-macro-cotton.jpg', 24, false, false),
('Georgette Sienna', 'georgette-sienna', 'Fluid pure georgette printed with rust and sienna florals. Effortless from office to evening.', 'normal', '100% Pure Georgette', 'Digital Print on Powerloom Base', 'Surat, Gujarat', '5.5 m length x 1.1 m width', 'Included, unstitched, 0.8 m, solid rust', 'Lightweight, flowing drape', '{"wash":"Dry clean only for the first wash; then gentle cold hand wash","iron":"Low heat; steam preferred","storage":"Fold in tissue paper; avoid hanging for long periods"}', 2950, 16, true, array['/images/sarees/georgette-sienna.jpg','/images/sarees/weave-macro-cotton.jpg'], '/images/sarees/weave-macro-cotton.jpg', 8, false, false),
('Chiffon Sand Ripple', 'chiffon-sand-ripple', 'Sand-beige chiffon hand-dyed in delicate lehariya waves with a whisper of gold piping.', 'normal', 'Pure Chiffon', 'Hand Tie-Dye Lehariya', 'Jaipur, Rajasthan', '5.5 m length x 1.1 m width', 'Included, unstitched, 0.8 m, matching lehariya', 'Ultra-light, floating drape', '{"wash":"Dry clean recommended to preserve the dye","iron":"Low heat steam only","storage":"Roll in muslin to prevent crease lines"}', 2750, 7, true, array['/images/sarees/chiffon-sand-ripple.jpg','/images/sarees/weave-macro-cotton.jpg'], '/images/sarees/weave-macro-cotton.jpg', 20, false, false),
('Kanjeevaram Temple Gold', 'kanjeevaram-temple-gold', 'Deep maroon pure mulberry silk with a broad temple korvai border in real gold zari. A wedding heirloom in the truest sense.', 'premium', '100% Pure Mulberry Silk with Silver-Gold Zari', 'Handloom Korvai Kanjeevaram', 'Kanchipuram, Tamil Nadu (GI Tag)', '5.5 m length x 1.2 m width', 'Included, unstitched, 0.8 m, contrast korvai border', 'Rich, heavy bridal drape', '{"wash":"Dry clean only","iron":"Low heat with a muslin cloth; never iron directly on zari","storage":"Wrap in muslin, store flat; refold every 3 months to protect the zari"}', 48500, 3, false, array['/images/sarees/kanjeevaram-temple-gold.jpg','/images/sarees/zari-macro-gold.jpg'], '/images/sarees/zari-macro-gold.jpg', 240, true, true),
('Banarasi Kadhua Amber', 'banarasi-kadhua-amber', 'Amber gold Kadhua Banarasi, every motif woven individually by hand — no floats, no shortcuts.', 'premium', '100% Pure Katan Silk with Gold Zari', 'Handloom Kadhua Banarasi', 'Varanasi, Uttar Pradesh (GI Tag)', '5.5 m length x 1.15 m width', 'Included, unstitched, 0.8 m, matching jaal', 'Medium-rich, regal drape', '{"wash":"Dry clean only","iron":"Low heat on the reverse with a muslin cloth","storage":"Wrap in muslin; refold every 3 months to protect the zari"}', 62000, 2, false, array['/images/sarees/banarasi-kadhua-amber.jpg','/images/sarees/zari-macro-gold.jpg'], '/images/sarees/zari-macro-gold.jpg', 320, true, true),
('Paithani Saffron Peacock', 'paithani-saffron-peacock', 'Saffron Yeola Paithani with a tapestry-woven peacock pallu — reversible, radiant, unmistakable.', 'premium', '100% Pure Silk with Gold Zari', 'Handloom Tapestry Paithani', 'Yeola, Maharashtra (GI Tag)', '6.3 m length x 1.2 m width', 'Included, unstitched, 0.9 m, peacock motif border', 'Rich, heavy drape', '{"wash":"Dry clean only","iron":"Low heat with a muslin cloth","storage":"Store flat in muslin; refold every 3 months"}', 71500, 2, false, array['/images/sarees/paithani-saffron-peacock.jpg','/images/sarees/zari-macro-gold.jpg'], '/images/sarees/zari-macro-gold.jpg', 400, true, false),
('Bridal Zardozi Rani', 'bridal-zardozi-rani', 'Wine silk worked edge to edge with hand zardozi, dabka and sequins. Made for the moment you walk in.', 'premium', 'Pure Silk Base with Hand Zardozi', 'Hand Zardozi Embroidery', 'Lucknow, Uttar Pradesh', '5.5 m length x 1.15 m width', 'Included, unstitched, 0.9 m, embroidered', 'Rich, heavy bridal drape', '{"wash":"Specialist dry clean only","iron":"Do not iron the embroidery; steam from the reverse","storage":"Store flat in muslin with silica sachets; refold every 3 months"}', 125000, 1, false, array['/images/sarees/bridal-zardozi-rani.jpg','/images/sarees/zari-macro-gold.jpg'], '/images/sarees/zari-macro-gold.jpg', 520, true, true),
('Tissue Kanjeevaram Champagne', 'tissue-kanjeevaram-champagne', 'Limited-edition champagne tissue Kanjeevaram that catches candlelight like liquid gold. Only a few woven each year.', 'premium', 'Pure Silk Tissue with Gold Zari', 'Handloom Tissue Kanjeevaram', 'Kanchipuram, Tamil Nadu (GI Tag)', '5.5 m length x 1.2 m width', 'Included, unstitched, 0.8 m, tissue border', 'Medium, luminous drape', '{"wash":"Dry clean only","iron":"Low heat with a muslin cloth","storage":"Wrap in muslin; refold every 3 months to protect the zari"}', 85000, 2, false, array['/images/sarees/tissue-kanjeevaram-champagne.jpg','/images/sarees/zari-macro-gold.jpg'], '/images/sarees/zari-macro-gold.jpg', 360, true, false)
on conflict (slug) do update set
  title = excluded.title,
  price_inr = excluded.price_inr,
  stock_count = excluded.stock_count,
  is_active = excluded.is_active;
