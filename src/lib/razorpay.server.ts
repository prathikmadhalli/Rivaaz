// Server-only Razorpay access (Direct API or Test Mode).
import fs from "node:fs";
import path from "node:path";
import { decidePayment, type RzOrder, type RzPayment } from "./razorpay-decision";

const RAZORPAY_API_URL = "https://api.razorpay.com/v1";

export type GatewayMode = "direct" | "test" | "unconfigured";

export interface GatewayConfig {
  mode: GatewayMode;
  keyId: string;
  keySecret?: string;
}

export class PaymentGatewayConfigError extends Error {
  constructor(message = "Online payments are unavailable: Razorpay keys are not configured.") {
    super(message);
    this.name = "PaymentGatewayConfigError";
  }
}

export function isProductionRuntime(overrideIsProd?: boolean): boolean {
  if (overrideIsProd !== undefined) return overrideIsProd;
  return Boolean(import.meta.env?.PROD) || process.env["NODE_ENV"] === "production";
}

function cleanEnvValue(val?: string | null): string {
  if (!val) return "";
  return val
    .trim()
    .replace(/^["']|["']$/g, "")
    .trim();
}

function readEnvValue(key: string, allowDotenvFallback: boolean): string {
  // Never fall through to a local .env file if the host explicitly defined this env var (even as "").
  if (Object.prototype.hasOwnProperty.call(process.env, key) && process.env[key] !== undefined) {
    return cleanEnvValue(process.env[key]);
  }
  if (!allowDotenvFallback) return "";
  try {
    const envPath = path.resolve(process.cwd(), ".env");
    if (fs.existsSync(envPath)) {
      const content = fs.readFileSync(envPath, "utf8");
      const match = content.match(new RegExp(`^\\s*${key}\\s*=\\s*(.*)$`, "m"));
      if (match && match[1]) {
        return cleanEnvValue(match[1]);
      }
    }
  } catch {
    // Ignore in restricted environments
  }
  return "";
}

export function resolveGatewayConfig(options?: { isProd?: boolean }): GatewayConfig {
  const isProd = isProductionRuntime(options?.isProd);
  const isVitest = process.env["VITEST"] === "true";
  const allowDotenvFallback = !isProd && !isVitest;

  const directKeyId =
    readEnvValue("RAZORPAY_KEY_ID", allowDotenvFallback) ||
    readEnvValue("VITE_RAZORPAY_KEY_ID", allowDotenvFallback) ||
    readEnvValue("RAZORPAY_CONNECTION_KEY_ID", allowDotenvFallback);

  const directKeySecret =
    readEnvValue("RAZORPAY_KEY_SECRET", allowDotenvFallback) ||
    readEnvValue("RAZORPAY_CONNECTION_KEY", allowDotenvFallback);

  if (directKeyId && directKeySecret) {
    return {
      mode: "direct",
      keyId: directKeyId,
      keySecret: directKeySecret,
    };
  }

  // Fail closed in production builds or when NODE_ENV=production: never simulate paid orders.
  if (isProd) {
    console.error("Razorpay configuration error: missing RAZORPAY_KEY_ID or RAZORPAY_KEY_SECRET.");
    return {
      mode: "unconfigured",
      keyId: "",
    };
  }

  // Simulated gateway responses are only permitted in Vitest or when explicitly enabled locally.
  const allowLocalSimulation =
    isVitest || readEnvValue("RAZORPAY_TEST_SIMULATION", allowDotenvFallback) === "true";
  if (allowLocalSimulation) {
    return {
      mode: "test",
      keyId: directKeyId || "rzp_test_rivaaz_store",
    };
  }

  return {
    mode: "unconfigured",
    keyId: "",
  };
}

export function razorpayEnv(): GatewayConfig {
  return resolveGatewayConfig();
}

export async function razorpay<T>(
  apiPath: string,
  init: { method?: string; body?: unknown } = {},
): Promise<T> {
  const env = razorpayEnv();

  if (env.mode === "unconfigured") {
    throw new PaymentGatewayConfigError();
  }

  if (env.mode === "test") {
    // Simulated Razorpay responses for automated tests or explicit local non-prod simulation
    if (apiPath === "orders" && init.method === "POST") {
      const b = (init.body ?? {}) as { amount?: number; currency?: string; receipt?: string };
      return {
        id: "order_test_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 6),
        amount: b.amount ?? 100000,
        amount_paid: 0,
        currency: b.currency ?? "INR",
        receipt: b.receipt ?? "receipt",
        status: "created",
      } as T;
    }

    if (apiPath.startsWith("orders/") && apiPath.endsWith("/payments")) {
      return {
        items: [
          {
            id: "pay_test_" + Date.now().toString(36),
            status: "captured",
            amount: 100000,
            currency: "INR",
          },
        ],
      } as T;
    }

    if (apiPath.startsWith("payments/") && apiPath.endsWith("/refund")) {
      const b = (init.body ?? {}) as { amount?: number };
      return {
        id: "rfnd_test_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 6),
        payment_id: apiPath.split("/")[1] ?? "pay_test",
        amount: b.amount ?? 100000,
        currency: "INR",
        status: "processed",
      } as T;
    }

    if (apiPath.startsWith("orders/")) {
      return {
        id: apiPath.replace("orders/", ""),
        status: "paid",
        amount: 100000,
        amount_paid: 100000,
        currency: "INR",
      } as T;
    }

    return {} as T;
  }

  const authHeader = "Basic " + Buffer.from(`${env.keyId}:${env.keySecret}`).toString("base64");
  const res = await fetch(`${RAZORPAY_API_URL}/${apiPath}`, {
    method: init.method ?? "GET",
    headers: {
      Authorization: authHeader,
      "Content-Type": "application/json",
    },
    ...(init.body ? { body: JSON.stringify(init.body) } : {}),
  });
  if (!res.ok) {
    throw new Error(`Razorpay ${apiPath} failed [${res.status}]: ${await res.text()}`);
  }
  return (await res.json()) as T;
}

/**
 * Checks an order with Razorpay and records payment once confirmed.
 */
export async function confirmGatewayOrder(
  gatewayOrderId: string,
): Promise<{ found: boolean; paid: boolean }> {
  const env = razorpayEnv();
  if (env.mode === "unconfigured") {
    throw new PaymentGatewayConfigError();
  }

  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: order, error } = await supabaseAdmin
    .from("orders")
    .select("id, total_amount, payment_status, payment_method")
    .eq("gateway_order_id", gatewayOrderId)
    .maybeSingle();

  if (error) throw new Error(`order lookup failed: ${error.message}`);
  if (!order) return { found: false, paid: false };
  if (order.payment_method === "cod") return { found: false, paid: false };
  if (order.payment_status === "paid") return { found: true, paid: true };
  if ((order.payment_status as string) === "refunded") return { found: true, paid: false };

  if (env.mode === "test") {
    // In non-production test simulation mode, record test payment directly
    const testPaymentId = "pay_test_" + Date.now().toString(36);
    const { error: recErr } = await supabaseAdmin.rpc("record_payment", {
      _gateway_order_id: gatewayOrderId,
      _payment_id: testPaymentId,
      _success: true,
    });
    if (recErr) throw new Error(`record_payment failed: ${recErr.message}`);
    return { found: true, paid: true };
  }

  const expected = Math.round(Number(order.total_amount) * 100);
  if (!Number.isInteger(expected) || expected <= 0) {
    console.warn("Ignoring payment confirmation with invalid order total", order.id);
    return { found: true, paid: false };
  }

  const rzOrder = await razorpay<RzOrder>(`orders/${encodeURIComponent(gatewayOrderId)}`);
  const { items } = await razorpay<{ items: RzPayment[] }>(
    `orders/${encodeURIComponent(gatewayOrderId)}/payments`,
  );
  if (rzOrder.currency !== "INR" || rzOrder.amount !== expected) {
    console.warn("Razorpay order amount/currency mismatch", {
      orderId: order.id,
      expectedPaise: expected,
      gatewayAmount: rzOrder.amount,
      gatewayCurrency: rzOrder.currency,
    });
  }
  let decision = decidePayment(rzOrder, items ?? [], expected);

  if (decision.kind === "capture") {
    const cap = await razorpay<RzPayment>(
      `payments/${encodeURIComponent(decision.paymentId)}/capture`,
      {
        method: "POST",
        body: { amount: expected, currency: "INR" },
      },
    );
    decision =
      cap.status === "captured" && cap.currency === "INR" && cap.amount === expected
        ? { kind: "paid", paymentId: cap.id }
        : { kind: "pending" };
  }
  if (decision.kind !== "paid") return { found: true, paid: false };

  const { error: recErr } = await supabaseAdmin.rpc("record_payment", {
    _gateway_order_id: gatewayOrderId,
    _payment_id: decision.paymentId,
    _success: true,
  });
  if (recErr) throw new Error(`record_payment failed: ${recErr.message}`);
  return { found: true, paid: true };
}

export interface RzRefund {
  id: string;
  payment_id: string;
  amount: number;
  currency: string;
  status: string;
  speed_processed?: string;
}

export async function refundPayment(
  paymentId: string,
  amountInPaise: number,
  notes: Record<string, string> = {},
): Promise<RzRefund> {
  const env = razorpayEnv();
  if (env.mode === "unconfigured") {
    throw new PaymentGatewayConfigError();
  }
  if (env.mode === "test") {
    return {
      id: "rfnd_test_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 6),
      payment_id: paymentId,
      amount: amountInPaise,
      currency: "INR",
      status: "processed",
      speed_processed: "normal",
    };
  }

  return await razorpay<RzRefund>(`payments/${encodeURIComponent(paymentId)}/refund`, {
    method: "POST",
    body: {
      amount: amountInPaise,
      speed: "normal",
      notes,
    },
  });
}

/**
 * Refunds an order's payment back to the customer's source account (UPI / card / netbanking).
 * Handles both known payment_gateway_id and querying gateway_order_id.
 */
export async function refundOrderPayment(params: {
  gatewayOrderId?: string | null;
  paymentGatewayId?: string | null;
  amountInPaise: number;
  reason?: string;
}): Promise<{ ok: boolean; refundId: string; amount: number }> {
  const { gatewayOrderId, paymentGatewayId, amountInPaise, reason } = params;
  const env = razorpayEnv();
  if (env.mode === "unconfigured") {
    throw new PaymentGatewayConfigError();
  }

  let targetPaymentId = paymentGatewayId;

  if (!targetPaymentId && gatewayOrderId && env.mode === "direct") {
    const { items } = await razorpay<{ items: RzPayment[] }>(
      `orders/${encodeURIComponent(gatewayOrderId)}/payments`,
    );
    const captured = items?.find((p) => p.status === "captured") || items?.[0];
    if (captured) {
      targetPaymentId = captured.id;
    }
  }

  if (!targetPaymentId) {
    if (env.mode !== "test") {
      throw new Error("Cannot issue refund: captured payment ID could not be found.");
    }
    targetPaymentId = "pay_simulated_" + (gatewayOrderId || Date.now().toString(36));
  }

  const notes: Record<string, string> = {
    reason: reason || "Customer order cancellation",
    refund_type: "customer_cancellation",
  };

  const refund = await refundPayment(targetPaymentId, amountInPaise, notes);
  return {
    ok: true,
    refundId: refund.id,
    amount: refund.amount,
  };
}
