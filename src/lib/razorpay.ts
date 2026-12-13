// Loads Razorpay's hosted checkout in the browser.

export interface RazorpayHandoff {
  keyId: string;
  orderId: string;
  amount: number;
  orderNumber: string;
  method: "upi" | "card" | "netbanking" | "wallet" | "cod";
  prefill: { name: string; email: string; contact: string };
}

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => {
      open: () => void;
      on: (e: string, cb: (res: { error?: { description?: string } }) => void) => void;
    };
  }
}

let loader: Promise<void> | null = null;
function loadScript(): Promise<void> {
  if (window.Razorpay) return Promise.resolve();
  loader ??= new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "https://checkout.razorpay.com/v1/checkout.js";
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => {
      loader = null;
      reject(new Error("Could not load the payment window. Check your connection."));
    };
    document.body.appendChild(s);
  });
  return loader;
}

export type RazorpayOutcome =
  { status: "submitted" } | { status: "dismissed" } | { status: "failed"; errorMessage: string };

/**
 * Opens the payment window. Resolves with how the modal finished so callers can
 * confirm payment with the server and keep the cart intact if unpaid.
 */
export async function openRazorpay(
  h: RazorpayHandoff,
  onFailed?: (message: string) => void,
): Promise<RazorpayOutcome> {
  await loadScript();
  return new Promise((resolve) => {
    let settled = false;
    let outcome: RazorpayOutcome = { status: "dismissed" };
    const done = (result: RazorpayOutcome) => {
      if (settled) return;
      settled = true;
      resolve(result);
    };
    const rz = new window.Razorpay!({
      key: h.keyId,
      order_id: h.orderId,
      amount: h.amount,
      currency: "INR",
      name: "Rivaaz (रिवाज़)",
      description: `Order ${h.orderNumber}`,
      prefill: { ...h.prefill, ...(h.method === "wallet" ? {} : { method: h.method }) },
      theme: { color: "#584632" },
      handler: () => {
        outcome = { status: "submitted" };
        done(outcome);
      },
      modal: { ondismiss: () => done(outcome) },
    });
    rz.on("payment.failed", (res) => {
      const msg = res.error?.description ?? "The payment didn't go through.";
      outcome = { status: "failed", errorMessage: msg };
      onFailed?.(msg);
    });
    rz.open();
  });
}
