import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  confirmGatewayOrder,
  PaymentGatewayConfigError,
  razorpay,
  refundOrderPayment,
  refundPayment,
  resolveGatewayConfig,
} from "@/lib/razorpay.server";

const mockMaybeSingle = vi.fn();
const mockRpc = vi.fn();

vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: {
    from: () => ({
      select: () => ({
        eq: () => ({
          maybeSingle: () => mockMaybeSingle(),
        }),
      }),
    }),
    rpc: (...args: unknown[]) => mockRpc(...args),
  },
}));

describe("Razorpay production fail-closed and verification guarantees", () => {
  const savedEnv: Record<string, string | undefined> = {};
  const keys = [
    "NODE_ENV",
    "RAZORPAY_KEY_ID",
    "VITE_RAZORPAY_KEY_ID",
    "RAZORPAY_CONNECTION_KEY_ID",
    "RAZORPAY_KEY_SECRET",
    "RAZORPAY_CONNECTION_KEY",
    "RAZORPAY_TEST_SIMULATION",
  ];

  beforeEach(() => {
    for (const k of keys) savedEnv[k] = process.env[k];
    mockMaybeSingle.mockReset();
    mockRpc.mockReset();
  });

  afterEach(() => {
    for (const k of keys) {
      if (savedEnv[k] === undefined) delete process.env[k];
      else process.env[k] = savedEnv[k];
    }
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("fails closed in production when RAZORPAY_KEY_SECRET is empty or missing", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    process.env["NODE_ENV"] = "production";
    process.env["RAZORPAY_KEY_ID"] = "rzp_live_public_123";
    process.env["RAZORPAY_KEY_SECRET"] = "";
    process.env["RAZORPAY_TEST_SIMULATION"] = "true";

    const cfg = resolveGatewayConfig({ isProd: true });
    expect(cfg.mode).toBe("unconfigured");

    await expect(
      razorpay("orders", { method: "POST", body: { amount: 665000 } }),
    ).rejects.toBeInstanceOf(PaymentGatewayConfigError);

    await expect(confirmGatewayOrder("order_LIVE_MISSING_SECRET")).rejects.toBeInstanceOf(
      PaymentGatewayConfigError,
    );
    expect(mockRpc).not.toHaveBeenCalled();

    await expect(refundPayment("pay_123", 665000)).rejects.toBeInstanceOf(
      PaymentGatewayConfigError,
    );
    await expect(
      refundOrderPayment({
        gatewayOrderId: "order_LIVE_123",
        paymentGatewayId: "pay_123",
        amountInPaise: 665000,
      }),
    ).rejects.toBeInstanceOf(PaymentGatewayConfigError);
  });

  it("does not allow order_test_ or pay_test_ prefixes to bypass live Razorpay verification", async () => {
    process.env["NODE_ENV"] = "production";
    process.env["RAZORPAY_KEY_ID"] = "rzp_live_key_123";
    process.env["RAZORPAY_KEY_SECRET"] = "live_secret_xyz";

    const fetchMock = vi.fn(
      async (_url: string | URL | Request) => new Response("Not Found", { status: 404 }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(razorpay("orders/order_test_spoofed")).rejects.toThrow(
      "Razorpay orders/order_test_spoofed failed [404]",
    );
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith(
      "https://api.razorpay.com/v1/orders/order_test_spoofed",
      expect.anything(),
    );
  });

  it("verifies paid amount against stored order total and blocks underpaid confirmation", async () => {
    process.env["NODE_ENV"] = "production";
    process.env["RAZORPAY_KEY_ID"] = "rzp_live_key_123";
    process.env["RAZORPAY_KEY_SECRET"] = "live_secret_xyz";

    mockMaybeSingle.mockResolvedValue({
      data: {
        id: "ord-uuid-1",
        total_amount: 6650,
        payment_status: "pending",
        payment_method: "upi",
      },
      error: null,
    });

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            id: "order_TAMPER123",
            status: "paid",
            amount: 100,
            amount_paid: 100,
            currency: "INR",
          }),
          { status: 200 },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            items: [{ id: "pay_TAMPER", status: "captured", amount: 100, currency: "INR" }],
          }),
          { status: 200 },
        ),
      );
    vi.stubGlobal("fetch", fetchMock);

    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    const res = await confirmGatewayOrder("order_TAMPER123");
    expect(res).toEqual({ found: true, paid: false });
    expect(mockRpc).not.toHaveBeenCalled();
    expect(warnSpy).toHaveBeenCalled();
  });

  it("marks paid only when Razorpay amount matches order total and stays idempotent on repeat calls", async () => {
    process.env["NODE_ENV"] = "production";
    process.env["RAZORPAY_KEY_ID"] = "rzp_live_key_123";
    process.env["RAZORPAY_KEY_SECRET"] = "live_secret_xyz";

    mockMaybeSingle.mockResolvedValueOnce({
      data: {
        id: "ord-uuid-2",
        total_amount: 6650,
        payment_status: "pending",
        payment_method: "netbanking",
      },
      error: null,
    });
    mockRpc.mockResolvedValueOnce({ data: {}, error: null });

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            id: "order_OK123456",
            status: "paid",
            amount: 665000,
            amount_paid: 665000,
            currency: "INR",
          }),
          { status: 200 },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            items: [{ id: "pay_OK999", status: "captured", amount: 665000, currency: "INR" }],
          }),
          { status: 200 },
        ),
      );
    vi.stubGlobal("fetch", fetchMock);

    const first = await confirmGatewayOrder("order_OK123456");
    expect(first).toEqual({ found: true, paid: true });
    expect(mockRpc).toHaveBeenCalledTimes(1);
    expect(mockRpc).toHaveBeenCalledWith("record_payment", {
      _gateway_order_id: "order_OK123456",
      _payment_id: "pay_OK999",
      _success: true,
    });

    // Duplicate webhook call: already paid -> returns paid immediately without contacting Razorpay or DB rpc again
    mockMaybeSingle.mockResolvedValueOnce({
      data: {
        id: "ord-uuid-2",
        total_amount: 6650,
        payment_status: "paid",
        payment_method: "netbanking",
      },
      error: null,
    });
    const second = await confirmGatewayOrder("order_OK123456");
    expect(second).toEqual({ found: true, paid: true });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(mockRpc).toHaveBeenCalledTimes(1);

    // Refunded order: never re-marked paid
    mockMaybeSingle.mockResolvedValueOnce({
      data: {
        id: "ord-uuid-3",
        total_amount: 6650,
        payment_status: "refunded",
        payment_method: "card",
      },
      error: null,
    });
    const refundedRes = await confirmGatewayOrder("order_REF123456");
    expect(refundedRes).toEqual({ found: true, paid: false });
    expect(mockRpc).toHaveBeenCalledTimes(1);
  });
});
