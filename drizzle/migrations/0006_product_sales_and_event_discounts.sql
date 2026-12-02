-- ===== 0006: Product Discounts, Strikethrough Pricing, & Festival Events =====

-- 1. Add discount and sale tracking columns to the products table
alter table public.products
  add column if not exists original_price_inr integer check (original_price_inr is null or original_price_inr >= 0),
  add column if not exists is_on_sale boolean default false,
  add column if not exists sale_tag text check (sale_tag is null or char_length(sale_tag) <= 100);

-- 2. Optional: Set 2 sample sarees on Festive Sale so you can see it live immediately
update public.products
set original_price_inr = 55000,
    price_inr = 48500,
    is_on_sale = true,
    sale_tag = 'Royal Festive Edit'
where slug = 'kanjeevaram-temple-gold';

update public.products
set original_price_inr = 4900,
    price_inr = 4200,
    is_on_sale = true,
    sale_tag = 'Festive Privilege'
where slug = 'chanderi-dawn';
