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

/**
 * Opens the payment window. Resolves when the customer finishes or closes it;
 * the server then checks with Razorpay whether the payment actually went through.
 */
export async function openRazorpay(
  h: RazorpayHandoff,
  onFailed?: (message: string) => void,
): Promise<void> {
  await loadScript();
  return new Promise((resolve) => {
    let settled = false;
    const done = () => {
      if (settled) return;
      settled = true;
      resolve();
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
      handler: done,
      modal: { ondismiss: done },
    });
    rz.on("payment.failed", (res) =>
      onFailed?.(res.error?.description ?? "The payment didn't go through."),
    );
    rz.open();
  });
}
