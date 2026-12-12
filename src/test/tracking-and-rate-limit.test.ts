import { beforeEach, describe, expect, it, vi } from "vitest";
import { checkRateLimit, resetRateLimitsForTest } from "@/lib/rate-limit.server";
import {
  matchesOrderContact,
  normalizeOrderNumber,
  performTrackingLookup,
  TRACKING_RATE_LIMIT_ERROR,
  UNIFORM_TRACKING_ERROR,
  type RawTrackedOrderRow,
} from "@/lib/tracking-lookup.server";

const SAMPLE_ORDER: RawTrackedOrderRow = {
  id: "44444444-4444-4444-4444-444444444499",
  order_number: "RW261127-9999",
  order_status: "processing",
  payment_status: "cod_pending",
  payment_method: "cod",
  courier_name: null,
  tracking_number: null,
  tracking_url: null,
  shipped_at: null,
  delivered_at: null,
  created_at: "2026-11-27T10:00:00Z",
  total_amount: 2600,
  customer_email: "patron-b@rivaaz-demo.local",
  customer_phone: "+91 90000 11223",
  shipping_address: { city: "Kochi", state: "Kerala" },
  order_items: [{ product_title: "Mulmul Morning", quantity: 1 }],
};

describe("Order tracking security & rate limiting", () => {
  beforeEach(() => {
    resetRateLimitsForTest();
  });

  it("rejects SQL LIKE wildcards in order numbers before querying DB", async () => {
    const fetchSpy = vi.fn(async () => SAMPLE_ORDER);
    const wildcardAttempt = await performTrackingLookup({
      orderNumber: "RW261127-999_",
      contact: "+91 90000 11223",
      clientId: "1.2.3.4",
      fetchOrderByExactNumber: fetchSpy,
    });
    expect(wildcardAttempt).toEqual({ ok: false, error: UNIFORM_TRACKING_ERROR });
    expect(normalizeOrderNumber("RW26%")).toBeNull();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("rejects partial 6-digit phone suffixes and accepts full phone or email", () => {
    expect(
      matchesOrderContact(SAMPLE_ORDER.customer_email, SAMPLE_ORDER.customer_phone, "011223"),
    ).toBe(false);
    expect(
      matchesOrderContact(SAMPLE_ORDER.customer_email, SAMPLE_ORDER.customer_phone, "9000011223"),
    ).toBe(true);
    expect(
      matchesOrderContact(
        SAMPLE_ORDER.customer_email,
        SAMPLE_ORDER.customer_phone,
        "+91 90000 11223",
      ),
    ).toBe(true);
    expect(
      matchesOrderContact(
        SAMPLE_ORDER.customer_email,
        SAMPLE_ORDER.customer_phone,
        "PATRON-B@rivaaz-demo.local",
      ),
    ).toBe(true);
  });

  it("returns identical error message for non-existent orders and wrong contact (anti-enumeration)", async () => {
    const missingOrderRes = await performTrackingLookup({
      orderNumber: "RW999999-0000",
      contact: "9000011223",
      clientId: "1.2.3.4",
      fetchOrderByExactNumber: async () => null,
    });
    const wrongContactRes = await performTrackingLookup({
      orderNumber: "RW261127-9999",
      contact: "9999999999",
      clientId: "5.6.7.8",
      fetchOrderByExactNumber: async () => SAMPLE_ORDER,
    });

    expect(missingOrderRes).toEqual({ ok: false, error: UNIFORM_TRACKING_ERROR });
    expect(wrongContactRes).toEqual({ ok: false, error: UNIFORM_TRACKING_ERROR });
  });

  it("throttles repeated tracking attempts per order and per IP", async () => {
    const fetchFn = async () => SAMPLE_ORDER;
    for (let i = 0; i < 5; i++) {
      const r = await performTrackingLookup({
        orderNumber: "RW261127-9999",
        contact: "wrong@example.com",
        clientId: "9.9.9.9",
        fetchOrderByExactNumber: fetchFn,
        now: 1000 + i,
      });
      expect(r.ok).toBe(false);
    }
    const blocked = await performTrackingLookup({
      orderNumber: "RW261127-9999",
      contact: "patron-b@rivaaz-demo.local",
      clientId: "9.9.9.9",
      fetchOrderByExactNumber: fetchFn,
      now: 1010,
    });
    expect(blocked).toEqual({ ok: false, error: TRACKING_RATE_LIMIT_ERROR });

    const r1 = checkRateLimit("test:bucket", 2, 1000, 100);
    const r2 = checkRateLimit("test:bucket", 2, 1000, 200);
    const r3 = checkRateLimit("test:bucket", 2, 1000, 300);
    const r4 = checkRateLimit("test:bucket", 2, 1000, 1200);
    expect(r1.allowed && r2.allowed).toBe(true);
    expect(r3.allowed).toBe(false);
    expect(r4.allowed).toBe(true);
  });
});
