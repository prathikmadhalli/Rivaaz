CREATE OR REPLACE FUNCTION public.record_payment(_gateway_order_id text, _payment_id text, _success boolean)
 RETURNS orders
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  _order public.orders%rowtype;
  _short boolean;
begin
  select * into _order from public.orders where gateway_order_id = _gateway_order_id for update;
  if not found then raise exception 'ORDER_NOT_FOUND'; end if;
  if _order.payment_status = 'paid' then return _order; end if;

  if _success then
    if _order.order_status = 'cancelled' then
      -- stock was released on cancel; take it again only if every item is still available
      perform 1 from public.products p join public.order_items oi on oi.product_id = p.id
        where oi.order_id = _order.id for update of p;
      select exists (
        select 1 from public.order_items oi join public.products p on p.id = oi.product_id
        where oi.order_id = _order.id and p.stock_count < oi.quantity
      ) into _short;
      if not _short then
        update public.products p set stock_count = p.stock_count - oi.quantity
        from public.order_items oi where oi.order_id = _order.id and oi.product_id = p.id;
        update public.orders set payment_status = 'paid', payment_gateway_id = _payment_id, order_status = 'processing'
        where id = _order.id returning * into _order;
      else
        update public.orders set payment_status = 'paid', payment_gateway_id = _payment_id
        where id = _order.id returning * into _order;
      end if;
    else
      update public.orders set payment_status = 'paid', payment_gateway_id = _payment_id
      where id = _order.id returning * into _order;
    end if;
  elsif _order.payment_status = 'pending' then
    update public.orders set payment_status = 'failed', order_status = 'cancelled' where id = _order.id returning * into _order;
  end if;
  return _order;
end; $function$;

REVOKE EXECUTE ON FUNCTION public.record_payment(text, text, boolean) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.place_order(uuid, jsonb, jsonb, jsonb, payment_method, text) FROM PUBLIC, anon, authenticated;