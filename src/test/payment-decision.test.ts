import { describe, expect, it } from "vitest";
import { decidePayment, type RzOrder, type RzPayment } from "@/lib/razorpay-decision";

const order = (o: Partial<RzOrder> = {}): RzOrder => ({
  id: "order_1",
  status: "paid",
  amount: 500000,
  amount_paid: 500000,
  currency: "INR",
  ...o,
});
const pay = (p: Partial<RzPayment> = {}): RzPayment => ({
  id: "pay_1",
  status: "captured",
  amount: 500000,
  currency: "INR",
  ...p,
});

describe("online payment confirmation", () => {
  it("marks paid when Razorpay reports the full ₹5,000 captured", () => {
    expect(decidePayment(order(), [pay()], 500000)).toEqual({ kind: "paid", paymentId: "pay_1" });
  });
  it("never marks paid when Razorpay's order amount differs from our total", () => {
    expect(
      decidePayment(order({ amount: 100, amount_paid: 100 }), [pay({ amount: 100 })], 500000),
    ).toEqual({ kind: "pending" });
  });
  it("never marks paid when the captured payment is for a smaller amount", () => {
    expect(
      decidePayment(order({ status: "attempted", amount_paid: 0 }), [pay({ amount: 100 })], 500000),
    ).toEqual({ kind: "pending" });
  });
  it("stays pending after a failed attempt", () => {
    expect(
      decidePayment(
        order({ status: "attempted", amount_paid: 0 }),
        [pay({ status: "failed" })],
        500000,
      ),
    ).toEqual({ kind: "pending" });
  });
  it("asks to capture an authorized payment of the right amount", () => {
    expect(
      decidePayment(
        order({ status: "attempted", amount_paid: 0 }),
        [pay({ status: "authorized" })],
        500000,
      ),
    ).toEqual({ kind: "capture", paymentId: "pay_1" });
  });
  it("stays pending when nothing has been paid yet", () => {
    expect(decidePayment(order({ status: "created", amount_paid: 0 }), [], 500000)).toEqual({
      kind: "pending",
    });
  });
  it("never marks paid for zero or negative expected paise", () => {
    expect(decidePayment(order({ amount: 0, amount_paid: 0 }), [pay({ amount: 0 })], 0)).toEqual({
      kind: "pending",
    });
    expect(decidePayment(order({ amount: -100, amount_paid: -100 }), [], -100)).toEqual({
      kind: "pending",
    });
  });
});
