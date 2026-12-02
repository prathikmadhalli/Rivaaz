import { describe, expect, it } from "vitest";
import { mergeLines } from "@/lib/cart";

describe("bag sync on sign-in", () => {
  it("does not double a saree already in both the saved and local bag", () => {
    expect(
      mergeLines([{ product_id: "a", quantity: 1 }], [{ product_id: "a", quantity: 1 }]),
    ).toEqual([{ product_id: "a", quantity: 1 }]);
  });
  it("keeps sarees that are only in one of the bags", () => {
    const merged = mergeLines(
      [{ product_id: "a", quantity: 2 }],
      [{ product_id: "b", quantity: 1 }],
    );
    expect(merged).toEqual([
      { product_id: "a", quantity: 2 },
      { product_id: "b", quantity: 1 },
    ]);
  });
  it("never goes above 10 of one saree", () => {
    expect(mergeLines([{ product_id: "a", quantity: 12 }], [])[0]?.quantity).toBe(10);
  });
});
