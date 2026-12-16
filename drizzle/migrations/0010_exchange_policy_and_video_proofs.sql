-- ===== 0010: 48-Hour Damaged-Item Exchange Policy & Unboxing Video Proofs =====

-- Private storage bucket for customer unboxing video proofs (50 MB max per file, Free-tier safe).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'exchange-proofs',
  'exchange-proofs',
  false,
  52428800,
  array['video/mp4', 'video/quicktime', 'video/webm']
)
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Customers and admins read exchange proof videos" on storage.objects;
create policy "Customers and admins read exchange proof videos" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'exchange-proofs'
    and (
      (storage.foldername(name))[1] = auth.uid()::text
      or public.is_admin()
    )
  );

-- Extend order_returns to track exchange video proofs and exchange completion status.
alter table public.order_returns
  add column if not exists video_proof_path text;

do $$
declare
  _con text;
begin
  select c.conname into _con
  from pg_constraint c
  where c.conrelid = 'public.order_returns'::regclass
    and c.contype = 'c'
    and pg_get_constraintdef(c.oid) like '%status%';
  if _con is not null then
    execute format('alter table public.order_returns drop constraint %I', _con);
  end if;
end $$;

alter table public.order_returns
  add constraint order_returns_status_check
  check (status in ('requested', 'approved', 'pickup_scheduled', 'received', 'exchanged', 'refunded', 'rejected'));

-- Replace 7-day return RPC with strict 48-hour damaged-item exchange + mandatory video proof path.
drop function if exists public.request_customer_return(uuid, text, text, boolean);
drop function if exists public.request_customer_return(uuid, text, text, boolean, text);

create or replace function public.request_customer_return(
  _order_id uuid,
  _reason text,
  _comments text default null,
  _confirm boolean default true,
  _video_proof_path text default null
)
returns public.order_returns
language plpgsql
security definer
set search_path = public as $$
declare
  _order public.orders%rowtype;
  _ret public.order_returns%rowtype;
  _delivery_time timestamptz;
  _hours_diff numeric;
  _clean_video text;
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

  _clean_video := nullif(trim(_video_proof_path), '');
  if _clean_video is null
     or _clean_video not like (_order.user_id::text || '/' || _order_id::text || '/%')
     or _clean_video like '%..%' then
    raise exception 'VIDEO_PROOF_REQUIRED';
  end if;

  _delivery_time := coalesce(_order.delivered_at, _order.created_at);
  _hours_diff := extract(epoch from (now() - _delivery_time)) / 3600;

  if _hours_diff > 48.0 then
    raise exception 'RETURN_WINDOW_EXPIRED';
  end if;

  insert into public.order_returns (
    order_id,
    user_id,
    reason,
    comments,
    confirm_tags_packaging,
    video_proof_path,
    refund_amount
  ) values (
    _order_id,
    _order.user_id,
    trim(_reason),
    nullif(trim(_comments), ''),
    _confirm,
    _clean_video,
    _order.total_amount
  )
  on conflict (order_id) do update
  set reason = excluded.reason,
      comments = excluded.comments,
      video_proof_path = excluded.video_proof_path,
      updated_at = now()
  returning * into _ret;

  return _ret;
end;
$$;

grant execute on function public.request_customer_return(uuid, text, text, boolean, text) to authenticated, service_role;
