import { checkDistributedRateLimit, type ConsumeRateLimitRpc } from "./rate-limit.server";
import type { TrackedOrderSummary } from "./orders.functions";

export const UNIFORM_TRACKING_ERROR =
  "No order found matching that order number and contact details. Please verify both and try again.";

export const TRACKING_RATE_LIMIT_ERROR =
  "Too many tracking attempts. Please wait a few minutes before trying again.";

const TRACKING_WINDOW_MS = 5 * 60 * 1000;
const TRACKING_MAX_PER_IP = 8;
const TRACKING_MAX_PER_ORDER = 5;

export interface RawTrackedOrderRow {
  id: string;
  order_number: string;
  order_status: TrackedOrderSummary["order_status"];
  payment_status: TrackedOrderSummary["payment_status"];
  payment_method: TrackedOrderSummary["payment_method"];
  courier_name: string | null;
  tracking_number: string | null;
  tracking_url: string | null;
  shipped_at: string | null;
  delivered_at: string | null;
  created_at: string;
  total_amount: number;
  customer_email: string | null;
  customer_phone: string | null;
  shipping_address: unknown;
  order_items?: Array<{ product_title?: string; quantity?: number }> | null;
}

/** Strict order number parser rejecting SQL LIKE wildcards (`_`, `%`) and invalid syntax. */
export function normalizeOrderNumber(raw: string): string | null {
  const cleaned = raw.replace(/^#/, "").trim().toUpperCase();
  if (!/^[A-Z0-9-]{4,40}$/.test(cleaned)) return null;
  return cleaned;
}

/** Verifies full email or full phone number match (never accepts partial phone suffixes). */
export function matchesOrderContact(
  orderEmailRaw: string | null | undefined,
  orderPhoneRaw: string | null | undefined,
  contactInput: string,
): boolean {
  const contactRaw = contactInput.trim().toLowerCase();
  const orderEmail = (orderEmailRaw ?? "").trim().toLowerCase();
  if (orderEmail && contactRaw === orderEmail) {
    return true;
  }

  const contactDigits = contactRaw.replace(/\D/g, "");
  const orderDigits = (orderPhoneRaw ?? "").replace(/\D/g, "");
  if (contactDigits.length < 8 || orderDigits.length < 8) {
    return false;
  }

  if (contactDigits === orderDigits) {
    return true;
  }

  return (
    contactDigits.length >= 10 &&
    orderDigits.length >= 10 &&
    contactDigits.slice(-10) === orderDigits.slice(-10)
  );
}

/** Runs rate-limited, exact-match order tracking without exposing order existence. */
export async function performTrackingLookup(params: {
  orderNumber: string;
  contact: string;
  clientId: string;
  fetchOrderByExactNumber: (orderNumber: string) => Promise<RawTrackedOrderRow | null>;
  now?: number | undefined;
  consumeRpc?: ConsumeRateLimitRpc | undefined;
}): Promise<{ ok: true; order: TrackedOrderSummary } | { ok: false; error: string }> {
  const now = params.now;
  const ipLimit = await checkDistributedRateLimit(
    `track:ip:${params.clientId}`,
    TRACKING_MAX_PER_IP,
    TRACKING_WINDOW_MS,
    { now, consumeRpc: params.consumeRpc },
  );
  if (!ipLimit.allowed) {
    return { ok: false, error: TRACKING_RATE_LIMIT_ERROR };
  }

  const normalizedNumber = normalizeOrderNumber(params.orderNumber);
  const orderBucketKey = `track:ord:${params.clientId}:${normalizedNumber ?? "invalid"}`;
  const orderLimit = await checkDistributedRateLimit(
    orderBucketKey,
    TRACKING_MAX_PER_ORDER,
    TRACKING_WINDOW_MS,
    { now, consumeRpc: params.consumeRpc },
  );
  if (!orderLimit.allowed) {
    return { ok: false, error: TRACKING_RATE_LIMIT_ERROR };
  }

  if (!normalizedNumber) {
    return { ok: false, error: UNIFORM_TRACKING_ERROR };
  }

  const order = await params.fetchOrderByExactNumber(normalizedNumber);
  if (!order || !matchesOrderContact(order.customer_email, order.customer_phone, params.contact)) {
    return { ok: false, error: UNIFORM_TRACKING_ERROR };
  }

  const addr = (order.shipping_address ?? {}) as Record<string, unknown>;
  const items = Array.isArray(order.order_items) ? order.order_items : [];
  return {
    ok: true,
    order: {
      id: order.id,
      order_number: order.order_number,
      order_status: order.order_status,
      payment_status: order.payment_status,
      payment_method: order.payment_method,
      courier_name: order.courier_name,
      tracking_number: order.tracking_number,
      tracking_url: order.tracking_url,
      shipped_at: order.shipped_at,
      delivered_at: order.delivered_at,
      created_at: order.created_at,
      total_amount: order.total_amount,
      destination: [addr["city"], addr["state"]].filter(Boolean).join(", ") || "India",
      item_count: items.reduce((s, it) => s + (it.quantity || 1), 0),
      items_summary: items.map((it) => `${it.product_title} × ${it.quantity}`),
    },
  };
}
