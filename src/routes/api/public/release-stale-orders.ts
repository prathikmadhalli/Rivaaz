import { createFileRoute } from "@tanstack/react-router";
import { authenticateCronRequest } from "@/integrations/supabase/cron-auth";

// Scheduled job (every 10 minutes): asks Razorpay about unpaid online orders so payments are
// recorded even without a webhook, then cancels any orphaned sessions, restoring saree stock.
export const Route = createFileRoute("/api/public/release-stale-orders")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const denied = await authenticateCronRequest(request);
        if (denied) return denied;

        const { runReleaseStaleOrders, StaleOrdersError } =
          await import("@/lib/stale-orders.server");
        try {
          const result = await runReleaseStaleOrders();
          return Response.json(result);
        } catch (err) {
          if (err instanceof StaleOrdersError) {
            return new Response(err.message, { status: err.status });
          }
          console.error("stale order unexpected failure", err instanceof Error ? err.message : err);
          return new Response("Service unavailable, retry later", { status: 500 });
        }
      },
    },
  },
});
