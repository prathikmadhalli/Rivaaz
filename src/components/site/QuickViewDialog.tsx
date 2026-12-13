import { Link } from "@tanstack/react-router";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useCart } from "@/lib/cart";
import { formatINR } from "@/lib/pricing";
import type { Product } from "@/lib/types";
import { SareeImage } from "./SareeImage";
import { RatingBadge } from "./StarRating";

export function QuickViewDialog({
  product,
  onClose,
}: {
  product: Product | null;
  onClose: () => void;
}) {
  const { add } = useCart();
  return (
    <Dialog open={!!product} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="surface-espresso max-w-3xl gap-0 border-hairline p-0 text-champagne">
        {product && (
          <div className="grid md:grid-cols-2">
            <SareeImage
              src={product.images[0]}
              alt={product.title}
              sizes="(max-width: 767px) 92vw, 384px"
              width={1024}
              height={1280}
              fetchPriority="low"
              className="aspect-[4/5] h-full w-full object-cover"
            />
            <div className="flex flex-col gap-4 p-7">
              <p className="micro-xs text-champagne/80">{product.fabric_type}</p>
              <DialogTitle className="font-display text-3xl font-normal text-champagne">
                {product.title}
              </DialogTitle>
              <RatingBadge rating={Number(product.avg_rating)} count={product.review_count} />
              <DialogDescription className="text-sm leading-relaxed text-champagne/85">
                {product.description}
              </DialogDescription>
              <dl className="grid grid-cols-2 gap-3 border-y border-hairline py-4 text-xs">
                <div>
                  <dt className="micro-xs text-champagne/80">Weave</dt>
                  <dd>{product.weave_technique}</dd>
                </div>
                <div>
                  <dt className="micro-xs text-champagne/80">Origin</dt>
                  <dd>{product.weave_origin}</dd>
                </div>
                <div>
                  <dt className="micro-xs text-champagne/80">Blouse</dt>
                  <dd>{product.blouse_details}</dd>
                </div>
                <div>
                  <dt className="micro-xs text-champagne/80">Drape</dt>
                  <dd>{product.weight_feel}</dd>
                </div>
              </dl>
              <p className="font-display text-2xl text-ivory">{formatINR(product.price_inr)}</p>
              <div className="mt-auto flex flex-col gap-2">
                <Button
                  variant="gold"
                  size="xl"
                  disabled={product.stock_count <= 0}
                  onClick={() => {
                    add(product.id);
                    onClose();
                  }}
                >
                  {product.stock_count <= 0 ? "Sold out" : "Add to bag"}
                </Button>
                <Link
                  to="/saree/$slug"
                  params={{ slug: product.slug }}
                  onClick={onClose}
                  className="micro py-2 text-center text-champagne/85 hover:text-champagne"
                >
                  View full details →
                </Link>
              </div>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
