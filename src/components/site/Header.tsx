import { Link } from "@tanstack/react-router";
import { Heart, Menu, Search, ShoppingBag, User } from "lucide-react";
import { useEffect, useRef, useState } from "react";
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

export function Header({ overlay = false, royal = false }: { overlay?: boolean; royal?: boolean }) {
  const { count, setOpen } = useCart();
  const { user } = useAuth();
  const { count: wishlistCount } = useWishlist();
  const [searchOpen, setSearchOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [scrollRoyal, setScrollRoyal] = useState(false);
  const headerRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const updateHeaderState = () => {
      setScrolled(window.scrollY > 24);
      if (!overlay) {
        setScrollRoyal(false);
        return;
      }
      const royalSections = document.querySelectorAll<HTMLElement>('[data-nav-surface="royal"]');
      // Use offsetHeight (not getBoundingClientRect().bottom) because before `scrolled`
      // switches the overlay header from `absolute` to `fixed`, its viewport rect goes negative.
      const navHeight = headerRef.current?.offsetHeight ?? 96;
      const enterY = navHeight + 16;
      let inRoyal = false;
      royalSections.forEach((sec) => {
        const rect = sec.getBoundingClientRect();
        if (rect.top <= enterY && rect.bottom > navHeight) {
          inRoyal = true;
        }
      });
      setScrollRoyal(inRoyal);
    };

    updateHeaderState();
    window.addEventListener("scroll", updateHeaderState, { passive: true });
    window.addEventListener("resize", updateHeaderState, { passive: true });
    return () => {
      window.removeEventListener("scroll", updateHeaderState);
      window.removeEventListener("resize", updateHeaderState);
    };
  }, [overlay]);

  const isTransparentHero = overlay && !scrolled;
  const isRoyalNav = !isTransparentHero && (royal || (overlay && scrollRoyal));
  const darkRightIcons = isTransparentHero;

  const iconClass = darkRightIcons
    ? "h-[18px] w-[18px] stroke-[2] lg:stroke-[1.75]"
    : "h-[18px] w-[18px] stroke-[1.5]";

  const rightActionColor = darkRightIcons ? "text-[#5B4632]" : "text-champagne";
  const rightHoverBg = darkRightIcons ? "hover:bg-[#5B4632]/15" : "hover:bg-champagne/10";
  const rightBadgeStyle = darkRightIcons
    ? "bg-[#5B4632] text-ivory"
    : "bg-amber text-espresso-deep";

  return (
    <header
      ref={headerRef}
      data-nav-theme={isTransparentHero ? "hero" : isRoyalNav ? "royal" : "espresso"}
      className={
        (overlay
          ? scrolled
            ? "fixed inset-x-0 top-0 surface-espresso shadow-soft border-b border-hairline "
            : "absolute inset-x-0 top-0 "
          : "sticky top-0 surface-espresso border-b border-hairline ") +
        "z-40 transition-colors duration-300"
      }
    >
      {!isTransparentHero && (
        <div
          aria-hidden="true"
          className={
            "pointer-events-none absolute inset-0 z-0 surface-royal-nav transition-opacity duration-300 " +
            (isRoyalNav ? "opacity-100" : "opacity-0")
          }
        />
      )}
      <div className="relative z-10 border-b border-champagne/15 bg-[#140E0B]/95 px-4 py-1.5 text-center text-xs tracking-widest text-champagne/85">
        <span className="font-medium text-amber">ATELIER PRIVILEGE:</span> Use code{" "}
        <span className="font-mono font-semibold text-amber">WELCOME10</span> for 10% off your
        maiden heirloom &middot; Complimentary Insured Transit
      </div>
      <div className="relative z-10 mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-4 px-4 sm:gap-6 md:px-6 lg:px-10">
        <nav className="flex items-center gap-4 md:gap-5 lg:gap-7" aria-label="Main">
          <Link
            to="/"
            className="flex min-h-11 items-center text-champagne"
            aria-label="Rivaaz home"
          >
            <img
              src={rivaazLogo}
              alt="रिवाज़"
              className="h-10 sm:h-11 md:h-10 lg:h-12 w-auto object-contain shrink-0 drop-shadow-[0_2px_12px_rgba(244,217,160,0.25)]"
            />
          </Link>
          <ul className="hidden items-center gap-4 md:flex lg:gap-7 xl:gap-8">
            {NAV_LINKS.map((l) => (
              <li key={l.to}>
                <Link
                  to={l.to}
                  className="micro inline-flex min-h-11 items-center whitespace-nowrap tracking-[0.09em] text-champagne/85 transition-colors hover:text-champagne lg:tracking-[0.14em]"
                  activeProps={{
                    className:
                      "micro inline-flex min-h-11 items-center whitespace-nowrap tracking-[0.09em] text-champagne underline decoration-amber decoration-2 underline-offset-8 lg:tracking-[0.14em]",
                  }}
                  activeOptions={{ exact: true }}
                >
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div className={`relative z-10 flex items-center gap-0.5 sm:gap-1 ${rightActionColor}`}>
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            className={`flex h-11 w-11 items-center justify-center rounded-full transition-colors ${rightHoverBg}`}
            aria-label="Search sarees"
          >
            <Search className={iconClass} />
          </button>
          <Link
            to="/account"
            search={{ tab: "wishlist" }}
            className={`relative flex h-11 w-11 items-center justify-center rounded-full transition-colors ${rightHoverBg}`}
            aria-label={`Saved Wardrobe, ${wishlistCount} sarees`}
          >
            <Heart className={iconClass} />
            {wishlistCount > 0 && (
              <span
                className={`absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px] font-medium ${rightBadgeStyle}`}
              >
                {wishlistCount}
              </span>
            )}
          </Link>
          <Link
            to={user ? "/account" : "/auth"}
            className={`flex h-11 w-11 items-center justify-center rounded-full transition-colors ${rightHoverBg}`}
            aria-label={user ? "My account" : "Sign in"}
          >
            <User className={iconClass} />
          </Link>
          <button
            type="button"
            onClick={() => setOpen(true)}
            className={`relative flex h-11 w-11 items-center justify-center rounded-full transition-colors ${rightHoverBg}`}
            aria-label={`Shopping bag, ${count} items`}
          >
            <ShoppingBag className={iconClass} />
            {count > 0 && (
              <span
                className={`absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px] font-medium ${rightBadgeStyle}`}
              >
                {count}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setMenuOpen(true)}
            className={`flex h-11 w-11 items-center justify-center rounded-full transition-colors ${rightHoverBg}`}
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
