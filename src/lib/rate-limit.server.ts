const buckets = new Map<string, number[]>();
const MAX_BUCKETS = 10_000;

export type RateLimitResult =
  { allowed: true; remaining: number } | { allowed: false; retryAfterSeconds: number };

/** Sliding-window in-memory rate limiter keyed by client IP, user ID, or resource. */
export function checkRateLimit(
  key: string,
  maxRequests: number,
  windowMs: number,
  now = Date.now(),
): RateLimitResult {
  const cutoff = now - windowMs;
  const existing = (buckets.get(key) ?? []).filter((ts) => ts > cutoff);

  if (existing.length >= maxRequests) {
    buckets.set(key, existing);
    const oldest = existing[0] ?? now;
    const retryAfterSeconds = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
    return { allowed: false, retryAfterSeconds };
  }

  existing.push(now);
  buckets.set(key, existing);

  if (buckets.size > MAX_BUCKETS) {
    pruneExpiredBuckets(cutoff);
  }

  return { allowed: true, remaining: Math.max(0, maxRequests - existing.length) };
}

function pruneExpiredBuckets(cutoff: number): void {
  for (const [k, list] of buckets.entries()) {
    const active = list.filter((ts) => ts > cutoff);
    if (active.length === 0) buckets.delete(k);
    else buckets.set(k, active);
  }
  while (buckets.size > MAX_BUCKETS) {
    const firstKey = buckets.keys().next().value;
    if (firstKey === undefined) break;
    buckets.delete(firstKey);
  }
}

/** Extracts a best-effort client IP from trusted proxy/edge headers. */
export function getClientIdentifier(
  request: Request | null | undefined,
  fallback = "local",
): string {
  if (!request?.headers) return fallback;
  const cfIp = request.headers.get("cf-connecting-ip")?.trim();
  if (cfIp) return cfIp;
  const xff = request.headers.get("x-forwarded-for");
  if (xff) {
    const first = xff.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  return fallback;
}

export type ConsumeRateLimitRow = {
  allowed: boolean;
  remaining: number;
  retry_after_seconds: number;
};

export type ConsumeRateLimitRpc = (
  key: string,
  maxRequests: number,
  windowMs: number,
) => Promise<ConsumeRateLimitRow | ConsumeRateLimitRow[] | null>;

/**
 * Shared rate limiter for edge runtimes (Cloudflare Workers).
 * Uses isolate memory as a fast local pre-filter, then enforces an atomic global quota in
 * Supabase PostgreSQL (`consume_rate_limit`) so separate isolates share one counter.
 */
export async function checkDistributedRateLimit(
  key: string,
  maxRequests: number,
  windowMs: number,
  options?: { now?: number | undefined; consumeRpc?: ConsumeRateLimitRpc | undefined },
): Promise<RateLimitResult> {
  const local = checkRateLimit(key, maxRequests, windowMs, options?.now);
  if (!local.allowed) {
    return local;
  }

  // Deterministic unit tests pass an explicit `now` timestamp or run in Vitest without RPC mocks.
  const isVitest = process.env["VITEST"] === "true";
  if (options?.now !== undefined || (isVitest && !options?.consumeRpc)) {
    return local;
  }

  try {
    const raw = options?.consumeRpc
      ? await options.consumeRpc(key, maxRequests, windowMs)
      : await callSupabaseRateLimitRpc(key, maxRequests, windowMs);

    const row = Array.isArray(raw) ? raw[0] : raw;
    if (!row || typeof row.allowed !== "boolean") {
      return local;
    }

    if (!row.allowed) {
      return {
        allowed: false,
        retryAfterSeconds: Math.max(1, Math.trunc(Number(row.retry_after_seconds ?? 1))),
      };
    }

    return {
      allowed: true,
      remaining: Math.min(local.remaining, Math.max(0, Math.trunc(Number(row.remaining ?? 0)))),
    };
  } catch (err) {
    console.warn(
      "Distributed rate limit unavailable, using isolate fallback:",
      err instanceof Error ? err.message : err,
    );
    return local;
  }
}

async function callSupabaseRateLimitRpc(
  key: string,
  maxRequests: number,
  windowMs: number,
): Promise<ConsumeRateLimitRow[] | null> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin.rpc("consume_rate_limit", {
    _key: key,
    _max_requests: maxRequests,
    _window_ms: windowMs,
  });
  if (error) {
    throw new Error(error.message);
  }
  return data ?? null;
}

/** Clears internal rate-limit state during automated unit tests. */
export function resetRateLimitsForTest(): void {
  buckets.clear();
}
