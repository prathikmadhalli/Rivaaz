import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { isAbandonedOnlineCheckout } from "@/lib/orders";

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
