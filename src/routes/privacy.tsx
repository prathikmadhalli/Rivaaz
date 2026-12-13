import { createFileRoute, Link } from "@tanstack/react-router";
import { PageShell } from "@/components/site/PageShell";

export const Route = createFileRoute("/privacy")({
  head: () => ({
    meta: [
      { title: "Privacy Policy | Rivaaz (रिवाज़)" },
      {
        name: "description",
        content:
          "How Rivaaz collects, safeguards, and honors your personal data under India's Digital Personal Data Protection Act, 2023.",
      },
      { property: "og:title", content: "Privacy Policy | Rivaaz (रिवाज़)" },
      {
        property: "og:description",
        content: "DPDP Act 2023 privacy and data stewardship policy for Rivaaz patrons.",
      },
      { property: "og:type", content: "website" },
    ],
  }),
  component: PrivacyPage,
});

function PrivacyPage() {
  return (
    <PageShell>
      <article className="mx-auto max-w-[820px] px-5 py-16 md:px-10 md:py-24 text-champagne">
        <p className="micro-xs text-amber">Privacy &amp; Data Protection</p>
        <h1 className="display-title mt-3 text-5xl text-champagne md:text-6xl">Privacy Policy</h1>
        <p className="mt-4 text-xs uppercase tracking-widest text-champagne/80">
          Last updated: December 2026
        </p>

        <div className="mt-10 space-y-8 border-t border-hairline pt-8 text-sm leading-relaxed text-champagne/85">
          <section className="space-y-2.5">
            <h2 className="font-display text-2xl text-champagne">1. Information We Collect</h2>
            <p>
              When you register, save locations, place an order, or submit a verified buyer review
              on Rivaaz (रिवाज़), we collect only the details necessary to fulfill handloom orders
              and personalize your wardrobe: your name, email address, phone number, shipping
              address, and order history.
            </p>
          </section>

          <section className="space-y-2.5">
            <h2 className="font-display text-2xl text-champagne">2. Payment Security</h2>
            <p>
              All online UPI, card, wallet, and netbanking payments are processed directly via
              Razorpay&apos;s PCI-DSS compliant gateway. Rivaaz does not store credit card numbers,
              CVVs, UPI PINs, or netbanking passwords on its servers.
            </p>
          </section>

          <section className="space-y-2.5">
            <h2 className="font-display text-2xl text-champagne">
              3. Data Sharing &amp; Service Providers
            </h2>
            <p>
              We do not sell or rent patron personal data. Limited order and destination details are
              shared strictly with insured domestic/international logistics partners to deliver your
              shipment, and with authentication/database infrastructure hosted over TLS encryption
              and Row-Level Security.
            </p>
          </section>

          <section className="space-y-2.5">
            <h2 className="font-display text-2xl text-champagne">
              4. Your Rights Under India DPDP Act 2023
            </h2>
            <p>
              You have the right to access, correct, update, or request erasure of your personal
              data, as well as withdraw consent at any time. Saved addresses and profile details can
              be edited directly from{" "}
              <Link to="/account" className="text-amber underline underline-offset-4">
                My Account
              </Link>
              , or you may contact our Atelier Stylist via the concierge link in your storefront for
              account deletion or data requests.
            </p>
          </section>

          <section className="space-y-2.5">
            <h2 className="font-display text-2xl text-champagne">5. Cookies &amp; Local Storage</h2>
            <p>
              Essential session storage and local storage keys are used solely to maintain your
              sign-in session, shopping bag, and saved wishlist across page visits. No third-party
              behavioral advertising trackers are embedded.
            </p>
          </section>
        </div>

        <div className="mt-12 flex flex-wrap gap-6 border-t border-hairline pt-6 text-xs uppercase tracking-widest">
          <Link
            to="/terms"
            className="inline-flex min-h-11 items-center text-amber hover:underline"
          >
            Terms &amp; Conditions →
          </Link>
          <Link
            to="/refunds"
            className="inline-flex min-h-11 items-center text-amber hover:underline"
          >
            Refund Policy →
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
