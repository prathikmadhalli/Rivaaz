import { createFileRoute } from "@tanstack/react-router";

// Razorpay calls this after a payment. The event body is never trusted: we only take the order id
// from it, then read that order back from Razorpay before changing anything.
export const Route = createFileRoute("/api/public/razorpay-webhook")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const raw = await request.text();
        if (raw.length > 100_000) return new Response("Too large", { status: 413 });

        const secret = process.env["RAZORPAY_WEBHOOK_SECRET"]?.trim();
        if (!secret) {
          console.error("Razorpay webhook rejected: RAZORPAY_WEBHOOK_SECRET is not configured");
          return new Response("Webhook verification not configured", { status: 503 });
        }

        const signature = request.headers.get("x-razorpay-signature")?.trim();
        if (!signature) {
          return new Response("Missing signature", { status: 401 });
        }
        const { createHmac, timingSafeEqual } = await import("node:crypto");
        const expected = createHmac("sha256", secret).update(raw).digest("hex");
        const sigBuffer = Buffer.from(signature);
        const expBuffer = Buffer.from(expected);
        if (sigBuffer.length !== expBuffer.length || !timingSafeEqual(sigBuffer, expBuffer)) {
          return new Response("Invalid signature", { status: 401 });
        }

        let event: {
          event?: unknown;
          payload?: {
            payment?: { entity?: { order_id?: unknown } };
            order?: { entity?: { id?: unknown } };
          };
        };
        try {
          event = JSON.parse(raw);
        } catch {
          return new Response("Bad payload", { status: 400 });
        }
        if (
          typeof event.event === "string" &&
          (event.event.startsWith("refund.") || event.event.startsWith("payment.dispute."))
        ) {
          return Response.json({ ignored: true });
        }
        const id = event.payload?.payment?.entity?.order_id ?? event.payload?.order?.entity?.id;
        if (typeof id !== "string" || !/^order_[A-Za-z0-9]{6,40}$/.test(id))
          return Response.json({ ignored: true });

        try {
          const { confirmGatewayOrder } = await import("@/lib/razorpay.server");
          const r = await confirmGatewayOrder(id);
          return Response.json({ received: true, known: r.found });
        } catch (e) {
          console.error("Razorpay webhook confirm failed", e instanceof Error ? e.message : e);
          return new Response("Retry later", { status: 500 });
        }
      },
    },
  },
});
