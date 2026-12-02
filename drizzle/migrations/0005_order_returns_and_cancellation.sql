-- ===== 0005: Order Returns & Customer Cancellation =====

-- Safe enum addition for payment_status (if supported)
do $$ begin
  alter type public.payment_status add value if not exists 'refunded';
exception when duplicate_object or undefined_object then null;
end $$;

-- Table for customer return requests (7-day policy)
create table if not exists public.order_returns (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  user_id uuid not null,
  reason text not null check (char_length(reason) between 2 and 200),
  comments text check (comments is null or char_length(comments) <= 2000),
  confirm_tags_packaging boolean not null default true,
  status text not null default 'requested' check (status in ('requested', 'approved', 'pickup_scheduled', 'received', 'refunded', 'rejected')),
  refund_amount integer not null default 0 check (refund_amount >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (order_id)
);

create index if not exists order_returns_user_idx on public.order_returns (user_id, created_at desc);
create index if not exists order_returns_order_idx on public.order_returns (order_id);

grant select, insert on public.order_returns to authenticated;
grant all on public.order_returns to service_role;

alter table public.order_returns enable row level security;

drop policy if exists "Users read own returns" on public.order_returns;
create policy "Users read own returns" on public.order_returns
  for select to authenticated
  using (auth.uid() = user_id or public.is_admin());

drop policy if exists "Users insert own returns" on public.order_returns;
create policy "Users insert own returns" on public.order_returns
  for insert to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Admins manage returns" on public.order_returns;
create policy "Admins manage returns" on public.order_returns
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- Secure function to cancel an order as customer (or admin)
create or replace function public.cancel_customer_order(_order_id uuid, _reason text default 'Customer requested cancellation')
returns public.orders
language plpgsql
security definer
set search_path = public as $$
declare
  _order public.orders%rowtype;
begin
  select * into _order from public.orders where id = _order_id for update;
  if not found then
    raise exception 'ORDER_NOT_FOUND';
  end if;

  if _order.user_id <> auth.uid() and not public.is_admin() then
    raise exception 'NOT_AUTHORIZED';
  end if;

  if _order.order_status <> 'processing' then
    raise exception 'ORDER_CANNOT_BE_CANCELLED';
  end if;

  update public.orders
  set order_status = 'cancelled',
      updated_at = now()
  where id = _order_id
  returning * into _order;

  return _order;
end;
$$;
grant execute on function public.cancel_customer_order(uuid, text) to authenticated, service_role;

-- Secure function to request a return within 7 days of delivery
create or replace function public.request_customer_return(
  _order_id uuid,
  _reason text,
  _comments text default null,
  _confirm boolean default true
)
returns public.order_returns
language plpgsql
security definer
set search_path = public as $$
declare
  _order public.orders%rowtype;
  _ret public.order_returns%rowtype;
  _delivery_time timestamptz;
  _days_diff numeric;
begin
  select * into _order from public.orders where id = _order_id;
  if not found then
    raise exception 'ORDER_NOT_FOUND';
  end if;

  if _order.user_id <> auth.uid() and not public.is_admin() then
    raise exception 'NOT_AUTHORIZED';
  end if;

  if _order.order_status <> 'delivered' then
    raise exception 'ORDER_NOT_DELIVERED';
  end if;

  if not _confirm then
    raise exception 'TAGS_AND_PACKAGING_CONFIRMATION_REQUIRED';
  end if;

  _delivery_time := coalesce(_order.delivered_at, _order.created_at);
  _days_diff := extract(epoch from (now() - _delivery_time)) / 86400;

  if _days_diff > 7.0 then
    raise exception 'RETURN_WINDOW_EXPIRED';
  end if;

  insert into public.order_returns (
    order_id,
    user_id,
    reason,
    comments,
    confirm_tags_packaging,
    refund_amount
  ) values (
    _order_id,
    _order.user_id,
    trim(_reason),
    nullif(trim(_comments), ''),
    _confirm,
    _order.total_amount
  )
  on conflict (order_id) do update
  set reason = excluded.reason,
      comments = excluded.comments,
      updated_at = now()
  returning * into _ret;

  return _ret;
end;
$$;
grant execute on function public.request_customer_return(uuid, text, text, boolean) to authenticated, service_role;
