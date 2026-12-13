import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Order, OrderItem, OrderStatus, PaymentMethod, PaymentStatus } from "./types";

import { resolveImage, signImagePaths } from "./images";

export type OrderWithItems = Order & { order_items: OrderItem[] };

async function withItemPhotos(list: OrderWithItems[]): Promise<OrderWithItems[]> {
  const links = await signImagePaths(
    list.flatMap((o) => o.order_items.map((it) => it.product_image)),
  );
  return list.map((o) => ({
    ...o,
    order_items: o.order_items.map((it) => ({
      ...it,
      product_image: resolveImage(links, it.product_image) || null,
    })),
  }));
}

/** True when an online checkout attempt failed or was closed without ever paying. */
export function isAbandonedOnlineCheckout(order: {
  payment_method: PaymentMethod;
  order_status: OrderStatus;
  payment_status: PaymentStatus;
  payment_gateway_id?: string | null;
}): boolean {
  return (
    order.payment_method !== "cod" &&
    order.order_status === "cancelled" &&
    order.payment_status === "failed" &&
    !order.payment_gateway_id
  );
}

export const myOrdersQuery = (userId: string) =>
  queryOptions({
    queryKey: ["my-orders", userId],
    queryFn: async (): Promise<OrderWithItems[]> => {
      const { data, error } = await supabase
        .from("orders")
        .select("*, order_items(*)")
        .eq("user_id", userId)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return withItemPhotos((data ?? []).filter((o) => !isAbandonedOnlineCheckout(o)));
    },
  });

export const orderQuery = (id: string) =>
  queryOptions({
    queryKey: ["order", id],
    queryFn: async (): Promise<OrderWithItems | null> => {
      const { data, error } = await supabase
        .from("orders")
        .select("*, order_items(*)")
        .eq("id", id)
        .maybeSingle();
      if (error) throw error;
      if (!data) return null;
      const [withLinks] = await withItemPhotos([data]);
      return withLinks ?? null;
    },
    refetchInterval: 30_000,
  });

export const PAYMENT_LABEL: Record<PaymentMethod, string> = {
  upi: "UPI",
  card: "Credit / Debit card",
  netbanking: "Net banking",
  wallet: "Wallet, EMI or Pay Later",
  cod: "Cash on Delivery",
};

export const PAYMENT_STATUS_LABEL: Record<PaymentStatus, string> = {
  pending: "Awaiting payment",
  paid: "Paid",
  failed: "Payment failed",
  cod_pending: "Pay on delivery",
};

export const ORDER_STATUS_LABEL: Record<OrderStatus, string> = {
  processing: "Processing",
  shipped: "Shipped",
  delivered: "Delivered",
  cancelled: "Cancelled",
};

export const ORDER_STEPS: OrderStatus[] = ["processing", "shipped", "delivered"];

export interface ReturnEligibility {
  eligible: boolean;
  daysRemaining: number;
  isExpired: boolean;
  deliveryDate: Date;
  statusLabel: string;
}

export function getReturnEligibility(order: {
  order_status: OrderStatus;
  delivered_at?: string | null;
  created_at: string;
}): ReturnEligibility {
  const deliveryDate = order.delivered_at
    ? new Date(order.delivered_at)
    : new Date(order.created_at);
  const now = new Date();
  const diffMs = now.getTime() - deliveryDate.getTime();
  const diffDays = diffMs / (1000 * 60 * 60 * 24);
  const daysRemaining = Math.max(0, Math.ceil(7 - diffDays));
  const isExpired = diffDays > 7.0;

  if (order.order_status !== "delivered") {
    return {
      eligible: false,
      daysRemaining: 7,
      isExpired: false,
      deliveryDate,
      statusLabel: "Returns open once delivery is completed",
    };
  }

  return {
    eligible: !isExpired,
    daysRemaining,
    isExpired,
    deliveryDate,
    statusLabel: isExpired
      ? "7-day return guarantee has expired"
      : `${daysRemaining} day${daysRemaining === 1 ? "" : "s"} left for 7-day return`,
  };
}

export const RETURN_REASONS = [
  "Color or shade differs from imagery",
  "Fabric drape or texture preference",
  "Product received with flaw or damage",
  "Ordered multiple styles to try at home",
  "Occasion passed / delayed delivery",
  "Other reason",
] as const;

export const CANCELLATION_REASONS = [
  "Changed my mind",
  "Ordered by mistake / duplicate",
  "Need to update shipping address or phone",
  "Selected incorrect saree / color",
  "Delivery timeframe too long",
  "Other reason",
] as const;

/** Calls an authenticated server function and refreshes the Supabase session once if rejected as unauthorized. */
export async function withSessionRefresh<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    if (
      !/unauthorized|invalid token|missing authorization|no authorization header/i.test(message)
    ) {
      throw err;
    }
    const { data, error } = await supabase.auth.refreshSession();
    if (error || !data.session?.access_token) {
      throw err;
    }
    return await fn();
  }
}

/** Maps low-level auth or RPC exceptions on customer order actions into clear user messages. */
export function formatOrderActionError(err: unknown, fallback: string): string {
  const message = err instanceof Error ? err.message : fallback;
  if (/unauthorized|invalid token|missing authorization|no authorization header/i.test(message)) {
    return "Your session has expired. Please sign in again to continue.";
  }
  return message || fallback;
}
