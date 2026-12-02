import { MessageCircle } from "lucide-react";
import { useEffect, useState } from "react";

export function WhatsAppConcierge() {
  const [currentUrl, setCurrentUrl] = useState("");
  const [productTitle, setProductTitle] = useState("");

  useEffect(() => {
    if (typeof window !== "undefined") {
      setCurrentUrl(window.location.href);
      // Try to read document title or h1 on product page
      const h1 = document.querySelector("h1");
      if (h1 && window.location.pathname.startsWith("/saree/")) {
        setProductTitle(h1.textContent || "");
      } else {
        setProductTitle("");
      }
    }
  }, []);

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
    <aside aria-label="Atelier Concierge" className="fixed bottom-6 right-6 z-40 print:hidden">
      <a
        href={whatsappUrl}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Chat with Rivaaz Saree Stylist on WhatsApp"
        className="group flex items-center gap-2.5 rounded-full border border-champagne/40 bg-espresso/95 px-4 py-3 text-champagne shadow-[0_8px_25px_rgba(0,0,0,0.5),0_0_15px_rgba(244,217,160,0.15)] backdrop-blur-md transition-all duration-300 hover:border-amber hover:bg-espresso hover:shadow-[0_8px_30px_rgba(200,121,44,0.3)] hover:scale-[1.02]"
      >
        <span className="relative flex h-3 w-3">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-amber opacity-75" />
          <span className="relative inline-flex h-3 w-3 rounded-full bg-amber" />
        </span>
        <MessageCircle className="h-4 w-4 text-amber transition-transform group-hover:rotate-12" />
        <div className="flex flex-col text-left">
          <span className="font-sans text-[10px] uppercase tracking-widest text-champagne/60 group-hover:text-champagne/80">
            Atelier Stylist
          </span>
          <span className="font-display text-xs text-champagne group-hover:text-ivory">
            WhatsApp Concierge
          </span>
        </div>
      </a>
    </aside>
  );
}
