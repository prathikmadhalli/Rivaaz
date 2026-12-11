import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import {
  AlertTriangle,
  CheckCircle2,
  Printer,
  RotateCcw,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { PageShell } from "@/components/site/PageShell";
import { OrderTracker } from "@/components/site/OrderTracker";
import { useRequireAuth } from "@/components/site/useRequireAuth";
import { Button } from "@/components/ui/button";
import { formatINR } from "@/lib/pricing";
import {
  formatOrderActionError,
  getReturnEligibility,
  ORDER_STATUS_LABEL,
  orderQuery,
  PAYMENT_LABEL,
  PAYMENT_STATUS_LABEL,
  withSessionRefresh,
} from "@/lib/orders";
import {
  confirmPayment,
  getOrderReturn,
  resumePayment,
  type OrderReturnRecord,
} from "@/lib/orders.functions";
import { openRazorpay } from "@/lib/razorpay";
import { CancelOrderDialog } from "@/components/site/CancelOrderDialog";
import { ReturnOrderDialog } from "@/components/site/ReturnOrderDialog";
import type { ShippingAddress } from "@/lib/types";

export const Route = createFileRoute("/order/$id")({
  validateSearch: (s: Record<string, unknown>): { placed?: boolean | undefined } => ({
    placed: s["placed"] === true || s["placed"] === "true" ? true : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Your order | Rivaaz (रिवाज़)" },
      {
        name: "description",
        content: "Order confirmation, invoice and delivery tracking for your Rivaaz (रिवाज़) saree.",
      },
      { property: "og:title", content: "Your order | Rivaaz (रिवाज़)" },
      { property: "og:description", content: "Order confirmation and tracking." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: OrderPage,
});

function OrderPage() {
  const { id } = Route.useParams();
  const { placed } = Route.useSearch();
  const { ready } = useRequireAuth(`/order/${id}`);
  const qc = useQueryClient();
  const { data: order, isLoading } = useQuery({ ...orderQuery(id), enabled: ready });
  const [paying, setPaying] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [returnOpen, setReturnOpen] = useState(false);
  const checked = useRef(false);

  // Check for existing return request
  const { data: returnData, refetch: refetchReturn } = useQuery<OrderReturnRecord | null>({
    queryKey: ["order-return", id],
    queryFn: async () => {
      const res = await withSessionRefresh(() => getOrderReturn({ data: { order_id: id } }));
      return res.returnRequest;
    },
    enabled: ready && !!order && order.order_status === "delivered",
  });

  // UPI-app payers often never come back to the payment window, so re-check pending online orders on load.
  const pendingOnline =
    !!order &&
    order.payment_status === "pending" &&
    order.payment_method !== "cod" &&
    !!order.gateway_order_id;
  useEffect(() => {
    if (!pendingOnline || checked.current) return;
    checked.current = true;
    void withSessionRefresh(() => confirmPayment({ data: { order_id: id } }))
      .then((r) => {
        if (r.paid) void qc.invalidateQueries({ queryKey: ["order", id] });
      })
      .catch(() => {});
  }, [pendingOnline, id, qc]);

  if (!ready || isLoading) {
    return (
      <PageShell>
        <p className="py-40 text-center font-display text-2xl text-champagne/80">
          Fetching your order…
        </p>
      </PageShell>
    );
  }
  if (!order) {
    return (
      <PageShell>
        <div className="mx-auto max-w-xl px-5 py-32 text-center">
          <h1 className="display-title text-5xl text-champagne">Order not found</h1>
          <Button variant="pill" size="pill" className="mt-8" asChild>
            <Link to="/account">My orders →</Link>
          </Button>
        </div>
      </PageShell>
    );
  }

  const addr = order.shipping_address as unknown as ShippingAddress;
  const canPay =
    order.payment_status === "pending" &&
    order.order_status === "processing" &&
    order.payment_method !== "cod";

  const canCancel = order.order_status === "processing";
  const returnEligibility = getReturnEligibility(order);
  const canReturn = order.order_status === "delivered" && returnEligibility.eligible && !returnData;

  async function payNow() {
    setPaying(true);
    try {
      const r = await withSessionRefresh(() => resumePayment({ data: { order_id: id } }));
      if (!r.ok) {
        toast.error(r.error);
        return;
      }
      await openRazorpay(r.razorpay, (msg) => toast.error(msg));
      const v = await withSessionRefresh(() => confirmPayment({ data: { order_id: id } }));
      if (v.paid) toast.success("Payment received. Thank you!");
      await qc.invalidateQueries({ queryKey: ["order", id] });
    } catch (e) {
      toast.error(formatOrderActionError(e, "Payment didn't go through."));
    } finally {
      setPaying(false);
    }
  }

  return (
    <PageShell>
      <div className="mx-auto max-w-[900px] px-5 py-16 md:px-10 print:py-0">
        {placed && order.order_status !== "cancelled" && (
          <div className="mb-10 flex items-start gap-4 border border-champagne/40 bg-champagne/5 p-6 print:hidden">
            <CheckCircle2 className="mt-1 h-6 w-6 shrink-0 text-champagne" strokeWidth={1.25} />
            <div>
              <h1 className="display-title text-4xl text-champagne">
                Thank you, {order.customer_name.split(" ")[0]}
              </h1>
              <p className="mt-2 text-sm text-champagne/85">
                {order.payment_status === "paid"
                  ? "Your payment is confirmed and your saree is being prepared."
                  : order.payment_method === "cod"
                    ? "Your order is confirmed. Please keep the amount ready on delivery."
                    : "Your order is saved. We'll confirm as soon as the payment goes through."}
              </p>
            </div>
          </div>
        )}

        {/* Cancellation Notice Banner */}
        {order.order_status === "cancelled" && (
          <div className="mb-10 border border-amber/40 bg-amber/5 p-6 print:hidden">
            <div className="flex items-start gap-3.5">
              <AlertTriangle className="mt-0.5 h-6 w-6 shrink-0 text-amber" />
              <div>
                <h2 className="font-display text-2xl text-champagne">Order Cancelled</h2>
                <p className="mt-2 text-sm text-champagne/85 leading-relaxed">
                  {order.payment_status === "paid" ||
                  (order.payment_method !== "cod" && order.gateway_order_id) ? (
                    <>
                      A full refund of{" "}
                      <span className="font-semibold text-ivory">
                        {formatINR(order.total_amount)}
                      </span>{" "}
                      has been initiated directly back to your source payment account (
                      {PAYMENT_LABEL[order.payment_method]}). UPI and bank refunds typically credit
                      within 5–7 business days.
                    </>
                  ) : (
                    "This order has been cancelled. No payment was deducted, and the saree items have been restored to inventory."
                  )}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Return Status Banner */}
        {returnData && (
          <div className="mb-10 border border-amber/40 bg-amber/5 p-6 print:hidden">
            <div className="flex items-start gap-3.5">
              <RotateCcw className="mt-0.5 h-6 w-6 shrink-0 text-amber" />
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-display text-2xl text-champagne">Return Requested</h2>
                  <span className="rounded bg-amber/20 px-2.5 py-0.5 text-xs font-medium text-amber uppercase tracking-wider">
                    {returnData.status.replace("_", " ")}
                  </span>
                </div>
                <p className="mt-2 text-sm text-champagne/85 leading-relaxed">
                  Our atelier concierge will contact you shortly to schedule complimentary doorstep
                  reverse pickup within 2–3 business days. Once your package arrives and is verified
                  at our atelier, a refund of{" "}
                  <span className="font-semibold text-ivory">
                    {formatINR(returnData.refund_amount || order.total_amount)}
                  </span>{" "}
                  will be credited directly back to your account.
                </p>
                <p className="mt-2 text-xs text-champagne/60">
                  Reason specified: {returnData.reason}{" "}
                  {returnData.comments ? `· "${returnData.comments}"` : ""}
                </p>
              </div>
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="micro-xs text-champagne/80">Invoice</p>
            <h2 className="mt-2 font-display text-3xl text-champagne">
              Order {order.order_number}
            </h2>
            <p className="mt-1 text-sm text-champagne/80">
              {new Date(order.created_at).toLocaleDateString("en-IN", {
                day: "numeric",
                month: "long",
                year: "numeric",
              })}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 print:hidden">
            {canPay && (
              <Button variant="gold" size="xl" onClick={payNow} disabled={paying}>
                {paying ? "Opening…" : `Pay ${formatINR(order.total_amount)}`}
              </Button>
            )}
            {canCancel && (
              <Button
                variant="hairline"
                size="xl"
                onClick={() => setCancelOpen(true)}
                className="border-hairline text-champagne/85 hover:text-amber hover:border-amber/40"
              >
                <XCircle className="h-4 w-4 text-amber" /> Cancel order
              </Button>
            )}
            {canReturn && (
              <Button
                variant="gold"
                size="xl"
                onClick={() => setReturnOpen(true)}
                className="border-amber bg-amber text-espresso-deep hover:bg-amber/90"
              >
                <RotateCcw className="h-4 w-4" /> Request Return (7-Day)
              </Button>
            )}
            <Button variant="hairline" size="xl" onClick={() => window.print()}>
              <Printer className="h-4 w-4" /> Print invoice
            </Button>
          </div>
        </div>

        <div className="mt-10 border border-hairline p-6 print:hidden">
          <p className="micro-xs mb-5 text-champagne/80">
            Delivery status · {ORDER_STATUS_LABEL[order.order_status]}
          </p>
          <OrderTracker status={order.order_status} />
          {(order.courier_name || order.tracking_number || order.shipped_at) && (
            <div className="mt-6 flex flex-wrap items-center gap-x-8 gap-y-2 border-t border-hairline pt-5 text-sm text-champagne/80">
              {order.shipped_at && <span>Shipped {fmtDate(order.shipped_at)}</span>}
              {order.delivered_at && <span>Delivered {fmtDate(order.delivered_at)}</span>}
              {order.courier_name && <span>Courier: {order.courier_name}</span>}
              {order.tracking_number && <span>Tracking no. {order.tracking_number}</span>}
              {order.tracking_url && /^https:\/\//.test(order.tracking_url) && (
                <a
                  href={order.tracking_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-amber underline-offset-4 hover:underline"
                >
                  Track your parcel →
                </a>
              )}
            </div>
          )}

          {/* 7-Day Return Policy Status Row */}
          {order.order_status === "delivered" && (
            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-hairline pt-4 text-sm text-champagne/85">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-amber" />
                <span className="text-xs text-champagne/80">{returnEligibility.statusLabel}</span>
              </div>
              {canReturn && (
                <Button
                  variant="hairline"
                  size="sm"
                  onClick={() => setReturnOpen(true)}
                  className="border-amber/40 text-amber hover:bg-amber/10"
                >
                  <RotateCcw className="mr-1.5 h-3.5 w-3.5" /> Return saree
                </Button>
              )}
            </div>
          )}
        </div>

        <div className="mt-10 grid gap-8 sm:grid-cols-3">
          <div>
            <p className="micro-xs text-champagne/80">Billed to</p>
            <p className="mt-2 text-sm text-champagne">{order.customer_name}</p>
            <p className="text-sm text-champagne/80">{order.customer_phone}</p>
            {order.customer_email && (
              <p className="text-sm text-champagne/80">{order.customer_email}</p>
            )}
          </div>
          <div>
            <p className="micro-xs text-champagne/80">Ship to</p>
            <address className="mt-2 text-sm not-italic text-champagne/85">
              {addr.line1}
              {addr.line2 && (
                <>
                  <br />
                  {addr.line2}
                </>
              )}
              <br />
              {addr.city}, {addr.state} {addr.pincode}
              <br />
              {addr.country}
            </address>
          </div>
          <div>
            <p className="micro-xs text-champagne/80">Payment</p>
            <p className="mt-2 text-sm text-champagne">{PAYMENT_LABEL[order.payment_method]}</p>
            <p className="text-sm text-champagne/80">
              {PAYMENT_STATUS_LABEL[order.payment_status]}
            </p>
          </div>
        </div>

        <table className="mt-10 w-full text-sm">
          <thead>
            <tr className="micro-xs border-b border-hairline text-left text-champagne/80">
              <th className="py-3 font-normal">Saree</th>
              <th className="py-3 text-right font-normal">Qty</th>
              <th className="py-3 text-right font-normal">Price</th>
              <th className="py-3 text-right font-normal">Amount</th>
            </tr>
          </thead>
          <tbody>
            {order.order_items.map((it) => (
              <tr key={it.id} className="border-b border-hairline text-champagne">
                <td className="py-4">
                  <div className="flex items-center gap-3">
                    {it.product_image && (
                      <img
                        src={it.product_image}
                        alt=""
                        className="h-14 w-11 object-cover print:hidden"
                      />
                    )}
                    <span className="font-display text-base">{it.product_title}</span>
                  </div>
                </td>
                <td className="py-4 text-right">{it.quantity}</td>
                <td className="py-4 text-right">{formatINR(it.unit_price)}</td>
                <td className="py-4 text-right">{formatINR(it.unit_price * it.quantity)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <dl className="ml-auto mt-6 max-w-xs space-y-2 text-sm">
          <div className="flex justify-between text-champagne/85">
            <dt>Subtotal</dt>
            <dd>{formatINR(order.subtotal)}</dd>
          </div>
          {order.discount > 0 && (
            <div className="flex justify-between text-amber">
              <dt>Discount {order.coupon_code}</dt>
              <dd>−{formatINR(order.discount)}</dd>
            </div>
          )}
          <div className="flex justify-between text-champagne/85">
            <dt>Shipping</dt>
            <dd>{order.shipping_fee === 0 ? "Complimentary" : formatINR(order.shipping_fee)}</dd>
          </div>
          <div className="flex justify-between border-t border-hairline pt-3 font-display text-2xl text-ivory">
            <dt>Total</dt>
            <dd>{formatINR(order.total_amount)}</dd>
          </div>
        </dl>

        <div className="mt-14 flex flex-wrap justify-center gap-3 print:hidden">
          <Button variant="pill" size="pill" asChild>
            <Link to="/account">All my orders →</Link>
          </Button>
          <Button variant="hairline" size="pill" asChild>
            <Link to="/track-order" search={{ order: order.order_number }}>
              Track delivery status →
            </Link>
          </Button>
        </div>

        {/* Dialogs */}
        <CancelOrderDialog
          open={cancelOpen}
          onOpenChange={setCancelOpen}
          order={order}
          onSuccess={async () => {
            await qc.invalidateQueries({ queryKey: ["order", id] });
            await qc.invalidateQueries({ queryKey: ["my-orders"] });
          }}
        />
        <ReturnOrderDialog
          open={returnOpen}
          onOpenChange={setReturnOpen}
          order={order}
          onSuccess={async () => {
            await qc.invalidateQueries({ queryKey: ["order", id] });
            await qc.invalidateQueries({ queryKey: ["my-orders"] });
            await refetchReturn();
          }}
        />
      </div>
    </PageShell>
  );
}

function fmtDate(d: string) {
  return new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "long" });
}
