ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS courier_name text,
  ADD COLUMN IF NOT EXISTS tracking_number text,
  ADD COLUMN IF NOT EXISTS tracking_url text,
  ADD COLUMN IF NOT EXISTS shipped_at timestamptz,
  ADD COLUMN IF NOT EXISTS delivered_at timestamptz;

ALTER TABLE public.orders
  ADD CONSTRAINT orders_tracking_url_https CHECK (tracking_url IS NULL OR tracking_url ~ '^https://'),
  ADD CONSTRAINT orders_courier_name_len CHECK (courier_name IS NULL OR char_length(courier_name) <= 80),
  ADD CONSTRAINT orders_tracking_number_len CHECK (tracking_number IS NULL OR char_length(tracking_number) <= 80),
  ADD CONSTRAINT orders_tracking_url_len CHECK (tracking_url IS NULL OR char_length(tracking_url) <= 500);

CREATE OR REPLACE FUNCTION public.stamp_order_delivery()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $$
begin
  if new.order_status = 'shipped' and old.order_status is distinct from 'shipped' and new.shipped_at is null then
    new.shipped_at := now();
  end if;
  if new.order_status = 'delivered' and old.order_status is distinct from 'delivered' then
    new.delivered_at := coalesce(new.delivered_at, now());
    new.shipped_at := coalesce(new.shipped_at, now());
  end if;
  return new;
end; $$;

DROP TRIGGER IF EXISTS orders_stamp_delivery ON public.orders;
CREATE TRIGGER orders_stamp_delivery
  BEFORE UPDATE ON public.orders
  FOR EACH ROW EXECUTE FUNCTION public.stamp_order_delivery();