import { Link } from "@tanstack/react-router";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import rivaazLogo from "@/assets/rivaaz-opt1-cutout.png";
import { useAuth } from "@/lib/auth";
import { NAV_LINKS } from "./Header";

export function MobileMenu({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
}) {
  const { user, signOut } = useAuth();
  const close = () => onOpenChange(false);
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        className="surface-espresso w-[88vw] border-hairline text-champagne sm:max-w-sm"
      >
        <SheetHeader>
          <SheetTitle className="flex items-center font-display text-champagne">
            <img
              src={rivaazLogo}
              alt="रिवाज़"
              className="h-10 w-auto object-contain drop-shadow-[0_2px_10px_rgba(244,217,160,0.2)]"
            />
          </SheetTitle>
        </SheetHeader>
        <nav className="mt-10 flex flex-col gap-6" aria-label="Menu">
          {NAV_LINKS.map((l) => (
            <Link
              key={l.to}
              to={l.to}
              onClick={close}
              className="font-display text-3xl text-champagne/85 hover:text-champagne"
            >
              {l.label}
            </Link>
          ))}
        </nav>
        <div className="mt-12 flex flex-col gap-4 border-t border-hairline pt-8">
          {user ? (
            <>
              <Link to="/account" onClick={close} className="micro text-champagne/80">
                My orders
              </Link>
              <button
                type="button"
                onClick={async () => {
                  await signOut();
                  close();
                }}
                className="micro text-left text-champagne/85 hover:text-champagne"
              >
                Sign out
              </button>
            </>
          ) : (
            <Link to="/auth" onClick={close} className="micro text-champagne/80">
              Sign in / Create account
            </Link>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
