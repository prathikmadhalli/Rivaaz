import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { PackageSearch, Search, Truck } from "lucide-react";
import { PageShell } from "@/components/site/PageShell";
import { OrderTracker } from "@/components/site/OrderTracker";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/lib/auth";
import {
  myOrdersQuery,
  ORDER_STATUS_LABEL,
  PAYMENT_LABEL,
  PAYMENT_STATUS_LABEL,
} from "@/lib/orders";
import { lookupOrderTracking, type TrackedOrderSummary } from "@/lib/orders.functions";
import { formatINR } from "@/lib/pricing";

export const Route = createFileRoute("/track-order")({
  validateSearch: (s: Record<string, unknown>): { order?: string | undefined } => ({
    order: typeof s["order"] === "string" ? s["order"] : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Track Order | Rivaaz (रिवाज़)" },
      {
        name: "description",
        content:
          "Track the weaving dispatch and insured delivery status of your Rivaaz saree order.",
      },
      { property: "og:title", content: "Track Order | Rivaaz (रिवाज़)" },
      { property: "og:description", content: "Live delivery tracking for Rivaaz handloom orders." },
      { property: "og:type", content: "website" },
    ],
  }),
  component: TrackOrderPage,
});

function TrackOrderPage() {
  const { order: initialOrder } = Route.useSearch();
  const { user } = useAuth();
  const { data: myOrders = [], isLoading: loadingMine } = useQuery({
    ...myOrdersQuery(user?.id ?? ""),
    enabled: !!user?.id,
  });

  const [orderNumber, setOrderNumber] = useState(initialOrder ?? "");
  const [contact, setContact] = useState("");
  const [busy, setBusy] = useState(false);
  const [lookupError, setLookupError] = useState("");
  const [tracked, setTracked] = useState<TrackedOrderSummary | null>(null);

  const filteredMine = useMemo(() => {
    const q = orderNumber.replace(/^#/, "").trim().toLowerCase();
    if (!q) return myOrders;
    return myOrders.filter((o) => o.order_number.toLowerCase().includes(q));
  }, [myOrders, orderNumber]);

  async function handleLookup(e: React.FormEvent) {
    e.preventDefault();
    setLookupError("");
    setTracked(null);

    const normalized = orderNumber.replace(/^#/, "").trim().toLowerCase();
    if (user?.id && !contact.trim()) {
      const ownMatch = myOrders.find((o) => o.order_number.toLowerCase() === normalized);
      if (ownMatch) {
        const addr = (ownMatch.shipping_address ?? {}) as Record<string, unknown>;
        setTracked({
          id: ownMatch.id,
          order_number: ownMatch.order_number,
          order_status: ownMatch.order_status,
          payment_status: ownMatch.payment_status,
          payment_method: ownMatch.payment_method,
          courier_name: ownMatch.courier_name,
          tracking_number: ownMatch.tracking_number,
          tracking_url: ownMatch.tracking_url,
          shipped_at: ownMatch.shipped_at,
          delivered_at: ownMatch.delivered_at,
          created_at: ownMatch.created_at,
          total_amount: ownMatch.total_amount,
          destination: [addr["city"], addr["state"]].filter(Boolean).join(", ") || "India",
          item_count: ownMatch.order_items.reduce((s, it) => s + it.quantity, 0),
          items_summary: ownMatch.order_items.map((it) => `${it.product_title} × ${it.quantity}`),
        });
        return;
      }
    }

    setBusy(true);
    try {
      const res = await lookupOrderTracking({
        data: {
          order_number: orderNumber,
          contact: contact.trim() || user?.email || "",
        },
      });
      if (!res.ok) {
        setLookupError(res.error);
        return;
      }
      setTracked(res.order);
    } catch (err) {
      setLookupError(err instanceof Error ? err.message : "Could not track order right now.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <PageShell>
      <div className="mx-auto max-w-[960px] px-5 py-16 md:px-10">
        <p className="micro-xs text-amber">Atelier Dispatch &amp; Delivery</p>
        <h1 className="display-title mt-3 text-5xl text-champagne md:text-6xl">Track your order</h1>
        <p className="mt-3 max-w-xl text-sm leading-relaxed text-champagne/80">
          Follow your saree from careful atelier inspection through insured doorstep delivery.
        </p>

        {/* Lookup Form */}
        <form
          method="post"
          onSubmit={handleLookup}
          className="mt-8 border border-hairline bg-espresso/40 p-6"
          aria-label="Track order by order number"
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="track-order-num" className="micro-xs text-champagne/85">
                Order Number
              </label>
              <Input
                id="track-order-num"
                value={orderNumber}
                onChange={(e) => setOrderNumber(e.target.value)}
                placeholder="e.g. RW261127-1001"
                required
                className="rounded-none border-hairline bg-transparent"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="track-contact" className="micro-xs text-champagne/85">
                {user ? "Phone or Email (optional for your orders)" : "Order Phone or Email"}
              </label>
              <Input
                id="track-contact"
                value={contact}
                onChange={(e) => setContact(e.target.value)}
                placeholder="Full phone number or email used at checkout"
                required={!user}
                className="rounded-none border-hairline bg-transparent"
              />
            </div>
          </div>

          {lookupError && <p className="mt-3 text-xs text-amber">{lookupError}</p>}

          <div className="mt-5 flex flex-wrap items-center gap-3">
            <Button type="submit" variant="gold" size="sm" disabled={busy} className="gap-2">
              <Search className="h-4 w-4" />
              {busy ? "Checking…" : "Track Status"}
            </Button>
            {!user && (
              <Link
                to="/auth"
                search={{ redirect: "/track-order" }}
                className="inline-flex min-h-11 items-center text-xs text-champagne/85 underline-offset-4 hover:text-amber hover:underline"
              >
                Sign in to view all orders automatically →
              </Link>
            )}
          </div>
        </form>

        {/* Lookup Result */}
        {tracked && (
          <section
            aria-label="Tracked order status"
            className="mt-8 border border-amber/50 bg-espresso-deep/70 p-6"
          >
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="micro-xs text-amber">Order {tracked.order_number}</p>
                <h2 className="mt-1 font-display text-3xl text-champagne">
                  {ORDER_STATUS_LABEL[tracked.order_status]}
                </h2>
                <p className="mt-1 text-xs text-champagne/80">
                  Placed{" "}
                  {new Date(tracked.created_at).toLocaleDateString("en-IN", {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                  })}{" "}
                  · Shipping to {tracked.destination} · {tracked.item_count}{" "}
                  {tracked.item_count === 1 ? "saree" : "sarees"}
                </p>
              </div>
              <div className="text-right">
                <p className="font-display text-2xl text-ivory">
                  {formatINR(tracked.total_amount)}
                </p>
                <p className="text-xs text-champagne/80">
                  {PAYMENT_LABEL[tracked.payment_method]} ·{" "}
                  {PAYMENT_STATUS_LABEL[tracked.payment_status]}
                </p>
              </div>
            </div>

            <div className="mt-6">
              <OrderTracker status={tracked.order_status} />
            </div>

            {(tracked.courier_name || tracked.tracking_number || tracked.shipped_at) && (
              <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-hairline pt-4 text-xs text-champagne/85">
                {tracked.courier_name && <span>Courier: {tracked.courier_name}</span>}
                {tracked.tracking_number && <span>Tracking No: {tracked.tracking_number}</span>}
                {tracked.tracking_url && /^https:\/\//.test(tracked.tracking_url) && (
                  <a
                    href={tracked.tracking_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-amber underline-offset-4 hover:underline"
                  >
                    Open courier tracking →
                  </a>
                )}
              </div>
            )}

            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-hairline pt-4">
              <p className="text-xs text-champagne/80">{tracked.items_summary.join(", ")}</p>
              {user && (
                <Button variant="hairline" size="sm" asChild>
                  <Link to="/order/$id" params={{ id: tracked.id }}>
                    Full Invoice &amp; Actions →
                  </Link>
                </Button>
              )}
            </div>
          </section>
        )}

        {/* Signed-in Patron Active Orders */}
        {user && (
          <section className="mt-12" aria-labelledby="recent-orders-heading">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-hairline pb-4">
              <h2 id="recent-orders-heading" className="font-display text-3xl text-champagne">
                Your Placed Orders
              </h2>
              <Link
                to="/account"
                className="inline-flex min-h-11 items-center text-xs uppercase tracking-widest text-amber hover:underline"
              >
                Manage account &amp; addresses →
              </Link>
            </div>

            {loadingMine ? (
              <p className="py-12 text-center font-display text-xl text-champagne/80">
                Loading your placed orders…
              </p>
            ) : filteredMine.length === 0 ? (
              <div className="py-14 text-center">
                <PackageSearch className="mx-auto h-8 w-8 text-amber/70" />
                <p className="mt-3 font-display text-2xl text-champagne">No matching orders</p>
                <p className="mt-1 text-xs text-champagne/80">
                  Explore everyday drapes or royal silk heirlooms to place your first order.
                </p>
                <Button variant="pill" size="pill" className="mt-6" asChild>
                  <Link to="/everyday">Explore Sarees →</Link>
                </Button>
              </div>
            ) : (
              <div className="mt-6 flex flex-col gap-5">
                {filteredMine.map((o) => {
                  const addr = (o.shipping_address ?? {}) as Record<string, unknown>;
                  const dest = [addr["city"], addr["state"]].filter(Boolean).join(", ") || "India";
                  return (
                    <div key={o.id} className="border border-hairline bg-espresso/40 p-5 md:p-6">
                      <div className="flex flex-wrap items-start justify-between gap-4">
                        <div>
                          <p className="font-display text-2xl text-champagne">{o.order_number}</p>
                          <p className="mt-1 text-xs text-champagne/80">
                            Placed{" "}
                            {new Date(o.created_at).toLocaleDateString("en-IN", {
                              day: "numeric",
                              month: "short",
                              year: "numeric",
                            })}{" "}
                            · To {dest} · {o.order_items.reduce((sum, it) => sum + it.quantity, 0)}{" "}
                            saree(s)
                          </p>
                        </div>
                        <div className="flex flex-col items-end gap-1">
                          <span className="text-sm font-medium text-ivory">
                            {formatINR(o.total_amount)}
                          </span>
                          <span className="micro-xs text-amber">
                            {ORDER_STATUS_LABEL[o.order_status]}
                          </span>
                        </div>
                      </div>

                      <div className="mt-5">
                        <OrderTracker status={o.order_status} />
                      </div>

                      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-hairline/60 pt-4">
                        <div className="text-xs text-champagne/80">
                          {o.courier_name
                            ? `${o.courier_name}${o.tracking_number ? ` · ${o.tracking_number}` : ""}`
                            : o.order_status === "processing"
                              ? "Weaving & quality check in progress at Rivaaz Atelier"
                              : o.order_status === "delivered"
                                ? "Delivered safely to patron"
                                : "Dispatched"}
                        </div>
                        <Button variant="hairline" size="sm" asChild>
                          <Link to="/order/$id" params={{ id: o.id }}>
                            <Truck className="h-3.5 w-3.5 text-amber" />
                            View Full Tracking &amp; Invoice
                          </Link>
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}
      </div>
    </PageShell>
  );
}
