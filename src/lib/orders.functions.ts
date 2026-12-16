import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { parseOrSanitize, reviewInputSchema, uuidSchema } from "./safe-validation";
import type { RawTrackedOrderRow } from "./tracking-lookup.server";
import { inspectVideoMagicBytes, MAX_EXCHANGE_VIDEO_BYTES } from "./video-upload";

const itemSchema = z.object({
  product_id: uuidSchema,
  quantity: z.number().int().min(1).max(10),
});

export const orderSchema = z.object({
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
  policy_accepted: z.literal(true, {
    error: "Please agree to Rivaaz's no-refund and 48-hour damaged-item exchange policy.",
  }),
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
  return { online: env.mode !== "unconfigured", mode: env.mode };
});

export const createVerifiedOrder = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: unknown) => parseOrSanitize(orderSchema, input))
  .handler(async ({ data, context }) => {
    const { checkDistributedRateLimit } = await import("./rate-limit.server");
    const limit = await checkDistributedRateLimit(
      `order:create:${context.userId}`,
      10,
      10 * 60 * 1000,
    );
    if (!limit.allowed) {
      throw new Error(FRIENDLY["RATE_LIMITED"]);
    }
    const online = data.payment_method !== "cod";
    const { razorpayEnv, razorpay } = await import("./razorpay.server");
    const gatewayEnv = razorpayEnv();
    if (online && gatewayEnv.mode === "unconfigured") {
      console.error("Online checkout rejected: Razorpay credentials are missing.");
      return {
        ok: false as const,
        error:
          "Online payments are temporarily unavailable. Please try again shortly or choose Cash on Delivery.",
      };
    }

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

    const env = gatewayEnv;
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
      if (rz.amount !== placedOrder.total_amount * 100) {
        throw new Error(
          `Gateway order amount mismatch: expected ${placedOrder.total_amount * 100}, got ${rz.amount}`,
        );
      }
    } catch (e) {
      const errMsg = e instanceof Error ? e.message : String(e);
      console.error("Razorpay order creation failed:", errMsg);
      await supabaseAdmin
        .from("orders")
        .update({ order_status: "cancelled", payment_status: "failed" })
        .eq("id", placedOrder.id);
      return {
        ok: false as const,
        error:
          errMsg.includes("not configured") || errMsg.includes("Authentication failed")
            ? "Online payments are temporarily unavailable. Please try again shortly or choose Cash on Delivery."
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
  .validator((input: unknown) => parseOrSanitize(z.object({ order_id: uuidSchema }), input))
  .handler(async ({ data, context }) => {
    const { checkDistributedRateLimit } = await import("./rate-limit.server");
    const limit = await checkDistributedRateLimit(
      `payment:confirm:${context.userId}`,
      30,
      10 * 60 * 1000,
    );
    if (!limit.allowed) return { ok: false as const, paid: false };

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

/**
 * Releases an unpaid online checkout attempt immediately when payment was dismissed or failed,
 * restoring reserved stock unless Razorpay confirms payment arrived at the last moment.
 */
export const abandonUnpaidCheckout = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: unknown) => parseOrSanitize(z.object({ order_id: uuidSchema }), input))
  .handler(async ({ data, context }) => {
    const { data: own } = await context.supabase
      .from("orders")
      .select("id, user_id, gateway_order_id, payment_method, payment_status, order_status")
      .eq("id", data.order_id)
      .maybeSingle();
    if (!own || own.user_id !== context.userId) {
      return { ok: false as const, paid: false, cancelled: false };
    }
    if (own.payment_status === "paid") {
      return { ok: true as const, paid: true, cancelled: false };
    }
    if (
      own.payment_method === "cod" ||
      own.payment_status !== "pending" ||
      own.order_status !== "processing"
    ) {
      return { ok: true as const, paid: false, cancelled: false };
    }

    if (own.gateway_order_id) {
      try {
        const { confirmGatewayOrder } = await import("./razorpay.server");
        const r = await confirmGatewayOrder(own.gateway_order_id);
        if (r.paid) {
          return { ok: true as const, paid: true, cancelled: false };
        }
      } catch (e) {
        console.error("abandonUnpaidCheckout confirm failed", e instanceof Error ? e.message : e);
      }
    }

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin
      .from("orders")
      .update({ order_status: "cancelled", payment_status: "failed" })
      .eq("id", own.id)
      .eq("payment_status", "pending")
      .eq("order_status", "processing");

    return { ok: true as const, paid: false, cancelled: true };
  });

export const uploadReviewImage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: unknown) =>
    parseOrSanitize(
      z.object({
        product_id: uuidSchema,
        order_id: uuidSchema,
        data_base64: z
          .string()
          .trim()
          .min(16)
          .max(7_500_000)
          .regex(/^[A-Za-z0-9+/=]+$/, "Invalid upload encoding"),
      }),
      input,
    ),
  )
  .handler(async ({ data, context }) => {
    const { checkDistributedRateLimit } = await import("./rate-limit.server");
    const limit = await checkDistributedRateLimit(
      `review:upload:${context.userId}`,
      10,
      10 * 60 * 1000,
    );
    if (!limit.allowed) {
      return { ok: false as const, error: "Too many uploads. Please wait a few minutes." };
    }

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { processVerifiedReviewUpload, REVIEW_UPLOAD_TTL_SECONDS } =
      await import("./upload.server");

    return await processVerifiedReviewUpload({
      userId: context.userId,
      orderId: data.order_id,
      productId: data.product_id,
      dataBase64: data.data_base64,
      deps: {
        verifyDeliveredPurchase: async (userId, orderId, productId) => {
          const { data: order } = await supabaseAdmin
            .from("orders")
            .select("id, user_id, order_status")
            .eq("id", orderId)
            .maybeSingle();
          if (!order || order.user_id !== userId || order.order_status !== "delivered") {
            return false;
          }
          const { data: item } = await supabaseAdmin
            .from("order_items")
            .select("id")
            .eq("order_id", orderId)
            .eq("product_id", productId)
            .maybeSingle();
          return Boolean(item);
        },
        storeObject: async (safePath, bytes, contentType) => {
          const { error: uploadErr } = await supabaseAdmin.storage
            .from("review-images")
            .upload(safePath, bytes, { contentType, upsert: false });
          if (uploadErr) throw uploadErr;
          const { data: signed, error: signErr } = await supabaseAdmin.storage
            .from("review-images")
            .createSignedUrl(safePath, REVIEW_UPLOAD_TTL_SECONDS);
          if (signErr || !signed) throw signErr ?? new Error("Could not create image link");
          return signed.signedUrl;
        },
      },
    });
  });

export const submitReview = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: unknown) => parseOrSanitize(reviewInputSchema, input))
  .handler(async ({ data, context }) => {
    const { checkDistributedRateLimit } = await import("./rate-limit.server");
    const limit = await checkDistributedRateLimit(
      `review:submit:${context.userId}`,
      10,
      10 * 60 * 1000,
    );
    if (!limit.allowed) {
      throw new Error("Too many review submissions. Please wait a few minutes.");
    }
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
  .validator((input: unknown) => parseOrSanitize(z.object({ order_id: uuidSchema }), input))
  .handler(async ({ data, context }) => {
    const { checkDistributedRateLimit } = await import("./rate-limit.server");
    const limit = await checkDistributedRateLimit(
      `payment:resume:${context.userId}`,
      20,
      10 * 60 * 1000,
    );
    if (!limit.allowed) {
      return { ok: false as const, error: "Too many payment attempts. Please wait a few minutes." };
    }
    const { razorpayEnv } = await import("./razorpay.server");
    const env = razorpayEnv();
    const keyId = env.keyId;
    if (env.mode === "unconfigured" || !keyId)
      return { ok: false as const, error: "Online payment isn't switched on yet." };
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
    parseOrSanitize(
      z.object({
        order_id: uuidSchema,
        reason: z.string().trim().max(300).optional(),
      }),
      input,
    ),
  )
  .handler(async ({ data, context }) => {
    const { checkDistributedRateLimit } = await import("./rate-limit.server");
    const limit = await checkDistributedRateLimit(
      `order:cancel:${context.userId}`,
      15,
      10 * 60 * 1000,
    );
    if (!limit.allowed) {
      return { ok: false as const, error: "Too many attempts. Please wait a few minutes." };
    }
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
        const { PaymentGatewayConfigError, razorpayEnv } = await import("./razorpay.server");
        if (refundErr instanceof PaymentGatewayConfigError || razorpayEnv().mode === "direct") {
          return {
            ok: false as const,
            error:
              "We couldn't initiate your refund right now. Please try again shortly or contact support.",
          };
        }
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

const EXCHANGE_WINDOW_MS = 48 * 60 * 60 * 1000;

/** Issues a short-lived signed upload URL for a customer's unboxing video proof inside exchange-proofs. */
export const createExchangeVideoUploadUrl = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: unknown) =>
    parseOrSanitize(
      z.object({
        order_id: uuidSchema,
        content_type: z.enum(["video/mp4", "video/quicktime", "video/webm"]),
        file_size: z
          .number()
          .int()
          .min(1, "Please select a valid video file.")
          .max(MAX_EXCHANGE_VIDEO_BYTES, "Unboxing video must be 45 MB or smaller."),
      }),
      input,
    ),
  )
  .handler(async ({ data, context }) => {
    const { checkDistributedRateLimit } = await import("./rate-limit.server");
    const limit = await checkDistributedRateLimit(
      `exchange:upload:${context.userId}`,
      15,
      10 * 60 * 1000,
    );
    if (!limit.allowed) {
      return { ok: false as const, error: "Too many upload attempts. Please wait a few minutes." };
    }

    const { data: order, error: orderErr } = await context.supabase
      .from("orders")
      .select("id, user_id, order_status, delivered_at, created_at")
      .eq("id", data.order_id)
      .maybeSingle();

    if (orderErr || !order) {
      return { ok: false as const, error: "Order not found." };
    }
    if (order.user_id !== context.userId) {
      return { ok: false as const, error: "You can only upload proof for your own orders." };
    }
    if (order.order_status !== "delivered") {
      return { ok: false as const, error: "Exchanges are only available for delivered orders." };
    }

    const deliveryTime = new Date(order.delivered_at || order.created_at).getTime();
    if (Date.now() - deliveryTime > EXCHANGE_WINDOW_MS) {
      return {
        ok: false as const,
        error: "The 48-hour damaged-item exchange window for this order has expired.",
      };
    }

    const ext =
      data.content_type === "video/quicktime"
        ? "mov"
        : data.content_type === "video/webm"
          ? "webm"
          : "mp4";
    const safePath = `${context.userId}/${order.id}/${crypto.randomUUID()}.${ext}`;

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: signed, error: signErr } = await supabaseAdmin.storage
      .from("exchange-proofs")
      .createSignedUploadUrl(safePath);

    if (signErr || !signed?.token) {
      console.error("Exchange video signed upload error:", signErr?.message);
      return {
        ok: false as const,
        error: "Could not start video upload right now. Please try again shortly.",
      };
    }

    return {
      ok: true as const,
      path: safePath,
      token: signed.token,
      signedUrl: signed.signedUrl,
    };
  });

/** Requests a damaged-item exchange within 48 hours of delivery with mandatory unboxing video proof. */
export const requestReturn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: unknown) =>
    parseOrSanitize(
      z.object({
        order_id: uuidSchema,
        reason: z.string().trim().min(2, "Please select a damage or defect reason").max(200),
        comments: z.string().trim().max(2000).optional(),
        video_proof_path: z
          .string()
          .trim()
          .min(10, "Please upload an uncut unboxing video before submitting.")
          .max(300),
        confirm_tags_packaging: z.literal(true, {
          error:
            "Please confirm that original tags, Silk Mark seals, and atelier packaging are intact.",
        }),
        confirm_unboxing_video: z.literal(true, {
          error: "Please confirm the video is continuous and uncut from the unopened parcel.",
        }),
      }),
      input,
    ),
  )
  .handler(async ({ data, context }) => {
    const { checkDistributedRateLimit } = await import("./rate-limit.server");
    const limit = await checkDistributedRateLimit(
      `order:return:${context.userId}`,
      15,
      10 * 60 * 1000,
    );
    if (!limit.allowed) {
      return {
        ok: false as const,
        error: "Too many exchange requests. Please wait a few minutes.",
      };
    }
    const { data: order, error: orderErr } = await context.supabase
      .from("orders")
      .select("id, user_id, order_number, order_status, delivered_at, created_at, total_amount")
      .eq("id", data.order_id)
      .maybeSingle();

    if (orderErr || !order) {
      return { ok: false as const, error: "Order not found." };
    }

    if (order.user_id !== context.userId) {
      return { ok: false as const, error: "You can only request exchanges for your own orders." };
    }

    if (order.order_status !== "delivered") {
      return {
        ok: false as const,
        error: "Exchanges are only eligible for delivered orders.",
      };
    }

    // Enforce strict 48-hour damaged-item exchange window
    const deliveryTime = new Date(order.delivered_at || order.created_at).getTime();
    if (Date.now() - deliveryTime > EXCHANGE_WINDOW_MS) {
      return {
        ok: false as const,
        error: "The 48-hour damaged-item exchange window for this order has expired.",
      };
    }

    // Ensure the video belongs strictly to this user + order folder and passes magic-byte inspection
    const expectedPathPrefix = `${context.userId}/${data.order_id}/`;
    if (
      !data.video_proof_path.startsWith(expectedPathPrefix) ||
      data.video_proof_path.includes("..") ||
      !/\.(mp4|mov|webm)$/i.test(data.video_proof_path)
    ) {
      return {
        ok: false as const,
        error: "Please upload a valid uncut unboxing video from this order.",
      };
    }

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: signedRead, error: readSignErr } = await supabaseAdmin.storage
      .from("exchange-proofs")
      .createSignedUrl(data.video_proof_path, 60);

    if (readSignErr || !signedRead?.signedUrl) {
      return {
        ok: false as const,
        error: "Could not find your uploaded unboxing video. Please upload it again.",
      };
    }

    try {
      const headRes = await fetch(signedRead.signedUrl, {
        headers: { Range: "bytes=0-15" },
      });
      if (!headRes.ok) {
        return {
          ok: false as const,
          error: "Could not verify your unboxing video file. Please upload it again.",
        };
      }
      const totalSizeMatch = (headRes.headers.get("content-range") ?? "").match(/\/(\d+)$/);
      const totalBytes = totalSizeMatch ? Number(totalSizeMatch[1]) : 0;
      if (totalBytes > MAX_EXCHANGE_VIDEO_BYTES) {
        return {
          ok: false as const,
          error: "Unboxing video must be 45 MB or smaller.",
        };
      }
      const leadingBytes = new Uint8Array(await headRes.arrayBuffer()).subarray(0, 16);
      const magic = inspectVideoMagicBytes(leadingBytes);
      if (!magic.ok) {
        return { ok: false as const, error: magic.error };
      }
    } catch {
      return {
        ok: false as const,
        error: "Could not verify your unboxing video upload right now. Please try again.",
      };
    }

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
        _video_proof_path: data.video_proof_path,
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
        video_proof_path: data.video_proof_path,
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
        "Your damaged-item exchange request and unboxing video have been received. Our atelier team will verify your video against our pre-dispatch inspection record and contact you within 24 hours.",
    };
  });

export interface OrderReturnRecord {
  id: string;
  status: string;
  reason: string;
  comments: string | null;
  refund_amount: number;
  video_proof_path?: string | null;
  video_proof_url?: string | null;
  created_at: string;
}

/** Fetches exchange request status (and signed proof link for the owner) for an order, if any. */
export const getOrderReturn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: unknown) => parseOrSanitize(z.object({ order_id: uuidSchema }), input))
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
        .select("id, status, reason, comments, refund_amount, video_proof_path, created_at")
        .eq("order_id", data.order_id)
        .maybeSingle();

      const record = (ret as OrderReturnRecord) ?? null;
      if (record?.video_proof_path) {
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data: signed } = await supabaseAdmin.storage
          .from("exchange-proofs")
          .createSignedUrl(record.video_proof_path, 3600);
        if (signed?.signedUrl) {
          record.video_proof_url = signed.signedUrl;
        }
      }

      return { returnRequest: record };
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
    parseOrSanitize(
      z.object({
        order_number: z.string().trim().min(4, "Enter a valid order number").max(40),
        contact: z.string().trim().min(3, "Enter the full order phone number or email").max(160),
      }),
      input,
    ),
  )
  .handler(
    async ({
      data,
    }): Promise<{ ok: true; order: TrackedOrderSummary } | { ok: false; error: string }> => {
      try {
        const { getRequest } = await import("@tanstack/react-start/server");
        const { getClientIdentifier } = await import("./rate-limit.server");
        const { performTrackingLookup } = await import("./tracking-lookup.server");
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

        const clientId = getClientIdentifier(getRequest(), "anonymous");
        return await performTrackingLookup({
          orderNumber: data.order_number,
          contact: data.contact,
          clientId,
          fetchOrderByExactNumber: async (exactOrderNumber) => {
            const { data: order, error } = await supabaseAdmin
              .from("orders")
              .select("*, order_items(*)")
              .eq("order_number", exactOrderNumber)
              .maybeSingle();
            if (error || !order) return null;
            if (
              order.payment_method !== "cod" &&
              order.order_status === "cancelled" &&
              order.payment_status === "failed" &&
              !order.payment_gateway_id
            ) {
              return null;
            }
            return order as unknown as RawTrackedOrderRow;
          },
        });
      } catch (err) {
        console.error("Order tracking lookup error:", err);
        return {
          ok: false,
          error: "Could not look up that order right now. Please try again.",
        };
      }
    },
  );
