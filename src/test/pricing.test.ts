import { describe, expect, it } from "vitest";
import { codAllowed, isValidIndianPincode, priceBreakdown, shippingFee } from "@/lib/pricing";

describe("shipping", () => {
  it("is free in India from ₹5,000 after discount", () => {
    expect(shippingFee(5000, "IN")).toBe(0);
  });
  it("costs ₹150 in India below ₹5,000", () => {
    expect(shippingFee(4999, "IN")).toBe(150);
  });
  it("costs ₹2,500 outside India", () => {
    expect(shippingFee(90000, "US")).toBe(2500);
  });
  it("uses the discounted subtotal for the free-shipping threshold", () => {
    const b = priceBreakdown({
      lines: [{ price: 5200, quantity: 1 }],
      coupon: { percent_off: 10, min_subtotal: 0 },
    });
    expect(b).toEqual({ subtotal: 5200, discount: 520, shipping: 150, total: 4830 });
  });
});

describe("coupons", () => {
  it("give nothing below their minimum", () => {
    const b = priceBreakdown({
      lines: [{ price: 9000, quantity: 1 }],
      coupon: { percent_off: 15, min_subtotal: 10000 },
    });
    expect(b.discount).toBe(0);
  });
});

describe("cash on delivery", () => {
  it("is allowed in India up to ₹25,000 when every saree allows it", () => {
    expect(codAllowed({ total: 25000, country: "IN", allItemsCod: true })).toBe(true);
  });
  it("is blocked above ₹25,000", () => {
    expect(codAllowed({ total: 25001, country: "IN", allItemsCod: true })).toBe(false);
  });
  it("is blocked outside India", () => {
    expect(codAllowed({ total: 1000, country: "AE", allItemsCod: true })).toBe(false);
  });
  it("is blocked when one saree has COD switched off", () => {
    expect(codAllowed({ total: 1000, country: "IN", allItemsCod: false })).toBe(false);
  });
});

describe("PIN codes", () => {
  it("accept 6 digits not starting with 0", () => {
    expect(isValidIndianPincode("560001")).toBe(true);
    expect(isValidIndianPincode("060001")).toBe(false);
    expect(isValidIndianPincode("56001")).toBe(false);
  });
});
