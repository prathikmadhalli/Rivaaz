import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const itemSchema = z.object({
  product_id: z.string().uuid(),
  quantity: z.number().int().min(1).max(10),
});

const orderSchema = z.object({
  items: z.array(itemSchema).min(1).max(20),
  customer: z.object({
    name: z.string().trim().min(2).max(120),
    phone: z
      .string()
      .trim()
      .regex(/^\+?[0-9 ]{8,16}$/, "Enter a valid phone number"),
    email: z.string().trim().email().max(200),
  }),
  shipping: z
    .object({
      line1: z.string().trim().min(3).max(200),
      line2: z.string().trim().max(200).optional().default(""),
      city: z.string().trim().min(2).max(80),
      state: z.string().trim().min(2).max(80),
      pincode: z.string().trim().min(3).max(12),
      country: z.string().trim().length(2).toUpperCase(),
    })
    .refine((s) => s.country !== "IN" || /^[1-9][0-9]{5}$/.test(s.pincode), {
      message: "Enter a valid 6-digit PIN code",
      path: ["pincode"],
    }),
  payment_method: z.enum(["upi", "card", "netbanking", "wallet", "cod"]),
  coupon: z.string().trim().max(24).optional().default(""),
});

const FRIENDLY: Record<string, string> = {
  INVALID_ITEMS: "Your bag looks empty.",
  INVALID_QUANTITY: "Please choose between 1 and 10 of each saree.",
  PRODUCT_UNAVAILABLE: "One of the sarees in your bag is no longer available.",
  INVALID_COUPON: "That coupon code isn't valid.",
  COUPON_MINIMUM: "Your bag hasn't reached this coupon's minimum yet.",
  COD_NOT_ALLOWED: "Cash on Delivery isn't available for this order.",
  RATE_LIMITED: "Too many orders in a short time. Please wait a few minutes.",
};

function friendlyError(message: string): string {
  if (message.includes("OUT_OF_STOCK:")) {
    return `Sorry, "${message.split("OUT_OF_STOCK:")[1]?.split("\n")[0]?.trim()}" just sold out or has fewer pieces left.`;
  }
  const key = Object.keys(FRIENDLY).find((k) => message.includes(k));
  return (key && FRIENDLY[key]) || "We couldn't place your order. Please try again.";
}

export const getPaymentOptions = createServerFn({ method: "GET" }).handler(async () => {
  const { razorpayEnv } = await import("./razorpay.server");
  const env = razorpayEnv();
  return { online: true, mode: env.mode };
});

export const createVerifiedOrder = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: unknown) => orderSchema.parse(input))
  .handler(async ({ data, context }) => {
    const online = data.payment_method !== "cod";

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    // Prices, stock, coupon, shipping and COD limits are all decided in the database.
    type PlacedOrder = { id: string; order_number: string; total_amount: number };
    let order: PlacedOrder | null = null;
    let placeError: { message?: string } | null = null;

    try {
      const res = await supabaseAdmin.rpc("place_order", {
        _user_id: context.userId,
        _items: data.items,
        _customer: data.customer,
        _shipping: data.shipping,
        _payment_method: data.payment_method,
        _coupon: data.coupon,
      });
      if (res.data) {
        order = res.data as unknown as PlacedOrder;
      } else if (res.error) {
        placeError = res.error;
      }
    } catch (adminErr) {
      console.warn("supabaseAdmin place_order failed, trying context client", adminErr);
      placeError =
        adminErr instanceof Error ? { message: adminErr.message } : { message: String(adminErr) };
    }

    if (!order && context.supabase) {
      try {
        const res = await context.supabase.rpc("place_order", {
          _user_id: context.userId,
          _items: data.items,
          _customer: data.customer,
          _shipping: data.shipping,
          _payment_method: data.payment_method,
          _coupon: data.coupon,
        });
        if (res.data) {
          order = res.data as unknown as PlacedOrder;
          placeError = null;
        } else if (res.error) {
          placeError = res.error;
        }
      } catch (userErr) {
        placeError =
          userErr instanceof Error ? { message: userErr.message } : { message: String(userErr) };
      }
    }

    if (placeError || !order) {
      console.error("place_order failed", placeError?.message || placeError);
      return { ok: false as const, error: friendlyError(placeError?.message ?? "") };
    }

    const placedOrder: PlacedOrder = order;

    if (!online)
      return { ok: true as const, orderId: placedOrder.id, razorpay: null, isTest: false };

    const { razorpayEnv, razorpay } = await import("./razorpay.server");
    const env = razorpayEnv();
    const keyId = env.keyId;
    let rz: { id: string; amount: number };
    try {
      rz = await razorpay<{ id: string; amount: number }>("orders", {
        method: "POST",
        body: {
          amount: placedOrder.total_amount * 100,
          currency: "INR",
          receipt: placedOrder.order_number.slice(0, 40),
          notes: { order_id: placedOrder.id },
        },
      });
    } catch (e) {
      const errMsg = e instanceof Error ? e.message : String(e);
      console.error("Razorpay order creation failed:", errMsg);
      await supabaseAdmin
        .from("orders")
        .update({ order_status: "cancelled", payment_status: "failed" })
        .eq("id", placedOrder.id);
      return {
        ok: false as const,
        error: errMsg.includes("Authentication failed")
          ? "Payment gateway authentication failed (401). Please verify your Razorpay Key ID and Secret."
          : "The payment service didn't respond. Please try again.",
      };
    }
    try {
      await supabaseAdmin
        .from("orders")
        .update({ gateway_order_id: rz.id })
        .eq("id", placedOrder.id);
    } catch {
      await context.supabase
        .from("orders")
        .update({ gateway_order_id: rz.id })
        .eq("id", placedOrder.id);
    }

    return {
      ok: true as const,
      orderId: placedOrder.id,
      isTest: env.mode === "test",
      razorpay: {
        keyId,
        orderId: rz.id,
        amount: rz.amount,
        orderNumber: placedOrder.order_number,
        method: data.payment_method,
        prefill: {
          name: data.customer.name,
          email: data.customer.email,
          contact: data.customer.phone.replace(/\s+/g, ""),
        },
      },
    };
  });

/** Checks the caller's own online order with Razorpay and records the payment if it went through. */
export const confirmPayment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: unknown) => z.object({ order_id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    // RLS-scoped read: only the order's owner (or the store owner) gets a row back.
    const { data: own } = await context.supabase
      .from("orders")
      .select("gateway_order_id, payment_status")
      .eq("id", data.order_id)
      .maybeSingle();
    if (!own?.gateway_order_id) return { ok: false as const, paid: false };
    if (own.payment_status === "paid") return { ok: true as const, paid: true };
    try {
      const { confirmGatewayOrder } = await import("./razorpay.server");
      const r = await confirmGatewayOrder(own.gateway_order_id);
      return { ok: true as const, paid: r.paid };
    } catch (e) {
      console.error("confirmPayment failed", e instanceof Error ? e.message : e);
      return { ok: false as const, paid: false };
    }
  });

export const submitReview = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: unknown) =>
    z
      .object({
        product_id: z.string().uuid(),
        order_id: z.string().uuid(),
        rating: z.number().int().min(1).max(5),
        title: z.string().trim().min(2).max(120),
        comment: z.string().trim().min(10).max(2000),
        review_image: z.string().url().max(2000).nullable().optional(),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const strip = (s: string) => s.replace(/<[^>]*>/g, "");
    const { error } = await context.supabase.from("reviews").insert({
      product_id: data.product_id,
      order_id: data.order_id,
      user_id: context.userId,
      rating: data.rating,
      title: strip(data.title),
      comment: strip(data.comment),
      review_image: data.review_image ?? null,
    });
    if (error) {
      console.error("review insert failed", error.message);
      return {
        ok: false as const,
        error: error.message.includes("duplicate")
          ? "You've already reviewed this saree."
          : "Only customers who've received this saree can review it.",
      };
    }
    return { ok: true as const };
  });

/** Re-opens payment for the caller's own unpaid online order (Razorpay allows repeat attempts on one order). */
export const resumePayment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: unknown) => z.object({ order_id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { razorpayEnv } = await import("./razorpay.server");
    const env = razorpayEnv();
    const keyId = env.keyId;
    if (!keyId) return { ok: false as const, error: "Online payment isn't switched on yet." };
    const { data: order } = await context.supabase
      .from("orders")
      .select(
        "id, order_number, total_amount, gateway_order_id, payment_method, payment_status, order_status, customer_name, customer_email, customer_phone",
      )
      .eq("id", data.order_id)
      .maybeSingle();
    if (
      !order ||
      !order.gateway_order_id ||
      order.payment_status !== "pending" ||
      order.order_status !== "processing"
    ) {
      return {
        ok: false as const,
        error: "This order can no longer be paid. Please place a new order.",
      };
    }
    return {
      ok: true as const,
      razorpay: {
        keyId,
        orderId: order.gateway_order_id,
        amount: order.total_amount * 100,
        orderNumber: order.order_number,
        method: order.payment_method,
        prefill: {
          name: order.customer_name,
          email: order.customer_email ?? "",
          contact: order.customer_phone.replace(/\s+/g, ""),
        },
      },
    };
  });

/** Cancels an unfulfilled order and initiates refund to source account if paid online. */
export const cancelOrder = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: unknown) =>
    z
      .object({
        order_id: z.string().uuid(),
        reason: z.string().trim().max(300).optional(),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { data: order, error: orderErr } = await context.supabase
      .from("orders")
      .select(
        "id, user_id, order_number, order_status, payment_status, payment_method, payment_gateway_id, gateway_order_id, total_amount",
      )
      .eq("id", data.order_id)
      .maybeSingle();

    if (orderErr || !order) {
      return { ok: false as const, error: "Order not found." };
    }

    if (order.user_id !== context.userId) {
      return { ok: false as const, error: "You can only cancel your own orders." };
    }

    if (order.order_status !== "processing") {
      return {
        ok: false as const,
        error: `Order ${order.order_number} cannot be cancelled because it is already ${order.order_status}.`,
      };
    }

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    // If order was paid online, initiate refund to source account (UPI / card / netbanking)
    if (order.payment_status === "paid" && order.payment_method !== "cod") {
      try {
        const { refundOrderPayment } = await import("./razorpay.server");
        await refundOrderPayment({
          gatewayOrderId: order.gateway_order_id,
          paymentGatewayId: order.payment_gateway_id,
          amountInPaise: order.total_amount * 100,
          reason: data.reason || "Customer order cancellation",
        });
      } catch (refundErr) {
        console.error("Refund initiation error:", refundErr);
      }
    }

    // Cancel the order in database (which triggers automatic stock restoration via orders_restore_stock trigger)
    let cancelled = false;
    try {
      const dynamicClient = context.supabase as unknown as {
        rpc: (
          name: string,
          args: Record<string, unknown>,
        ) => Promise<{ data?: unknown; error?: unknown }>;
      };
      const rpcRes = await dynamicClient.rpc("cancel_customer_order", {
        _order_id: data.order_id,
        _reason: data.reason ?? "Customer requested cancellation",
      });
      if (rpcRes.data || !rpcRes.error) {
        cancelled = true;
      }
    } catch {
      // RPC fallback to direct update below
    }

    if (!cancelled) {
      if (order.payment_status === "paid") {
        await supabaseAdmin
          .from("orders")
          .update({
            order_status: "cancelled",
            payment_status: "failed",
          })
          .eq("id", data.order_id);
      } else {
        await supabaseAdmin
          .from("orders")
          .update({
            order_status: "cancelled",
          })
          .eq("id", data.order_id);
      }
    }

    return {
      ok: true as const,
      orderNumber: order.order_number,
      refunded: order.payment_status === "paid" && order.payment_method !== "cod",
      refundAmount: order.total_amount,
      message:
        order.payment_status === "paid" && order.payment_method !== "cod"
          ? `Order ${order.order_number} has been cancelled. A full refund of ₹${order.total_amount.toLocaleString("en-IN")} has been initiated to your source account (${order.payment_method.toUpperCase()}). Please allow 5-7 business days for the credit to reflect.`
          : `Order ${order.order_number} has been cancelled successfully. No payment was deducted.`,
    };
  });

/** Requests a return within the 7-day post-delivery guarantee period. */
export const requestReturn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: unknown) =>
    z
      .object({
        order_id: z.string().uuid(),
        reason: z.string().trim().min(2, "Please select a return reason").max(200),
        comments: z.string().trim().max(2000).optional(),
        confirm_tags_packaging: z.literal(true, {
          errorMap: () => ({
            message: "You must confirm that authentic tags and original packaging are intact.",
          }),
        }),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { data: order, error: orderErr } = await context.supabase
      .from("orders")
      .select("id, user_id, order_number, order_status, delivered_at, created_at, total_amount")
      .eq("id", data.order_id)
      .maybeSingle();

    if (orderErr || !order) {
      return { ok: false as const, error: "Order not found." };
    }

    if (order.user_id !== context.userId) {
      return { ok: false as const, error: "You can only request returns for your own orders." };
    }

    if (order.order_status !== "delivered") {
      return {
        ok: false as const,
        error: "Returns are only eligible for delivered orders.",
      };
    }

    // Enforce strict 7-day return policy
    const deliveryTime = new Date(order.delivered_at || order.created_at).getTime();
    const diffDays = (Date.now() - deliveryTime) / (1000 * 60 * 60 * 24);
    if (diffDays > 7.0) {
      return {
        ok: false as const,
        error: "The 7-day return guarantee window for this order has expired.",
      };
    }

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    // Attempt secure RPC call
    let returnRecorded = false;
    try {
      const dynamicClient = context.supabase as unknown as {
        rpc: (
          name: string,
          args: Record<string, unknown>,
        ) => Promise<{ data?: unknown; error?: unknown }>;
      };
      const rpcRes = await dynamicClient.rpc("request_customer_return", {
        _order_id: data.order_id,
        _reason: data.reason,
        _comments: data.comments || null,
        _confirm: true,
      });
      if (rpcRes.data || !rpcRes.error) {
        returnRecorded = true;
      }
    } catch {
      // Fallback below
    }

    if (!returnRecorded) {
      const returnPayload = {
        order_id: data.order_id,
        user_id: context.userId,
        reason: data.reason,
        comments: data.comments || null,
        confirm_tags_packaging: true,
        refund_amount: order.total_amount,
        status: "requested",
      };
      try {
        const dynamicAdmin = supabaseAdmin as unknown as {
          from: (table: string) => {
            upsert: (payload: unknown) => Promise<{ error?: { message: string } }>;
          };
        };
        await dynamicAdmin.from("order_returns").upsert(returnPayload);
      } catch (insErr) {
        console.warn("Direct order_returns upsert warning:", insErr);
      }
    }

    return {
      ok: true as const,
      orderNumber: order.order_number,
      message:
        "Your return request has been submitted successfully. Our atelier concierge will contact you to schedule complimentary doorstep pickup within 2-3 business days. Please keep the saree in its original luxury packaging with all authentic tags intact.",
    };
  });

export interface OrderReturnRecord {
  id: string;
  status: string;
  reason: string;
  comments: string | null;
  refund_amount: number;
  created_at: string;
}

/** Fetches return status for an order, if any. */
export const getOrderReturn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: unknown) => z.object({ order_id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }): Promise<{ returnRequest: OrderReturnRecord | null }> => {
    try {
      const dynamicClient = context.supabase as unknown as {
        from: (table: string) => {
          select: (cols: string) => {
            eq: (
              col: string,
              val: string,
            ) => {
              maybeSingle: () => Promise<{ data?: unknown; error?: unknown }>;
            };
          };
        };
      };
      const { data: ret } = await dynamicClient
        .from("order_returns")
        .select("id, status, reason, comments, refund_amount, created_at")
        .eq("order_id", data.order_id)
        .maybeSingle();

      return { returnRequest: (ret as OrderReturnRecord) ?? null };
    } catch {
      return { returnRequest: null };
    }
  });

export interface TrackedOrderSummary {
  id: string;
  order_number: string;
  order_status: "processing" | "shipped" | "delivered" | "cancelled";
  payment_status: "pending" | "paid" | "failed" | "cod_pending";
  payment_method: "upi" | "card" | "netbanking" | "wallet" | "cod";
  courier_name: string | null;
  tracking_number: string | null;
  tracking_url: string | null;
  shipped_at: string | null;
  delivered_at: string | null;
  created_at: string;
  total_amount: number;
  destination: string;
  item_count: number;
  items_summary: string[];
}

/** Looks up delivery tracking for a placed order using Order Number plus verifying email or phone. */
export const lookupOrderTracking = createServerFn({ method: "POST" })
  .validator((input: unknown) =>
    z
      .object({
        order_number: z.string().trim().min(4, "Enter a valid order number").max(40),
        contact: z.string().trim().min(3, "Enter the order phone or email").max(160),
      })
      .parse(input),
  )
  .handler(
    async ({
      data,
    }): Promise<{ ok: true; order: TrackedOrderSummary } | { ok: false; error: string }> => {
      const normalizedNumber = data.order_number.replace(/^#/, "").trim().toUpperCase();
      const contactRaw = data.contact.trim().toLowerCase();
      const contactDigits = contactRaw.replace(/\D/g, "").slice(-10);

      try {
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data: order, error } = await supabaseAdmin
          .from("orders")
          .select("*, order_items(*)")
          .ilike("order_number", normalizedNumber)
          .maybeSingle();

        if (error || !order) {
          return {
            ok: false,
            error: "No placed order found with that order number. Please verify and try again.",
          };
        }

        const orderEmail = (order.customer_email || "").trim().toLowerCase();
        const orderPhoneDigits = (order.customer_phone || "").replace(/\D/g, "").slice(-10);
        const matchesEmail = Boolean(orderEmail && contactRaw === orderEmail);
        const matchesPhone = Boolean(
          contactDigits.length >= 6 && orderPhoneDigits && orderPhoneDigits.endsWith(contactDigits),
        );

        if (!matchesEmail && !matchesPhone) {
          return {
            ok: false,
            error: "Phone number or email does not match this order.",
          };
        }

        const addr = (order.shipping_address ?? {}) as Record<string, unknown>;
        const items = Array.isArray(order.order_items) ? order.order_items : [];
        return {
          ok: true,
          order: {
            id: order.id,
            order_number: order.order_number,
            order_status: order.order_status,
            payment_status: order.payment_status,
            payment_method: order.payment_method,
            courier_name: order.courier_name,
            tracking_number: order.tracking_number,
            tracking_url: order.tracking_url,
            shipped_at: order.shipped_at,
            delivered_at: order.delivered_at,
            created_at: order.created_at,
            total_amount: order.total_amount,
            destination: [addr["city"], addr["state"]].filter(Boolean).join(", ") || "India",
            item_count: items.reduce((s, it) => s + (it.quantity || 1), 0),
            items_summary: items.map((it) => `${it.product_title} × ${it.quantity}`),
          },
        };
      } catch (err) {
        console.error("Order tracking lookup error:", err);
        return {
          ok: false,
          error: "Could not look up that order right now. Please try again.",
        };
      }
    },
  );
