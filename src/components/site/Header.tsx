import { Link } from "@tanstack/react-router";
import { Heart, Menu, Search, ShoppingBag, User } from "lucide-react";
import { useState } from "react";
import rivaazLogo from "@/assets/rivaaz-opt1-cutout.png";
import { useCart } from "@/lib/cart";
import { useAuth } from "@/lib/auth";
import { useWishlist } from "@/lib/wishlist";
import { SearchDialog } from "./SearchDialog";
import { MobileMenu } from "./MobileMenu";

export const NAV_LINKS = [
  { to: "/", label: "Home" },
  { to: "/everyday", label: "Everyday Sarees" },
  { to: "/royal-couture", label: "Royal Couture" },
  { to: "/heritage", label: "Heritage" },
] as const;

const iconClass = "h-[18px] w-[18px] stroke-[1.25]";

export function Header({ overlay = false }: { overlay?: boolean }) {
  const { count, setOpen } = useCart();
  const { user } = useAuth();
  const { count: wishlistCount } = useWishlist();
  const [searchOpen, setSearchOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <header
      className={
        (overlay ? "absolute inset-x-0 top-0 " : "relative surface-espresso ") +
        "z-40 border-b border-hairline"
      }
    >
      <div className="border-b border-champagne/15 bg-[#140E0B]/95 py-1.5 px-4 text-center text-[11px] tracking-widest text-champagne/85">
        <span className="font-medium text-amber">ATELIER PRIVILEGE:</span> Use code{" "}
        <span className="font-mono font-semibold text-amber">WELCOME10</span> for 10% off your
        maiden heirloom &middot; Complimentary Insured Transit
      </div>
      <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between px-5 md:px-10">
        <nav className="flex items-center gap-7" aria-label="Main">
          <Link to="/" className="flex items-center text-champagne" aria-label="Rivaaz home">
            <img
              src={rivaazLogo}
              alt="रिवाज़"
              className="h-11 sm:h-12 w-auto object-contain shrink-0 drop-shadow-[0_2px_12px_rgba(244,217,160,0.25)]"
            />
          </Link>
          <ul className="hidden items-center gap-8 md:flex">
            {NAV_LINKS.map((l) => (
              <li key={l.to}>
                <Link
                  to={l.to}
                  className="micro text-champagne/75 transition-colors hover:text-champagne"
                  activeProps={{ className: "micro text-champagne" }}
                  activeOptions={{ exact: true }}
                >
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div className="flex items-center gap-1 text-champagne">
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            className="rounded-full p-2.5 transition-colors hover:bg-champagne/10"
            aria-label="Search sarees"
          >
            <Search className={iconClass} />
          </button>
          <Link
            to="/account"
            search={{ tab: "wishlist" }}
            className="relative rounded-full p-2.5 transition-colors hover:bg-champagne/10"
            aria-label={`Saved Wardrobe, ${wishlistCount} sarees`}
          >
            <Heart className={iconClass} />
            {wishlistCount > 0 && (
              <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-amber px-1 text-[9px] font-medium text-ivory">
                {wishlistCount}
              </span>
            )}
          </Link>
          <Link
            to={user ? "/account" : "/auth"}
            className="rounded-full p-2.5 transition-colors hover:bg-champagne/10"
            aria-label={user ? "My account" : "Sign in"}
          >
            <User className={iconClass} />
          </Link>
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="relative rounded-full p-2.5 transition-colors hover:bg-champagne/10"
            aria-label={`Shopping bag, ${count} items`}
          >
            <ShoppingBag className={iconClass} />
            {count > 0 && (
              <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-amber px-1 text-[9px] font-medium text-ivory">
                {count}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setMenuOpen(true)}
            className="rounded-full p-2.5 transition-colors hover:bg-champagne/10"
            aria-label="Open menu"
          >
            <Menu className={iconClass} />
          </button>
        </div>
      </div>
      <SearchDialog open={searchOpen} onOpenChange={setSearchOpen} />
      <MobileMenu open={menuOpen} onOpenChange={setMenuOpen} />
    </header>
  );
}
