-- Shared edge-safe rate limiter backed by PostgreSQL so Cloudflare Workers isolates
-- enforce a single global request count across all edge regions.

create table if not exists public.rate_limits (
  key text primary key check (char_length(key) between 1 and 200),
  hit_count integer not null default 1 check (hit_count >= 1),
  window_expires_at timestamptz not null
);

create index if not exists rate_limits_expires_idx
  on public.rate_limits (window_expires_at);

alter table public.rate_limits enable row level security;
revoke all on table public.rate_limits from public, anon, authenticated;
grant all on table public.rate_limits to service_role;

create or replace function public.consume_rate_limit(
  _key text,
  _max_requests integer,
  _window_ms integer
)
returns table (allowed boolean, remaining integer, retry_after_seconds integer)
language plpgsql
security definer
set search_path = public as $$
declare
  _now timestamptz := clock_timestamp();
  _clean_key text := left(trim(coalesce(_key, '')), 200);
  _capped_max integer := greatest(coalesce(_max_requests, 1), 1);
  _window interval := make_interval(secs => greatest(coalesce(_window_ms, 1000), 1000) / 1000.0);
  _row public.rate_limits%rowtype;
begin
  if _clean_key = '' then
    raise exception 'INVALID_RATE_LIMIT_KEY';
  end if;

  -- Opportunistic cleanup keeps expired windows bounded without a separate cron job.
  if random() < 0.02 then
    delete from public.rate_limits where window_expires_at <= _now;
  end if;

  insert into public.rate_limits as rl (key, hit_count, window_expires_at)
  values (_clean_key, 1, _now + _window)
  on conflict (key) do update
  set
    hit_count = case
      when rl.window_expires_at <= _now then 1
      else least(rl.hit_count + 1, _capped_max + 1)
    end,
    window_expires_at = case
      when rl.window_expires_at <= _now then _now + _window
      else rl.window_expires_at
    end
  returning * into _row;

  if _row.hit_count > _capped_max then
    return query select
      false,
      0,
      greatest(1, ceil(extract(epoch from (_row.window_expires_at - _now)))::integer);
  else
    return query select
      true,
      greatest(0, _capped_max - _row.hit_count),
      0;
  end if;
end;
$$;

revoke execute on function public.consume_rate_limit(text, integer, integer) from public, anon, authenticated;
grant execute on function public.consume_rate_limit(text, integer, integer) to service_role;
