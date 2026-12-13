import { createFileRoute, Link } from "@tanstack/react-router";
import { PageShell } from "@/components/site/PageShell";

export const Route = createFileRoute("/refunds")({
  head: () => ({
    meta: [
      { title: "Refund & Cancellation Policy | Rivaaz (रिवाज़)" },
      {
        name: "description",
        content:
          "How pre-dispatch order cancellations, 7-day returns, and prepaid refunds work at Rivaaz.",
      },
      { property: "og:title", content: "Refund & Cancellation Policy | Rivaaz (रिवाज़)" },
      {
        property: "og:description",
        content: "Transparent cancellation, 7-day return, and refund timelines for Rivaaz orders.",
      },
      { property: "og:type", content: "website" },
    ],
  }),
  component: RefundsPage,
});

function RefundsPage() {
  return (
    <PageShell>
      <article className="mx-auto max-w-[820px] px-5 py-16 md:px-10 md:py-24 text-champagne">
        <p className="micro-xs text-amber">Atelier Policies</p>
        <h1 className="display-title mt-3 text-5xl text-champagne md:text-6xl">
          Refund &amp; Cancellation Policy
        </h1>
        <p className="mt-4 text-xs uppercase tracking-widest text-champagne/80">
          Last updated: December 2026
        </p>

        <div className="mt-10 space-y-8 border-t border-hairline pt-8 text-sm leading-relaxed text-champagne/85">
          <section className="space-y-2.5">
            <h2 className="font-display text-2xl text-champagne">
              1. Order Cancellations Before Dispatch
            </h2>
            <p>
              You may cancel an order directly before it leaves our studio from your{" "}
              <Link to="/account" className="text-amber underline underline-offset-4">
                Account Orders
              </Link>{" "}
              page. Once an order has been marked shipped with a courier partner, cancellation is no
              longer available prior to delivery, and our post-delivery return window applies upon
              receipt.
            </p>
          </section>

          <section className="space-y-2.5">
            <h2 className="font-display text-2xl text-champagne">2. Seven-Day Return Window</h2>
            <p>
              Delivered sarees may be requested for return within <strong>7 days</strong> of
              delivery directly from your order details page. To qualify for a full refund or
              replacement, the saree must remain unworn, unwashed, unaltered, with all original
              brand/Silk Mark tags and atelier packaging intact.
            </p>
          </section>

          <section className="space-y-2.5">
            <h2 className="font-display text-2xl text-champagne">
              3. Return Pickup &amp; Inspection
            </h2>
            <p>
              After a return request is submitted, our atelier concierge schedules a doorstep
              pickup within 2–3 business days where serviceable. Returned pieces are inspected upon
              receipt before the refund is approved. Custom-altered drapes, detached or tailored
              blouse fabrics, or damaged/used returns are not eligible for refund.
            </p>
          </section>

          <section className="space-y-2.5">
            <h2 className="font-display text-2xl text-champagne">4. Refund Processing &amp; Timelines</h2>
            <p>
              For cancelled prepaid orders or approved returns paid online via Razorpay (UPI, cards,
              netbanking, or wallets), a 100% refund is initiated back to your original payment
              source. Banks and card issuers typically credit refunds within{" "}
              <strong>5–7 business days</strong>. Refunds for eligible Cash on Delivery orders are
              transferred via UPI or bank transfer after quality check.
            </p>
          </section>

          <section className="space-y-2.5">
            <h2 className="font-display text-2xl text-champagne">5. Damaged or Incorrect Items</h2>
            <p>
              If a parcel arrives tampered with or you receive the wrong piece, please raise a
              request immediately via{" "}
              <Link to="/contact" className="text-amber underline underline-offset-4">
                Contact Us
              </Link>{" "}
              within 48 hours of delivery along with your order number so we can prioritize a
              replacement or full refund.
            </p>
          </section>
        </div>

        <div className="mt-12 flex flex-wrap gap-6 border-t border-hairline pt-6 text-xs uppercase tracking-widest">
          <Link to="/shipping" className="inline-flex min-h-11 items-center text-amber hover:underline">
            Shipping Policy →
          </Link>
          <Link to="/terms" className="inline-flex min-h-11 items-center text-amber hover:underline">
            Terms &amp; Conditions →
          </Link>
          <Link to="/" className="inline-flex min-h-11 items-center text-champagne/80 hover:text-champagne">
            Return Home
          </Link>
        </div>
      </article>
    </PageShell>
  );
}
