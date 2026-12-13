import { createFileRoute, Link } from "@tanstack/react-router";
import { PageShell } from "@/components/site/PageShell";
import {
  COD_MAX_TOTAL,
  DOMESTIC_SHIPPING_FEE,
  FREE_SHIPPING_THRESHOLD,
  formatINR,
  INTERNATIONAL_SHIPPING_FEE,
} from "@/lib/pricing";

export const Route = createFileRoute("/shipping")({
  head: () => ({
    meta: [
      { title: "Shipping & Delivery Policy | Rivaaz (रिवाज़)" },
      {
        name: "description",
        content:
          "Dispatch timelines, free domestic shipping threshold, insured transit coverage, and courier tracking details for Rivaaz.",
      },
      { property: "og:title", content: "Shipping & Delivery Policy | Rivaaz (रिवाज़)" },
      {
        property: "og:description",
        content: "Insured delivery timelines, shipping rates, and tracking information at Rivaaz.",
      },
      { property: "og:type", content: "website" },
    ],
  }),
  component: ShippingPage,
});

function ShippingPage() {
  return (
    <PageShell>
      <article className="mx-auto max-w-[820px] px-5 py-16 md:px-10 md:py-24 text-champagne">
        <p className="micro-xs text-amber">Atelier Policies</p>
        <h1 className="display-title mt-3 text-5xl text-champagne md:text-6xl">
          Shipping &amp; Delivery Policy
        </h1>
        <p className="mt-4 text-xs uppercase tracking-widest text-champagne/80">
          Last updated: December 2026
        </p>

        <div className="mt-10 space-y-8 border-t border-hairline pt-8 text-sm leading-relaxed text-champagne/85">
          <section className="space-y-2.5">
            <h2 className="font-display text-2xl text-champagne">1. Processing &amp; Dispatch</h2>
            <p>
              Ready-to-ship sarees are carefully inspected, wrapped in breathable muslin, and
              dispatched within <strong>1–2 business days</strong> (Monday–Saturday, excluding public
              holidays). Royal Couture heirloom drapes receive final finishing and protective
              packaging prior to dispatch.
            </p>
          </section>

          <section className="space-y-2.5">
            <h2 className="font-display text-2xl text-champagne">2. Delivery Timelines</h2>
            <p>
              Domestic orders across India typically arrive within <strong>3–7 business days</strong>{" "}
              after dispatch, depending on destination serviceability. International shipments may
              take 7–14 business days plus customs clearance.
            </p>
          </section>

          <section className="space-y-2.5">
            <h2 className="font-display text-2xl text-champagne">3. Shipping Charges &amp; COD</h2>
            <ul className="list-disc space-y-2 pl-5">
              <li>
                <strong>Domestic orders above {formatINR(FREE_SHIPPING_THRESHOLD)}:</strong>{" "}
                Complimentary insured shipping within India.
              </li>
              <li>
                <strong>Domestic orders up to {formatINR(FREE_SHIPPING_THRESHOLD)}:</strong> Flat{" "}
                {formatINR(DOMESTIC_SHIPPING_FEE)} insured shipping fee.
              </li>
              <li>
                <strong>International orders:</strong> Flat {formatINR(INTERNATIONAL_SHIPPING_FEE)}{" "}
                international courier charge. Customs duties or local taxes, if applicable, are borne
                by the recipient.
              </li>
              <li>
                <strong>Cash on Delivery (COD):</strong> Available across serviceable Indian PIN codes
                for eligible everyday sarees up to {formatINR(COD_MAX_TOTAL)}. Orders above{" "}
                {formatINR(COD_MAX_TOTAL)} and Royal Couture pieces require prepaid online payment.
              </li>
            </ul>
          </section>

          <section className="space-y-2.5">
            <h2 className="font-display text-2xl text-champagne">4. Live Shipment Tracking</h2>
            <p>
              Once handed over to our logistics partner, your tracking number and courier link
              appear automatically on your{" "}
              <Link to="/track-order" className="text-amber underline underline-offset-4">
                Track My Order
              </Link>{" "}
              page and inside{" "}
              <Link to="/account" className="text-amber underline underline-offset-4">
                Account Orders
              </Link>
              .
            </p>
          </section>
        </div>

        <div className="mt-12 flex flex-wrap gap-6 border-t border-hairline pt-6 text-xs uppercase tracking-widest">
          <Link to="/refunds" className="inline-flex min-h-11 items-center text-amber hover:underline">
            Refund &amp; Cancellation Policy →
          </Link>
          <Link to="/contact" className="inline-flex min-h-11 items-center text-amber hover:underline">
            Contact Us →
          </Link>
          <Link to="/" className="inline-flex min-h-11 items-center text-champagne/80 hover:text-champagne">
            Return Home
          </Link>
        </div>
      </article>
    </PageShell>
  );
}
