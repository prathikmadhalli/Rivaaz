import { useQuery } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import { Minus, Plus, X } from "lucide-react";
import { useState } from "react";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useCart } from "@/lib/cart";
import { productsQuery } from "@/lib/products";
import { FREE_SHIPPING_THRESHOLD, formatINR, priceBreakdown } from "@/lib/pricing";
import { useCoupon } from "@/lib/coupon";
import { SareeImage } from "./SareeImage";

export function CartDrawer() {
  const { lines, open, setOpen, setQty, remove } = useCart();
  const navigate = useNavigate();
  const { data: products = [] } = useQuery({ ...productsQuery(), enabled: open, staleTime: 5_000 });
  const { coupon, apply, clear: clearCoupon, error: couponError } = useCoupon();
  const [code, setCode] = useState("");

  const items = lines
    .map((l) => ({ line: l, product: products.find((p) => p.id === l.product_id) }))
    .filter((x) => x.product);
  const breakdown = priceBreakdown({
    lines: items.map((i) => ({ price: i.product!.price_inr, quantity: i.line.quantity })),
    coupon,
  });
  const stockIssue = items.some((i) => i.product!.stock_count < i.line.quantity);

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetContent
        side="right"
        className="surface-espresso flex w-full flex-col gap-0 border-hairline p-0 text-champagne sm:max-w-md"
      >
        <SheetHeader className="shrink-0 border-b border-hairline px-6 py-5">
          <SheetTitle className="font-display text-2xl font-normal tracking-wide text-champagne">
            Your bag
          </SheetTitle>
          <SheetDescription className="micro-xs text-champagne/80">
            {breakdown.subtotal - breakdown.discount >= FREE_SHIPPING_THRESHOLD
              ? "Complimentary shipping across India"
              : `Free shipping in India above ${formatINR(FREE_SHIPPING_THRESHOLD)}`}
          </SheetDescription>
        </SheetHeader>

        <div className="scrollbar-atelier min-h-0 flex-1 overflow-y-auto px-6 py-4">
          {items.length === 0 && (
            <div className="flex min-h-full flex-col items-center justify-center gap-4 py-12 text-center">
              <p className="font-display text-2xl">Your bag is waiting</p>
              <p className="text-sm text-champagne/80">Discover a drape that feels like yours.</p>
              <Button variant="pill" size="pill" onClick={() => setOpen(false)} asChild>
                <Link to="/everyday">Explore sarees →</Link>
              </Button>
            </div>
          )}
          {items.length > 0 && (
            <>
              <ul className="flex flex-col divide-y divide-hairline">
                {items.map(({ line, product }) => {
                  const p = product!;
                  const low = p.stock_count < line.quantity;
                  return (
                    <li key={p.id} className="flex gap-4 py-4">
                      <Link
                        to="/saree/$slug"
                        params={{ slug: p.slug }}
                        onClick={() => setOpen(false)}
                        className="block aspect-[4/5] w-24 shrink-0 overflow-hidden border border-hairline/70 bg-espresso-deep/60"
                      >
                        <SareeImage
                          src={p.images[0]}
                          alt={p.title}
                          sizes="96px"
                          loading="lazy"
                          width={1024}
                          height={1280}
                          className="h-full w-full object-contain object-center"
                        />
                      </Link>
                      <div className="flex min-w-0 flex-1 flex-col gap-1">
                        <div className="flex items-start justify-between gap-2">
                          <Link
                            to="/saree/$slug"
                            params={{ slug: p.slug }}
                            onClick={() => setOpen(false)}
                            className="font-display text-lg leading-tight"
                          >
                            {p.title}
                          </Link>
                          <button
                            type="button"
                            onClick={() => remove(p.id)}
                            aria-label={`Remove ${p.title}`}
                            className="text-champagne/80 hover:text-champagne"
                          >
                            <X className="h-4 w-4" strokeWidth={1.25} />
                          </button>
                        </div>
                        <p className="micro-xs text-champagne/80">{p.fabric_type}</p>
                        {low && (
                          <p className="text-xs text-amber">
                            {p.stock_count === 0
                              ? "Sold out — please remove"
                              : `Only ${p.stock_count} left`}
                          </p>
                        )}
                        <div className="mt-auto flex items-center justify-between pt-2">
                          <div className="flex items-center border border-hairline">
                            <button
                              type="button"
                              className="p-2 hover:bg-champagne/10"
                              onClick={() => setQty(p.id, line.quantity - 1)}
                              aria-label="Decrease quantity"
                            >
                              <Minus className="h-3 w-3" />
                            </button>
                            <span className="w-8 text-center text-sm">{line.quantity}</span>
                            <button
                              type="button"
                              className="p-2 hover:bg-champagne/10 disabled:opacity-30"
                              disabled={line.quantity >= p.stock_count}
                              onClick={() => setQty(p.id, line.quantity + 1)}
                              aria-label="Increase quantity"
                            >
                              <Plus className="h-3 w-3" />
                            </button>
                          </div>
                          <span className="text-sm">{formatINR(p.price_inr * line.quantity)}</span>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>

              <div className="mt-2 border-t border-hairline pt-5 pb-4">
                {coupon ? (
                  <div className="mb-4 flex items-center justify-between border border-amber/30 bg-amber/5 px-3 py-2 text-sm">
                    <span className="micro-xs font-mono text-amber">
                      Code {coupon.code} applied ({coupon.percent_off}% off)
                    </span>
                    <button
                      type="button"
                      className="micro-xs text-champagne/85 hover:text-champagne underline"
                      onClick={clearCoupon}
                    >
                      Remove
                    </button>
                  </div>
                ) : (
                  <div className="mb-4 space-y-2.5">
                    <form
                      method="post"
                      className="flex gap-2"
                      onSubmit={(e) => {
                        e.preventDefault();
                        void apply(code);
                      }}
                    >
                      <input
                        value={code}
                        onChange={(e) => setCode(e.target.value)}
                        placeholder="Coupon code"
                        aria-label="Coupon code"
                        className="flex-1 border border-hairline bg-transparent px-3 py-2 text-sm uppercase tracking-widest placeholder:normal-case placeholder:tracking-normal placeholder:text-champagne/70 focus:border-champagne/50 focus:outline-none"
                      />
                      <Button type="submit" variant="hairline" size="default">
                        Apply
                      </Button>
                    </form>
                    {couponError && <p className="text-xs text-amber">{couponError}</p>}
                    <div className="space-y-1.5 pt-1">
                      <p className="text-xs uppercase tracking-wider text-champagne/80">
                        Available Atelier Privileges:
                      </p>
                      <div className="flex flex-col gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setCode("WELCOME10");
                            void apply("WELCOME10");
                          }}
                          className="flex items-center justify-between border border-amber/30 bg-amber/5 px-2.5 py-2 text-left text-xs text-champagne hover:border-amber transition-colors"
                        >
                          <div>
                            <span className="font-mono font-medium text-amber">WELCOME10</span>
                            <span className="ml-2 text-xs text-champagne/85">
                              10% Off First Acquisition
                            </span>
                          </div>
                          <span className="text-xs font-medium uppercase tracking-wider text-amber">
                            Apply
                          </span>
                        </button>
                        {breakdown.subtotal >= 50000 ? (
                          <button
                            type="button"
                            onClick={() => {
                              setCode("ROYAL15");
                              void apply("ROYAL15");
                            }}
                            className="flex items-center justify-between border border-amber/30 bg-amber/5 px-2.5 py-2 text-left text-xs text-champagne hover:border-amber transition-colors"
                          >
                            <div>
                              <span className="font-mono font-medium text-amber">ROYAL15</span>
                              <span className="ml-2 text-xs text-champagne/85">
                                15% Off Royal Couture
                              </span>
                            </div>
                            <span className="text-xs font-medium uppercase tracking-wider text-amber">
                              Apply
                            </span>
                          </button>
                        ) : (
                          <div className="flex items-center justify-between border border-hairline px-2.5 py-2 text-xs text-champagne/80">
                            <div>
                              <span className="font-mono font-medium">ROYAL15</span>
                              <span className="ml-2 text-xs">15% Off (Orders above ₹50,000)</span>
                            </div>
                            <span className="text-xs">
                              Add {formatINR(50000 - breakdown.subtotal)} to unlock
                            </span>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                )}
                <dl className="space-y-1.5 text-sm">
                  <div className="flex justify-between text-champagne/85">
                    <dt>Subtotal</dt>
                    <dd>{formatINR(breakdown.subtotal)}</dd>
                  </div>
                  {breakdown.discount > 0 && (
                    <div className="flex justify-between text-amber">
                      <dt>Discount</dt>
                      <dd>−{formatINR(breakdown.discount)}</dd>
                    </div>
                  )}
                  <div className="flex justify-between text-champagne/85">
                    <dt>Shipping (India)</dt>
                    <dd>
                      {breakdown.shipping === 0 ? "Complimentary" : formatINR(breakdown.shipping)}
                    </dd>
                  </div>
                  <div className="flex justify-between pt-2 font-display text-xl text-ivory">
                    <dt>Total</dt>
                    <dd>{formatINR(breakdown.total)}</dd>
                  </div>
                </dl>
                <Button
                  variant="gold"
                  size="xl"
                  className="mt-5 w-full"
                  disabled={stockIssue}
                  onClick={async () => {
                    setOpen(false);
                    const { data } = await supabase.auth.getSession();
                    navigate(
                      data.session
                        ? { to: "/checkout" }
                        : { to: "/auth", search: { redirect: "/checkout" } },
                    );
                  }}
                >
                  Proceed to checkout
                </Button>
              </div>
            </>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
