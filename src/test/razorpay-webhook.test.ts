import { createHmac } from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Route } from "@/routes/api/public/razorpay-webhook";

const mockConfirmGatewayOrder = vi.fn(async (_gatewayOrderId: string) => ({
  found: true,
  paid: true,
}));
vi.mock("@/lib/razorpay.server", () => ({
  confirmGatewayOrder: (id: string) => mockConfirmGatewayOrder(id),
}));

type PostHandler = (ctx: { request: Request }) => Promise<Response>;

function getPostHandler(): PostHandler {
  const server = (Route.options as { server?: { handlers?: { POST?: PostHandler } } }).server;
  if (!server?.handlers?.POST) throw new Error("Missing POST handler on razorpay-webhook route");
  return server.handlers.POST;
}

describe("POST /api/public/razorpay-webhook (fail-closed verification)", () => {
  const originalSecret = process.env["RAZORPAY_WEBHOOK_SECRET"];

  afterEach(() => {
    if (originalSecret === undefined) delete process.env["RAZORPAY_WEBHOOK_SECRET"];
    else process.env["RAZORPAY_WEBHOOK_SECRET"] = originalSecret;
    vi.restoreAllMocks();
  });

  it("fails closed with 503 when RAZORPAY_WEBHOOK_SECRET is unset", async () => {
    delete process.env["RAZORPAY_WEBHOOK_SECRET"];
    const handler = getPostHandler();

    const req = new Request("http://127.0.0.1/api/public/razorpay-webhook", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        payload: { payment: { entity: { order_id: "order_FORGED123456" } } },
      }),
    });

    const res = await handler({ request: req });
    expect(res.status).toBe(503);
    expect(mockConfirmGatewayOrder).not.toHaveBeenCalled();
  });

  it("fails closed with 401 when signature header is missing", async () => {
    process.env["RAZORPAY_WEBHOOK_SECRET"] = "test_webhook_secret_123";
    const handler = getPostHandler();

    const req = new Request("http://127.0.0.1/api/public/razorpay-webhook", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        payload: { payment: { entity: { order_id: "order_FORGED123456" } } },
      }),
    });

    const res = await handler({ request: req });
    expect(res.status).toBe(401);
  });

  it("fails closed with 401 when signature header is invalid", async () => {
    process.env["RAZORPAY_WEBHOOK_SECRET"] = "test_webhook_secret_123";
    const handler = getPostHandler();

    const req = new Request("http://127.0.0.1/api/public/razorpay-webhook", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-razorpay-signature": "0".repeat(64),
      },
      body: JSON.stringify({
        payload: { payment: { entity: { order_id: "order_FORGED123456" } } },
      }),
    });

    const res = await handler({ request: req });
    expect(res.status).toBe(401);
  });

  it("rejects payloads over 100 KB with 413", async () => {
    process.env["RAZORPAY_WEBHOOK_SECRET"] = "test_webhook_secret_123";
    const handler = getPostHandler();
    const oversized = "x".repeat(100_001);
    const sig = createHmac("sha256", "test_webhook_secret_123").update(oversized).digest("hex");

    const req = new Request("http://127.0.0.1/api/public/razorpay-webhook", {
      method: "POST",
      headers: { "x-razorpay-signature": sig },
      body: oversized,
    });

    const res = await handler({ request: req });
    expect(res.status).toBe(413);
  });

  it("ignores non-matching order IDs only AFTER valid HMAC verification", async () => {
    process.env["RAZORPAY_WEBHOOK_SECRET"] = "test_webhook_secret_123";
    const handler = getPostHandler();
    const body = JSON.stringify({ event: "payment.captured", payload: {} });
    const sig = createHmac("sha256", "test_webhook_secret_123").update(body).digest("hex");

    const req = new Request("http://127.0.0.1/api/public/razorpay-webhook", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-razorpay-signature": sig,
      },
      body,
    });

    const res = await handler({ request: req });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ignored: true });
  });

  it("ignores refund lifecycle events cleanly without calling payment confirmation", async () => {
    mockConfirmGatewayOrder.mockClear();
    process.env["RAZORPAY_WEBHOOK_SECRET"] = "test_webhook_secret_123";
    const handler = getPostHandler();
    const body = JSON.stringify({
      event: "refund.processed",
      payload: { payment: { entity: { order_id: "order_REFUND123456" } } },
    });
    const sig = createHmac("sha256", "test_webhook_secret_123").update(body).digest("hex");

    const res = await handler({
      request: new Request("http://127.0.0.1/api/public/razorpay-webhook", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-razorpay-signature": sig },
        body,
      }),
    });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ignored: true });
    expect(mockConfirmGatewayOrder).not.toHaveBeenCalled();
  });

  it("handles repeated payment.captured and order.paid webhooks and fails closed on gateway error", async () => {
    mockConfirmGatewayOrder.mockClear();
    process.env["RAZORPAY_WEBHOOK_SECRET"] = "test_webhook_secret_123";
    const handler = getPostHandler();

    for (const ev of ["payment.captured", "order.paid"]) {
      const body = JSON.stringify({
        event: ev,
        payload:
          ev === "payment.captured"
            ? { payment: { entity: { order_id: "order_IDEMP123456" } } }
            : { order: { entity: { id: "order_IDEMP123456" } } },
      });
      const sig = createHmac("sha256", "test_webhook_secret_123").update(body).digest("hex");
      const res = await handler({
        request: new Request("http://127.0.0.1/api/public/razorpay-webhook", {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-razorpay-signature": sig },
          body,
        }),
      });
      expect(res.status).toBe(200);
      expect(await res.json()).toEqual({ received: true, known: true });
    }
    expect(mockConfirmGatewayOrder).toHaveBeenCalledTimes(2);

    mockConfirmGatewayOrder.mockRejectedValueOnce(new Error("Gateway unconfigured"));
    const body = JSON.stringify({
      event: "payment.captured",
      payload: { payment: { entity: { order_id: "order_UNCFG123456" } } },
    });
    const sig = createHmac("sha256", "test_webhook_secret_123").update(body).digest("hex");
    const errRes = await handler({
      request: new Request("http://127.0.0.1/api/public/razorpay-webhook", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-razorpay-signature": sig },
        body,
      }),
    });
    expect(errRes.status).toBe(500);
  });
});
