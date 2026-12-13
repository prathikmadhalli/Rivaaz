import { createFileRoute, Link } from "@tanstack/react-router";
import { Clock, Mail, MapPin, MessageCircle } from "lucide-react";
import { PageShell } from "@/components/site/PageShell";
import { Button } from "@/components/ui/button";
import {
  buildWhatsappUrl,
  getBusinessLocation,
  getFormattedWhatsappPhone,
  getSupportEmail,
} from "@/lib/contact";

export const Route = createFileRoute("/contact")({
  head: () => ({
    meta: [
      { title: "Contact Us | Rivaaz (रिवाज़)" },
      {
        name: "description",
        content:
          "Reach Rivaaz concierge for saree styling, order updates, shipping help, or returns.",
      },
      { property: "og:title", content: "Contact Us | Rivaaz (रिवाज़)" },
      {
        property: "og:description",
        content: "Customer support email, WhatsApp concierge, and hours for Rivaaz.",
      },
      { property: "og:type", content: "website" },
    ],
  }),
  component: ContactPage,
});

function ContactPage() {
  const email = getSupportEmail();
  const phoneDisplay = getFormattedWhatsappPhone();
  const location = getBusinessLocation();
  const whatsappHref = buildWhatsappUrl(
    "Namaste Rivaaz, I need assistance with an order or saree inquiry.",
  );

  return (
    <PageShell>
      <article className="mx-auto max-w-[820px] px-5 py-16 md:px-10 md:py-24 text-champagne">
        <p className="micro-xs text-amber">Atelier Support</p>
        <h1 className="display-title mt-3 text-5xl text-champagne md:text-6xl">Contact Us</h1>
        <p className="mt-4 max-w-xl text-sm leading-relaxed text-champagne/85">
          Need help with sizing, drape videos, custom inquiries, order status, or a cancellation?
          Reach our atelier support team directly using any channel below.
        </p>

        <div className="mt-10 grid gap-6 border-t border-hairline pt-8 sm:grid-cols-2">
          <section className="flex flex-col gap-3 border border-hairline bg-espresso/50 p-6">
            <div className="flex items-center gap-2.5 text-amber">
              <Mail className="h-4 w-4" />
              <h2 className="micro-xs">Customer Support Email</h2>
            </div>
            <p className="text-base text-ivory">{email}</p>
            <p className="text-xs leading-relaxed text-champagne/80">
              Best for order modifications, invoice requests, returns, and feedback. We typically
              respond within 1 business day.
            </p>
            <div className="mt-auto pt-2">
              <Button variant="hairline" size="sm" asChild>
                <a href={`mailto:${email}`}>Email Support</a>
              </Button>
            </div>
          </section>

          <section className="flex flex-col gap-3 border border-hairline bg-espresso/50 p-6">
            <div className="flex items-center gap-2.5 text-amber">
              <MessageCircle className="h-4 w-4" />
              <h2 className="micro-xs">Phone &amp; WhatsApp Concierge</h2>
            </div>
            <p className="text-base text-ivory">{phoneDisplay}</p>
            <p className="text-xs leading-relaxed text-champagne/80">
              Speak directly with an atelier stylist for saree previews, weave questions, or urgent
              dispatch help.
            </p>
            <div className="mt-auto pt-2">
              <Button variant="gold" size="sm" asChild>
                <a href={whatsappHref} target="_blank" rel="noopener noreferrer">
                  Chat on WhatsApp
                </a>
              </Button>
            </div>
          </section>

          <section className="flex flex-col gap-2 border border-hairline bg-espresso/35 p-6">
            <div className="flex items-center gap-2.5 text-amber">
              <Clock className="h-4 w-4" />
              <h2 className="micro-xs">Concierge Hours</h2>
            </div>
            <p className="text-sm text-ivory">Monday – Saturday, 10:00 AM – 7:00 PM IST</p>
            <p className="text-xs text-champagne/80">Closed on Sundays &amp; national holidays.</p>
          </section>

          <section className="flex flex-col gap-2 border border-hairline bg-espresso/35 p-6">
            <div className="flex items-center gap-2.5 text-amber">
              <MapPin className="h-4 w-4" />
              <h2 className="micro-xs">Operating Studio</h2>
            </div>
            <p className="text-sm text-ivory">Rivaaz Handloom Atelier</p>
            <p className="text-xs text-champagne/80">{location}</p>
          </section>
        </div>

        <div className="mt-12 flex flex-wrap gap-6 border-t border-hairline pt-6 text-xs uppercase tracking-widest">
          <Link to="/track-order" className="inline-flex min-h-11 items-center text-amber hover:underline">
            Track My Order →
          </Link>
          <Link to="/refunds" className="inline-flex min-h-11 items-center text-amber hover:underline">
            Refund &amp; Cancellation Policy →
          </Link>
          <Link to="/shipping" className="inline-flex min-h-11 items-center text-amber hover:underline">
            Shipping Policy →
          </Link>
          <Link to="/" className="inline-flex min-h-11 items-center text-champagne/80 hover:text-champagne">
            Return Home
          </Link>
        </div>
      </article>
    </PageShell>
  );
}
