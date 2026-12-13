export interface StaleOrdersResult {
  checked: number;
  paid: number;
  released: number;
}

export class StaleOrdersError extends Error {
  constructor(
    message: string,
    public readonly status: 500 | 503,
  ) {
    super(message);
    this.name = "StaleOrdersError";
  }
}

/**
 * Reconciles pending online orders with Razorpay and calls `release_stale_orders`
 * so abandoned sessions older than 45 minutes restore saree inventory automatically.
 */
export async function runReleaseStaleOrders(): Promise<StaleOrdersResult> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { razorpayEnv, confirmGatewayOrder } = await import("@/lib/razorpay.server");

  const env = razorpayEnv();
  if (env.mode === "unconfigured") {
    throw new StaleOrdersError("Payment gateway unavailable, retry later", 503);
  }

  let checked = 0;
  let paid = 0;

  if (env.mode === "direct" || env.mode === "test") {
    const { data: pending, error } = await supabaseAdmin
      .from("orders")
      .select("gateway_order_id")
      .eq("payment_status", "pending")
      .eq("order_status", "processing")
      .not("gateway_order_id", "is", null)
      .order("created_at", { ascending: true })
      .limit(25);

    if (error) {
      console.error("stale order lookup failed", error.message);
      throw new StaleOrdersError("Service unavailable, retry later", 500);
    }

    for (const o of pending ?? []) {
      if (!o.gateway_order_id) continue;
      try {
        const r = await confirmGatewayOrder(o.gateway_order_id);
        checked++;
        if (r.paid) paid++;
      } catch (e) {
        // Razorpay unreachable: don't cancel anything this round.
        console.error("stale check failed", e instanceof Error ? e.message : e);
        throw new StaleOrdersError("Razorpay unavailable, retry later", 503);
      }
    }
  }

  const { data: released, error: relErr } = await supabaseAdmin.rpc("release_stale_orders");
  if (relErr) {
    console.error("stale order release failed", relErr.message);
    throw new StaleOrdersError("Service unavailable, retry later", 500);
  }

  return { checked, paid, released: Number(released ?? 0) };
}
