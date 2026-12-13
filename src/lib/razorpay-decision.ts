// Decides, from what Razorpay reports, whether an order is paid. Pure so it can be tested.

export interface RzOrder {
  id: string;
  status: string; // created | attempted | paid
  amount: number;
  amount_paid: number;
  currency: string;
}

export interface RzPayment {
  id: string;
  status: string; // created | authorized | captured | refunded | failed
  amount: number;
  currency: string;
}

export type PaymentDecision =
  | { kind: "paid"; paymentId: string }
  | { kind: "capture"; paymentId: string }
  | { kind: "pending" };

/** expectedPaise is the total we stored for the order, in paise. */
export function decidePayment(
  order: RzOrder,
  payments: RzPayment[],
  expectedPaise: number,
): PaymentDecision {
  if (!Number.isInteger(expectedPaise) || expectedPaise <= 0) return { kind: "pending" };
  if (order.currency !== "INR" || order.amount !== expectedPaise) return { kind: "pending" };

  const matches = (p: RzPayment) => p.currency === "INR" && p.amount === expectedPaise;
  const captured = payments.find((p) => p.status === "captured" && matches(p));
  if (captured && (order.status === "paid" ? order.amount_paid === expectedPaise : true)) {
    return { kind: "paid", paymentId: captured.id };
  }
  if (order.status === "paid") return { kind: "pending" }; // paid but amounts don't line up: leave for the owner

  const authorized = payments.find((p) => p.status === "authorized" && matches(p));
  if (authorized) return { kind: "capture", paymentId: authorized.id };
  return { kind: "pending" };
}
