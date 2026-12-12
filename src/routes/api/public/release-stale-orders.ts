import { createFileRoute } from "@tanstack/react-router";
import { authenticateCronRequest } from "@/integrations/supabase/cron-auth";

// Scheduled job (every 10 minutes): asks Razorpay about unpaid online orders so payments are
// recorded even without a webhook, then cancels the ones still unpaid after 45 minutes,
// which puts their sarees back into stock.
export const Route = createFileRoute("/api/public/release-stale-orders")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const denied = await authenticateCronRequest(request);
        if (denied) return denied;

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { razorpayEnv, confirmGatewayOrder } = await import("@/lib/razorpay.server");

        let checked = 0;
        let paid = 0;
        if (razorpayEnv()) {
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
            return new Response("Service unavailable, retry later", { status: 500 });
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
              return new Response("Razorpay unavailable, retry later", { status: 503 });
            }
          }
        }

        const { data: released, error: relErr } = await supabaseAdmin.rpc("release_stale_orders");
        if (relErr) {
          console.error("stale order release failed", relErr.message);
          return new Response("Service unavailable, retry later", { status: 500 });
        }
        return Response.json({ checked, paid, released });
      },
    },
  },
});
