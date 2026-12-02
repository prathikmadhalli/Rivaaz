drop policy if exists "Admins delete products" on public.products;
drop policy if exists "Admins insert products" on public.products;
drop policy if exists "Admins update products" on public.products;
drop policy if exists "Admins update orders" on public.orders;
drop policy if exists "Admins moderate reviews" on public.reviews;
drop policy if exists "Admins manage coupons" on public.coupons;
drop policy if exists "Admins or authors delete reviews" on public.reviews;
create policy "Authors delete own reviews" on public.reviews for delete to authenticated using (user_id = auth.uid());
drop policy if exists "Admins delete saree images" on storage.objects;
drop policy if exists "Admins update saree images" on storage.objects;
drop policy if exists "Admins upload saree images" on storage.objects;

create or replace function public.fill_product_slug()
returns trigger language plpgsql set search_path = public as $$
declare _base text; _slug text; _n integer := 1;
begin
  if new.slug is null or trim(new.slug) = '' then
    _base := trim(both '-' from regexp_replace(lower(coalesce(new.title, 'saree')), '[^a-z0-9]+', '-', 'g'));
    if _base = '' then _base := 'saree'; end if;
    _slug := _base;
    while exists (select 1 from public.products where slug = _slug and id <> new.id) loop
      _n := _n + 1; _slug := _base || '-' || _n;
    end loop;
    new.slug := _slug;
  end if;
  return new;
end; $$;

drop trigger if exists products_fill_slug on public.products;
create trigger products_fill_slug before insert or update on public.products
for each row execute function public.fill_product_slug();