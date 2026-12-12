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

/** Clears internal rate-limit state during automated unit tests. */
export function resetRateLimitsForTest(): void {
  buckets.clear();
}
