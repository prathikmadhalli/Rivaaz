import { createFileRoute, Link } from "@tanstack/react-router";
import { PageShell } from "@/components/site/PageShell";

export const Route = createFileRoute("/refunds")({
  head: () => ({
    meta: [
      { title: "Exchange, Refund & Cancellation Policy | Rivaaz (रिवाज़)" },
      {
        name: "description",
        content:
          "Rivaaz follows a strict no-refund policy with 48-hour exchange for damaged or wrong items verified by uncut unboxing video, plus pre-dispatch cancellation terms.",
      },
      { property: "og:title", content: "Exchange, Refund & Cancellation Policy | Rivaaz (रिवाज़)" },
      {
        property: "og:description",
        content:
          "No-refund policy, 48-hour damaged-item exchange with unboxing video proof, and pre-dispatch cancellations at Rivaaz.",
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
          Exchange, Refund &amp; Cancellation Policy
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
              page. Once an order has been marked <strong>Shipped</strong> with a courier partner,
              order cancellation is permanently locked and cannot be requested.
            </p>
          </section>

          <section className="space-y-2.5">
            <h2 className="font-display text-2xl text-champagne">
              2. Strict No-Return / No-Refund Policy
            </h2>
            <p>
              Every Rivaaz handloom and couture drape undergoes thorough quality checking and is
              recorded on video at our atelier prior to dispatch. We do <strong>not</strong> accept
              general returns, change-of-mind cancellations after dispatch, or exchanges for shade,
              drape preference, or custom-altered pieces.
            </p>
          </section>

          <section className="space-y-2.5">
            <h2 className="font-display text-2xl text-champagne">
              3. 48-Hour Exchange for Damaged or Wrong Items (Video Proof Mandatory)
            </h2>
            <p>
              Exchanges are accepted strictly if the saree arrives damaged, defective, or incorrect,
              and only if reported within <strong>48 hours of delivery</strong> directly on your
              order page along with:
            </p>
            <ul className="list-disc space-y-1.5 pl-5">
              <li>
                A <strong>continuous, uncut 360° unboxing video</strong> (no pauses, edits, or cuts)
                starting from the unopened parcel showing the shipping label cleanly before opening.
              </li>
              <li>
                The saree remaining completely unworn, unwashed, and unaltered, with all original
                brand tags, Silk Mark seals, and atelier packaging intact.
              </li>
            </ul>
            <p>
              Requests submitted after 48 hours or without a clear, uncut unboxing video verified
              against our pre-dispatch atelier video cannot be approved.
            </p>
          </section>

          <section className="space-y-2.5">
            <h2 className="font-display text-2xl text-champagne">
              4. Replacement &amp; Out-of-Stock Refund Fallback
            </h2>
            <p>
              Once your unboxing video is approved, our atelier concierge schedules a reverse pickup
              and dispatches a fresh replacement piece upon quality check. Only in the rare event
              that an approved damaged/wrong saree is <strong>out of stock</strong> and cannot be
              replaced—or for valid pre-dispatch order cancellations—a 100% refund is processed back
              to your original Razorpay payment source (UPI, card, netbanking, or wallet) within{" "}
              <strong>5–7 business days</strong> (or via UPI/bank transfer for eligible COD orders).
            </p>
          </section>

          <section className="space-y-2.5">
            <h2 className="font-display text-2xl text-champagne">5. Tampered Parcels</h2>
            <p>
              If an outer courier parcel appears visibly torn or tampered with upon arrival, please
              ensure it is captured clearly in your unboxing video and raise your request within 48
              hours via your Order Details page or{" "}
              <Link to="/contact" className="text-amber underline underline-offset-4">
                Contact Us
              </Link>
              .
            </p>
          </section>
        </div>

        <div className="mt-12 flex flex-wrap gap-6 border-t border-hairline pt-6 text-xs uppercase tracking-widest">
          <Link
            to="/shipping"
            className="inline-flex min-h-11 items-center text-amber hover:underline"
          >
            Shipping Policy →
          </Link>
          <Link
            to="/terms"
            className="inline-flex min-h-11 items-center text-amber hover:underline"
          >
            Terms &amp; Conditions →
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
