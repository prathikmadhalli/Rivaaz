import { describe, expect, it, vi } from "vitest";
import { supabase } from "@/integrations/supabase/client";
import { formatOrderActionError, getReturnEligibility, withSessionRefresh } from "@/lib/orders";
import { refundOrderPayment, refundPayment } from "@/lib/razorpay.server";

describe("48-Hour Damaged-Item Exchange Policy Eligibility", () => {
  it("allows exchange within 48 hours of delivery", () => {
    const deliveredAt = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(); // 24 hours ago
    const eligibility = getReturnEligibility({
      order_status: "delivered",
      delivered_at: deliveredAt,
      created_at: deliveredAt,
    });

    expect(eligibility.eligible).toBe(true);
    expect(eligibility.isExpired).toBe(false);
    expect(eligibility.hoursRemaining).toBe(24);
    expect(eligibility.statusLabel).toContain("24 hours left");
  });

  it("marks exchange as expired when delivery was more than 48 hours ago", () => {
    const deliveredAt = new Date(Date.now() - 50 * 60 * 60 * 1000).toISOString(); // 50 hours ago
    const eligibility = getReturnEligibility({
      order_status: "delivered",
      delivered_at: deliveredAt,
      created_at: deliveredAt,
    });

    expect(eligibility.eligible).toBe(false);
    expect(eligibility.isExpired).toBe(true);
    expect(eligibility.statusLabel).toContain("expired");
  });

  it("does not allow exchange for orders not yet delivered", () => {
    const processingEligibility = getReturnEligibility({
      order_status: "processing",
      delivered_at: null,
      created_at: new Date().toISOString(),
    });

    expect(processingEligibility.eligible).toBe(false);

    const shippedEligibility = getReturnEligibility({
      order_status: "shipped",
      delivered_at: null,
      created_at: new Date().toISOString(),
    });

    expect(shippedEligibility.eligible).toBe(false);
  });
});

describe("Razorpay Refund Processing", () => {
  it("generates simulated refund in test mode", async () => {
    const refund = await refundPayment("pay_test_saree_order", 4500000, {
      reason: "Customer order cancellation",
    });

    expect(refund.id).toMatch(/^rfnd_test_/);
    expect(refund.amount).toBe(4500000);
    expect(refund.status).toBe("processed");
    expect(refund.currency).toBe("INR");
  });

  it("refunds full order payment back to source account", async () => {
    const res = await refundOrderPayment({
      gatewayOrderId: "order_test_123",
      paymentGatewayId: "pay_test_456",
      amountInPaise: 320000,
      reason: "Customer requested cancellation",
    });

    expect(res.ok).toBe(true);
    expect(res.refundId).toMatch(/^rfnd_test_/);
    expect(res.amount).toBe(320000);
  });
});

describe("Order Action Error Formatting", () => {
  it("translates unauthorized token errors into an expired-session prompt", () => {
    expect(formatOrderActionError(new Error("Unauthorized: Invalid token"), "Fallback")).toBe(
      "Your session has expired. Please sign in again to continue.",
    );
  });

  it("preserves ordinary error messages and handles non-Error throws", () => {
    expect(formatOrderActionError(new Error("Order cannot be cancelled"), "Fallback")).toBe(
      "Order cannot be cancelled",
    );
    expect(formatOrderActionError("unknown", "Error cancelling order.")).toBe(
      "Error cancelling order.",
    );
  });
});

describe("Session Refresh Retry Helper", () => {
  it("refreshes the session and retries once after an invalid token rejection", async () => {
    const refreshSpy = vi.spyOn(supabase.auth, "refreshSession").mockResolvedValue({
      data: {
        session: { access_token: "fresh.jwt.token" } as never,
        user: null,
      },
      error: null,
    });
    const fn = vi
      .fn<() => Promise<{ ok: boolean }>>()
      .mockRejectedValueOnce(new Error("Unauthorized: Invalid token"))
      .mockResolvedValueOnce({ ok: true });

    await expect(withSessionRefresh(fn)).resolves.toEqual({ ok: true });
    expect(refreshSpy).toHaveBeenCalledTimes(1);
    expect(fn).toHaveBeenCalledTimes(2);
    refreshSpy.mockRestore();
  });

  it("rethrows non-auth errors without refreshing the session", async () => {
    const refreshSpy = vi.spyOn(supabase.auth, "refreshSession");
    const fn = vi.fn().mockRejectedValue(new Error("Network offline"));

    await expect(withSessionRefresh(fn)).rejects.toThrow("Network offline");
    expect(refreshSpy).not.toHaveBeenCalled();
    refreshSpy.mockRestore();
  });
});
