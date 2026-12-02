CREATE OR REPLACE FUNCTION public.release_stale_orders()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare _n integer;
begin
  update public.orders set order_status = 'cancelled', payment_status = 'failed'
  where payment_status = 'pending' and order_status = 'processing'
    and payment_method <> 'cod' and created_at < now() - interval '45 minutes';
  get diagnostics _n = row_count;
  return _n;
end; $function$;

REVOKE EXECUTE ON FUNCTION public.release_stale_orders() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.release_stale_orders() TO service_role;