import { createFileRoute, Link } from "@tanstack/react-router";
import { PageShell } from "@/components/site/PageShell";

export const Route = createFileRoute("/terms")({
  head: () => ({
    meta: [
      { title: "Terms, Shipping & Exchanges | Rivaaz (रिवाज़)" },
      {
        name: "description",
        content:
          "Shipping timelines, Cash on Delivery limits, pre-dispatch cancellations, and our 48-hour damaged-item exchange policy for Rivaaz handloom sarees.",
      },
      { property: "og:title", content: "Terms, Shipping & Exchanges | Rivaaz (रिवाज़)" },
      {
        property: "og:description",
        content:
          "Terms of service, insured shipping, and 48-hour damaged-item exchanges at Rivaaz.",
      },
      { property: "og:type", content: "website" },
    ],
  }),
  component: TermsPage,
});

function TermsPage() {
  return (
    <PageShell>
      <article className="mx-auto max-w-[820px] px-5 py-16 md:px-10 md:py-24 text-champagne">
        <p className="micro-xs text-amber">Atelier Policies</p>
        <h1 className="display-title mt-3 text-5xl text-champagne md:text-6xl">
          Terms, Shipping &amp; Exchanges
        </h1>
        <p className="mt-4 text-xs uppercase tracking-widest text-champagne/80">
          Last updated: December 2026
        </p>

        <div className="mt-10 space-y-8 border-t border-hairline pt-8 text-sm leading-relaxed text-champagne/85">
          <section className="space-y-2.5">
            <h2 className="font-display text-2xl text-champagne">1. Handloom Authenticity</h2>
            <p>
              Each saree curated by Rivaaz (रिवाज़) is handwoven by artisan clusters across India.
              Subtle variations in slub texture, motif alignment, and dye tone are natural hallmarks
              of genuine handloom craftsmanship rather than defects.
            </p>
          </section>

          <section className="space-y-2.5">
            <h2 className="font-display text-2xl text-champagne">
              2. Pricing, Coupons &amp; Cash on Delivery
            </h2>
            <p>
              All prices are listed in Indian Rupees (INR) inclusive of applicable taxes.
              Complimentary shipping across India applies on orders above ₹5,000 (otherwise ₹150
              flat fee). Cash on Delivery is available on eligible everyday orders up to ₹25,000
              within India.
            </p>
          </section>

          <section className="space-y-2.5">
            <h2 className="font-display text-2xl text-champagne">3. Cancellations &amp; Refunds</h2>
            <p>
              Orders may be cancelled prior to dispatch from your{" "}
              <Link to="/account" className="text-amber underline underline-offset-4">
                Account Orders
              </Link>{" "}
              view. Once shipped, cancellation is blocked. For valid pre-dispatch cancellations on
              prepaid online orders, a 100% refund is automatically initiated to your original
              payment method and typically reflects within 5–7 business days.
            </p>
          </section>

          <section className="space-y-2.5">
            <h2 className="font-display text-2xl text-champagne">
              4. No Returns &amp; 48-Hour Damaged-Item Exchange
            </h2>
            <p>
              Rivaaz operates a strict no-refund policy. Sarees are inspected and recorded on video
              prior to dispatch, and are eligible solely for an exchange within 48 hours of delivery
              if received damaged, defective, or incorrect — verified via a continuous, uncut
              unboxing video uploaded on your order page with authentic tags and original atelier
              packaging intact. A full refund is issued only if a verified damaged piece is out of
              stock.
            </p>
          </section>

          <section className="space-y-2.5">
            <h2 className="font-display text-2xl text-champagne">5. Governing Law</h2>
            <p>
              These terms are governed by the laws of India, with disputes subject to courts of
              competent jurisdiction in India.
            </p>
          </section>
        </div>

        <div className="mt-12 flex flex-wrap gap-6 border-t border-hairline pt-6 text-xs uppercase tracking-widest">
          <Link
            to="/privacy"
            className="inline-flex min-h-11 items-center text-amber hover:underline"
          >
            Privacy Policy →
          </Link>
          <Link
            to="/refunds"
            className="inline-flex min-h-11 items-center text-amber hover:underline"
          >
            Refund &amp; Cancellation Policy →
          </Link>
          <Link
            to="/shipping"
            className="inline-flex min-h-11 items-center text-amber hover:underline"
          >
            Shipping Policy →
          </Link>
          <Link
            to="/contact"
            className="inline-flex min-h-11 items-center text-amber hover:underline"
          >
            Contact Us →
          </Link>
          <Link
            to="/"
            className="inline-flex min-h-11 items-center text-champagne/80 hover:text-champagne"
          >
            Return Home
          </Link>
        </div>
      </article>
    </PageShell>
  );
}
