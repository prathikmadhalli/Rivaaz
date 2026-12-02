import { Link } from "@tanstack/react-router";
import rivaazLogo from "@/assets/rivaaz-opt1-cutout.png";

export function Footer() {
  return (
    <footer className="surface-espresso border-t border-hairline text-champagne">
      <div className="mx-auto grid max-w-[1440px] gap-10 px-5 py-16 md:grid-cols-4 md:px-10">
        <div className="md:col-span-2">
          <img
            src={rivaazLogo}
            alt="रिवाज़"
            className="h-14 sm:h-16 w-auto object-contain drop-shadow-[0_2px_16px_rgba(244,217,160,0.2)]"
          />
          <p className="mt-4 max-w-sm text-sm leading-relaxed text-champagne/65">
            Handpicked handloom sarees from India's weaving clusters — everyday drapes and heirloom
            couture, chosen one at a time.
          </p>
        </div>
        <div className="flex flex-col gap-3">
          <p className="micro-xs text-champagne/50">Shop</p>
          <Link to="/everyday" className="text-sm text-champagne/80 hover:text-champagne">
            Everyday Grace
          </Link>
          <Link to="/royal-couture" className="text-sm text-champagne/80 hover:text-champagne">
            Royal Couture
          </Link>
          <Link to="/heritage" className="text-sm text-champagne/80 hover:text-champagne">
            Heritage &amp; Craft
          </Link>
        </div>
        <div className="flex flex-col gap-3">
          <p className="micro-xs text-champagne/70">Care &amp; Policies</p>
          <Link to="/account" className="text-sm text-champagne/80 hover:text-champagne">
            Track my order
          </Link>
          <p className="text-sm text-champagne/70">Free shipping in India above ₹5,000</p>
          <p className="text-sm text-champagne/70">Cash on Delivery up to ₹25,000</p>
          <p className="text-xs text-champagne/70 mt-1">
            Authentic Handloom Certified · DPDP 2023 Compliant
          </p>
        </div>
      </div>
      <div className="border-t border-hairline">
        <p className="micro-xs mx-auto max-w-[1440px] px-5 py-5 text-champagne/70 md:px-10">
          © {new Date().getFullYear()} Rivaaz (रिवाज़) · Woven in India · All rights reserved
        </p>
      </div>
    </footer>
  );
}
