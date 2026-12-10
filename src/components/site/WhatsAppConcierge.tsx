import { useRouterState } from "@tanstack/react-router";
import { MessageCircle } from "lucide-react";
import { useEffect, useState } from "react";

export function WhatsAppConcierge() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const [currentUrl, setCurrentUrl] = useState("");
  const [productTitle, setProductTitle] = useState("");

  useEffect(() => {
    if (typeof window === "undefined") return;
    let obs: MutationObserver | null = null;
    const syncProduct = () => {
      setCurrentUrl(window.location.href);
      if (!pathname.startsWith("/saree/")) {
        setProductTitle("");
        return true;
      }
      const title = document.querySelector("h1")?.textContent?.trim() || "";
      if (title) {
        setProductTitle(title);
        return true;
      }
      return false;
    };

    if (!syncProduct()) {
      obs = new MutationObserver(() => {
        if (syncProduct()) {
          obs?.disconnect();
          obs = null;
        }
      });
      obs.observe(document.body, { childList: true, subtree: true });
    }
    return () => obs?.disconnect();
  }, [pathname]);

  // Use configured phone number or default atelier concierge hotline
  const rawNumber =
    (typeof import.meta !== "undefined" && import.meta.env?.["VITE_WHATSAPP_NUMBER"]) ||
    "919483749415";

  const cleanDigits = rawNumber.replace(/\D/g, "");
  const targetPhone = cleanDigits.length === 10 ? `91${cleanDigits}` : cleanDigits;

  let message =
    "Namaste Rivaaz, I would like personal concierge styling assistance for an upcoming occasion.";
  if (productTitle && currentUrl) {
    message = `Namaste Rivaaz Atelier, I would like to inquire about "${productTitle}". Could you assist with drape details or a video viewing? Ref: ${currentUrl}`;
  }

  const whatsappUrl = `https://wa.me/${targetPhone}?text=${encodeURIComponent(message)}`;

  return (
    <aside
      aria-label="Atelier Concierge"
      className="fixed bottom-4 right-4 z-30 md:bottom-6 md:right-6 print:hidden"
    >
      <a
        href={whatsappUrl}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Atelier Stylist WhatsApp Concierge"
        className="group flex h-12 w-12 items-center justify-center rounded-full border border-champagne/40 bg-espresso/95 text-champagne shadow-[0_8px_25px_rgba(0,0,0,0.5),0_0_15px_rgba(244,217,160,0.15)] backdrop-blur-md transition-all duration-300 hover:border-amber hover:bg-espresso hover:shadow-[0_8px_30px_rgba(200,121,44,0.3)] hover:scale-[1.02] md:h-auto md:w-auto md:gap-2.5 md:px-4 md:py-3"
      >
        <span className="relative flex h-2.5 w-2.5 shrink-0 md:h-3 md:w-3">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-amber opacity-75" />
          <span className="relative inline-flex h-full w-full rounded-full bg-amber" />
        </span>
        <MessageCircle className="h-4 w-4 shrink-0 text-amber transition-transform group-hover:rotate-12" />
        <div className="sr-only md:not-sr-only md:flex md:flex-col md:text-left">
          <span className="font-sans text-xs uppercase tracking-widest text-champagne/80 group-hover:text-champagne">
            Atelier Stylist{" "}
          </span>
          <span className="font-display text-sm text-champagne group-hover:text-ivory">
            WhatsApp Concierge
          </span>
        </div>
      </a>
    </aside>
  );
}
