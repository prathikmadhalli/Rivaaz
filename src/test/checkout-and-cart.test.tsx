import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { isAbandonedOnlineCheckout } from "@/lib/orders";
import { orderSchema } from "@/lib/orders.functions";
import { inspectVideoMagicBytes } from "@/lib/video-upload";

const ROOT = path.resolve(import.meta.dirname, "../..");

describe("Unpaid online checkout handling", () => {
  it("flags unpaid dismissed/failed online attempts as non-orders", () => {
    expect(
      isAbandonedOnlineCheckout({
        payment_method: "upi",
        order_status: "cancelled",
        payment_status: "failed",
        payment_gateway_id: null,
      }),
    ).toBe(true);
  });

  it("keeps genuinely paid-then-cancelled orders visible in order history", () => {
    expect(
      isAbandonedOnlineCheckout({
        payment_method: "upi",
        order_status: "cancelled",
        payment_status: "failed",
        payment_gateway_id: "pay_real123",
      }),
    ).toBe(false);
    expect(
      isAbandonedOnlineCheckout({
        payment_method: "cod",
        order_status: "cancelled",
        payment_status: "cod_pending",
        payment_gateway_id: null,
      }),
    ).toBe(false);
  });

  it("removes the 45-minute hold banner and unpaid Pay button from checkout and order routes", () => {
    const checkoutSrc = readFileSync(path.join(ROOT, "src/routes/checkout.tsx"), "utf8");
    const orderSrc = readFileSync(path.join(ROOT, "src/routes/order.$id.tsx"), "utf8");
    expect(checkoutSrc).not.toContain("45 minutes");
    expect(checkoutSrc).toContain("abandonUnpaidCheckout");
    expect(orderSrc).not.toContain("resumePayment");
    expect(orderSrc).toContain("isAbandonedOnlineCheckout");
  });
});

describe("Cart drawer layout & espresso scrollbar", () => {
  it("keeps both items and summary inside one scrollable container and styles scrollbars", () => {
    const drawerSrc = readFileSync(path.join(ROOT, "src/components/site/CartDrawer.tsx"), "utf8");
    const cssSrc = readFileSync(path.join(ROOT, "src/styles.css"), "utf8");
    expect(drawerSrc).toContain("scrollbar-atelier min-h-0 flex-1 overflow-y-auto");
    expect(drawerSrc).toContain("aspect-[4/5] w-24 shrink-0");
    expect(cssSrc).toContain("scrollbar-color: var(--scrollbar-thumb) var(--scrollbar-track)");
    expect(cssSrc).toContain("@supports not (scrollbar-color: auto)");
  });

  it("themes Sonner toast popups with Soft Velvet Pill colors", () => {
    const sonnerSrc = readFileSync(path.join(ROOT, "src/components/ui/sonner.tsx"), "utf8");
    const cssSrc = readFileSync(path.join(ROOT, "src/styles.css"), "utf8");
    expect(sonnerSrc).toContain('theme="dark"');
    expect(cssSrc).toContain('[data-sonner-toaster] [data-sonner-toast][data-styled="true"]');
    expect(cssSrc).toContain("border-radius: 16px");
  });
});

describe("No-refund policy agreement & unboxing video proof validation", () => {
  const validOrderPayload = {
    items: [{ product_id: "11111111-1111-1111-1111-111111111101", quantity: 1 }],
    customer: { name: "Ananya Rao", phone: "+919876543210", email: "ananya@example.com" },
    shipping: {
      line1: "14 Heritage Lane",
      line2: "",
      city: "Hubli",
      state: "Karnataka",
      pincode: "580023",
      country: "IN",
    },
    payment_method: "card" as const,
    coupon: "",
  };

  it("requires explicit checkout policy agreement on the server", () => {
    expect(orderSchema.safeParse(validOrderPayload).success).toBe(false);
    expect(orderSchema.safeParse({ ...validOrderPayload, policy_accepted: false }).success).toBe(
      false,
    );
    expect(orderSchema.safeParse({ ...validOrderPayload, policy_accepted: true }).success).toBe(
      true,
    );
  });

  it("accepts valid MP4, MOV, and WebM unboxing video headers and rejects non-video files", () => {
    const mp4 = new Uint8Array([
      0x00, 0x00, 0x00, 0x18, 0x66, 0x74, 0x79, 0x70, 0x6d, 0x70, 0x34, 0x32,
    ]);
    const mov = new Uint8Array([
      0x00, 0x00, 0x00, 0x14, 0x66, 0x74, 0x79, 0x70, 0x71, 0x74, 0x20, 0x20,
    ]);
    const webm = new Uint8Array([
      0x1a, 0x45, 0xdf, 0xa3, 0x9f, 0x42, 0x86, 0x81, 0x01, 0x42, 0xf7, 0x81,
    ]);
    const jpeg = new Uint8Array([
      0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01,
    ]);

    expect(inspectVideoMagicBytes(mp4)).toEqual({ ok: true, mime: "video/mp4", ext: "mp4" });
    expect(inspectVideoMagicBytes(mov)).toEqual({ ok: true, mime: "video/quicktime", ext: "mov" });
    expect(inspectVideoMagicBytes(webm)).toEqual({ ok: true, mime: "video/webm", ext: "webm" });
    expect(inspectVideoMagicBytes(jpeg).ok).toBe(false);
    expect(inspectVideoMagicBytes(new Uint8Array([1, 2, 3])).ok).toBe(false);
  });
});
