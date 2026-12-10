import { Link } from "@tanstack/react-router";
import { motion } from "framer-motion";
import { Eye, Heart } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useCart } from "@/lib/cart";
import { useWishlist } from "@/lib/wishlist";
import { formatINR } from "@/lib/pricing";
import type { Product } from "@/lib/types";
import { RatingBadge } from "./StarRating";

export function ProductCard({
  product,
  onQuickView,
  index = 0,
}: {
  product: Product;
  onQuickView?: (p: Product) => void;
  index?: number;
}) {
  const { add } = useCart();
  const { toggleWishlist, isInWishlist } = useWishlist();
  const royal = product.category === "premium";
  const soldOut = product.stock_count <= 0;
  const isSaved = isInWishlist(product.id);
  const hasSale = Boolean(
    (product.original_price_inr && product.original_price_inr > product.price_inr) ||
    product.is_on_sale,
  );
  const discountPercent =
    product.original_price_inr && product.original_price_inr > product.price_inr
      ? Math.round(
          ((product.original_price_inr - product.price_inr) / product.original_price_inr) * 100,
        )
      : 0;

  return (
    <motion.article
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-60px" }}
      transition={{ duration: 0.7, delay: (index % 4) * 0.08, ease: [0.22, 1, 0.36, 1] }}
      className={
        "group flex min-w-0 flex-col transition-shadow duration-500 " +
        (royal
          ? "border border-amber/40 bg-espresso-deep/60 hover:glow-amber"
          : "border border-hairline bg-mocha-light/20 hover:border-champagne/40")
      }
    >
      <div className="relative aspect-[4/5] overflow-hidden">
        <Link to="/saree/$slug" params={{ slug: product.slug }} aria-label={product.title}>
          <img
            src={product.images[0]}
            alt={product.title}
            loading="lazy"
            width={1024}
            height={1280}
            className="h-full w-full object-cover transition-transform duration-[1200ms] ease-out group-hover:scale-[1.04]"
          />
        </Link>
        <div className="pointer-events-none absolute inset-x-0 top-0 flex flex-wrap gap-1.5 p-3 pr-14">
          {hasSale && (
            <Badge
              variant="amber"
              className="border-amber/70 bg-amber font-sans text-[10px] font-semibold tracking-wider text-espresso shadow-md"
            >
              {product.sale_tag ||
                (discountPercent > 0 ? `${discountPercent}% OFF` : "FESTIVE SALE")}
            </Badge>
          )}
          {royal && product.silk_mark && <Badge variant="amber">Silk Mark</Badge>}
          {!royal && product.blouse_details.toLowerCase().includes("included") && (
            <Badge variant="gold">Blouse piece</Badge>
          )}
          {soldOut ? (
            <Badge variant="gold">Sold out</Badge>
          ) : product.stock_count <= 2 ? (
            <Badge variant="gold">Only {product.stock_count} left</Badge>
          ) : null}
        </div>
        <button
          type="button"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            toggleWishlist(product.id, product.title);
          }}
          aria-label={isSaved ? "Remove from saved wardrobe" : "Save to wardrobe"}
          className="absolute top-3 right-3 z-10 flex h-8 w-8 items-center justify-center rounded-full border border-champagne/30 bg-espresso/80 text-champagne backdrop-blur-md transition-all hover:scale-110 hover:border-amber"
        >
          <Heart
            className={"h-4 w-4 " + (isSaved ? "fill-amber text-amber" : "text-champagne/80")}
            strokeWidth={1.5}
          />
        </button>
        {onQuickView && (
          <button
            type="button"
            onClick={() => onQuickView(product)}
            className="absolute bottom-3 right-3 flex items-center gap-2 rounded-full border border-champagne/40 bg-espresso-deep/80 px-3 py-2 text-champagne backdrop-blur transition-opacity duration-300 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100"
          >
            <Eye className="h-3.5 w-3.5" strokeWidth={1.25} />
            <span className="micro-xs">Quick view</span>
          </button>
        )}
      </div>

      <div className="flex flex-1 flex-col gap-2 p-4">
        {royal && (
          <p className="micro-xs text-amber">
            {product.weave_origin.split(",")[0]}
            {product.craft_hours ? ` · ${product.craft_hours} hrs on the loom` : ""}
          </p>
        )}
        {!royal && <p className="micro-xs text-champagne/60">{product.fabric_type}</p>}
        <Link to="/saree/$slug" params={{ slug: product.slug }}>
          <h3
            className={
              (royal ? "text-2xl" : "text-xl") + " font-display leading-tight text-champagne"
            }
          >
            {product.title}
          </h3>
        </Link>
        <RatingBadge rating={Number(product.avg_rating)} count={product.review_count} />
        <div className="mt-auto flex flex-wrap items-end justify-between gap-2.5 pt-3">
          <div className="flex min-w-0 flex-col">
            <div className="flex items-baseline gap-2">
              <span className="font-display text-xl text-ivory">
                {formatINR(product.price_inr)}
              </span>
              {discountPercent > 0 && product.original_price_inr && (
                <span className="text-xs text-champagne/45 line-through decoration-amber/60">
                  {formatINR(product.original_price_inr)}
                </span>
              )}
            </div>
            {discountPercent > 0 && product.original_price_inr && (
              <span className="text-[10px] font-medium tracking-wide text-amber">
                Save {formatINR(product.original_price_inr - product.price_inr)} ({discountPercent}%
                off)
              </span>
            )}
          </div>
          <Button
            variant={royal ? "amber" : "hairline"}
            size="sm"
            disabled={soldOut}
            onClick={() => add(product.id)}
          >
            {soldOut ? "Sold out" : "Add to bag"}
          </Button>
        </div>
      </div>
    </motion.article>
  );
}
