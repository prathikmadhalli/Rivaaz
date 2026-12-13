import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { BadgeCheck, Clock, Heart, MapPin } from "lucide-react";
import { PageShell } from "@/components/site/PageShell";
import { SareeImage } from "@/components/site/SareeImage";
import { ZoomImage } from "@/components/site/ZoomImage";
import { Reviews } from "@/components/site/Reviews";
import { RatingBadge } from "@/components/site/StarRating";
import { PincodeEstimator } from "@/components/site/PincodeEstimator";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { productBySlugQuery } from "@/lib/products";
import { useCart } from "@/lib/cart";
import { useWishlist } from "@/lib/wishlist";
import { COD_MAX_TOTAL, formatINR } from "@/lib/pricing";
import type { CareInstructions } from "@/lib/types";

export const Route = createFileRoute("/saree/$slug")({
  loader: async ({ context, params }) => {
    const product = await context.queryClient.ensureQueryData(productBySlugQuery(params.slug));
    if (!product) throw notFound();
    return {
      title: product.title,
      description: product.description,
      image: product.images[0] || "",
    };
  },
  head: ({ loaderData }) => ({
    meta: loaderData
      ? [
          { title: `${loaderData.title} | Rivaaz (रिवाज़)` },
          { name: "description", content: loaderData.description },
          { property: "og:title", content: `${loaderData.title} | Rivaaz (रिवाज़)` },
          { property: "og:description", content: loaderData.description },
          { property: "og:type", content: "product" },
          ...(loaderData.image ? [{ property: "og:image", content: loaderData.image }] : []),
          { name: "twitter:card", content: "summary_large_image" },
          ...(loaderData.image ? [{ name: "twitter:image", content: loaderData.image }] : []),
        ]
      : [{ title: "Saree unavailable | Rivaaz (रिवाज़)" }, { name: "robots", content: "noindex" }],
  }),
  notFoundComponent: () => (
    <PageShell>
      <div className="mx-auto max-w-xl px-5 py-32 text-center">
        <h1 className="display-title text-5xl">This saree has found its home</h1>
        <p className="mt-4 text-sm text-champagne/70">
          It may have sold out or been retired from the collection.
        </p>
        <Button variant="pill" size="pill" className="mt-8" asChild>
          <Link to="/everyday">Browse sarees →</Link>
        </Button>
      </div>
    </PageShell>
  ),
  component: ProductPage,
});

function ProductPage() {
  const { slug } = Route.useParams();
  const { data: product } = useSuspenseQuery(productBySlugQuery(slug));
  const { add } = useCart();
  const { toggleWishlist, isInWishlist } = useWishlist();
  const [active, setActive] = useState(0);
  if (!product) return null;

  const isSaved = isInWishlist(product.id);
  const royal = product.category === "premium";
  const gallery = [
    ...new Set([...product.images, product.zari_detail_image].filter(Boolean) as string[]),
  ];
  const care = (product.care_instructions ?? {}) as CareInstructions;
  const soldOut = product.stock_count <= 0;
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

  const specs: [string, string][] = [
    ["Fabric composition", product.fabric_type],
    ["Weave & craft technique", product.weave_technique],
    ["Origin / GI region", product.weave_origin],
    ["Saree dimensions", product.dimensions],
    ["Blouse piece", product.blouse_details],
    ["Weight & drape feel", product.weight_feel],
  ];

  return (
    <PageShell royal={royal}>
      <div className="mx-auto max-w-[1440px] px-5 py-10 md:px-10 md:py-16">
        <nav className="micro-xs mb-8 text-champagne/80" aria-label="Breadcrumb">
          <Link to="/" className="hover:text-champagne">
            Home
          </Link>{" "}
          /{" "}
          <Link to={royal ? "/royal-couture" : "/everyday"} className="hover:text-champagne">
            {royal ? "Royal Couture" : "Everyday Grace"}
          </Link>{" "}
          / <span className="text-champagne">{product.title}</span>
        </nav>

        <div className="grid gap-10 lg:grid-cols-[1.1fr_1fr] lg:gap-16">
          <div className="flex flex-col-reverse gap-4 md:flex-row">
            <div className="flex gap-3 md:flex-col">
              {gallery.map((src, i) => (
                <button
                  key={src}
                  type="button"
                  onClick={() => setActive(i)}
                  aria-label={`View image ${i + 1}`}
                  className={
                    "h-24 w-20 overflow-hidden border " +
                    (active === i
                      ? "border-champagne"
                      : "border-hairline opacity-70 hover:opacity-100")
                  }
                >
                  <SareeImage
                    src={src}
                    alt=""
                    sizes="80px"
                    width={1024}
                    height={1280}
                    className="h-full w-full object-cover"
                    loading="lazy"
                  />
                </button>
              ))}
            </div>
            <div className="flex-1">
              <ZoomImage src={gallery[active] ?? product.images[0] ?? ""} alt={product.title} />
            </div>
          </div>

          <div className="flex flex-col gap-5">
            <div className="flex flex-wrap gap-2">
              {hasSale && (
                <Badge
                  variant="amber"
                  className="border-amber/70 bg-amber font-sans text-xs font-semibold tracking-wider text-espresso-deep shadow-md"
                >
                  {product.sale_tag ||
                    (discountPercent > 0 ? `${discountPercent}% OFF` : "FESTIVE SALE")}
                </Badge>
              )}
              {royal && product.silk_mark && (
                <Badge variant="amber">
                  <BadgeCheck className="mr-1 h-3 w-3" /> Silk Mark certified
                </Badge>
              )}
              {product.blouse_details.toLowerCase().includes("included") && (
                <Badge variant="gold">Blouse piece included</Badge>
              )}
              {product.cod_available && product.price_inr <= COD_MAX_TOTAL && (
                <Badge variant="gold">Cash on Delivery</Badge>
              )}
            </div>
            <p className={"micro-xs " + (royal ? "text-amber" : "text-champagne/80")}>
              {royal ? "Royal Couture" : "Everyday Grace"}
            </p>
            <h1 className="display-title text-5xl text-champagne md:text-6xl">{product.title}</h1>
            <RatingBadge rating={Number(product.avg_rating)} count={product.review_count} />

            <div className="flex flex-col gap-1.5">
              <div className="flex items-baseline gap-3">
                <p className="font-display text-3xl text-ivory">{formatINR(product.price_inr)}</p>
                {discountPercent > 0 && product.original_price_inr && (
                  <span className="font-display text-xl text-champagne/80 line-through decoration-amber/80">
                    {formatINR(product.original_price_inr)}
                  </span>
                )}
                {discountPercent > 0 && (
                  <span className="rounded-full border border-amber/50 bg-espresso-deep/75 px-2.5 py-0.5 text-xs font-semibold text-amber">
                    {discountPercent}% OFF
                  </span>
                )}
              </div>
              {discountPercent > 0 && product.original_price_inr && (
                <p className="text-xs font-medium text-amber">
                  {product.sale_tag || "Festive Privilege"}: You save{" "}
                  {formatINR(product.original_price_inr - product.price_inr)}
                </p>
              )}
            </div>

            <div className="border border-hairline px-3.5 py-2.5 text-xs text-champagne">
              Atelier Privilege: Use code{" "}
              <strong className="font-mono text-amber">WELCOME10</strong> for 10% off at checkout
              (Save {formatINR(Math.floor(product.price_inr * 0.1))})
            </div>
            <p className="max-w-lg text-sm leading-relaxed text-champagne/80">
              {product.description}
            </p>

            {royal && (
              <div className="flex flex-wrap gap-6 border-y border-amber/30 py-4 text-sm text-champagne/85">
                <span className="inline-flex items-center gap-2">
                  <MapPin className="h-4 w-4 text-amber" strokeWidth={1.25} />{" "}
                  {product.weave_origin}
                </span>
                {product.craft_hours ? (
                  <span className="inline-flex items-center gap-2">
                    <Clock className="h-4 w-4 text-amber" strokeWidth={1.25} />{" "}
                    {product.craft_hours} hours on the loom
                  </span>
                ) : null}
              </div>
            )}

            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <Button
                variant={royal ? "amber" : "gold"}
                size="xl"
                className="sm:min-w-64"
                disabled={soldOut}
                onClick={() => add(product.id)}
              >
                {soldOut ? "Sold out" : "Add to bag"}
              </Button>
              <Button
                type="button"
                variant="hairline"
                size="xl"
                onClick={() => toggleWishlist(product.id, product.title)}
                className={
                  "border-champagne/40 " +
                  (isSaved ? "border-amber text-amber" : "text-champagne hover:border-amber")
                }
              >
                <Heart
                  className={
                    "mr-2 h-4 w-4 " + (isSaved ? "fill-amber text-amber" : "text-champagne/80")
                  }
                  strokeWidth={1.5}
                />
                {isSaved ? "In Wardrobe" : "Save to Wardrobe"}
              </Button>
            </div>
            <p className="micro-xs text-champagne/80">
              {soldOut
                ? "Ask us about a re-weave"
                : product.stock_count <= 3
                  ? `Only ${product.stock_count} in stock at atelier`
                  : "In stock · Handloom dispatches in 2–4 days"}
            </p>

            <div className="mt-2">
              <PincodeEstimator
                codAvailable={product.cod_available}
                priceInr={product.price_inr}
                codLimit={COD_MAX_TOTAL}
              />
            </div>

            <table className="mt-4 w-full text-sm">
              <caption className="micro-xs mb-3 text-left text-champagne/80">
                Material &amp; specifications
              </caption>
              <tbody>
                {specs.map(([k, v]) => (
                  <tr key={k} className="border-t border-hairline">
                    <th
                      scope="row"
                      className="w-[45%] py-3 pr-4 text-left font-normal text-champagne/80"
                    >
                      {k}
                    </th>
                    <td className="py-3 text-champagne">{v || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            <Accordion
              type="single"
              collapsible
              defaultValue="wash"
              className="border-t border-hairline"
            >
              <p className="micro-xs pt-5 text-champagne/80">Fabric care</p>
              {(
                [
                  ["wash", "Wash", care.wash],
                  ["iron", "Ironing & steam", care.iron],
                  ["storage", "Storage", care.storage],
                ] as const
              ).map(([key, label, text]) => (
                <AccordionItem key={key} value={key} className="border-hairline">
                  <AccordionTrigger className="font-display text-lg text-champagne hover:no-underline">
                    {label}
                  </AccordionTrigger>
                  <AccordionContent className="text-sm leading-relaxed text-champagne/85">
                    {text || "Dry clean recommended."}
                  </AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </div>
        </div>

        <Reviews product={product} />
      </div>
    </PageShell>
  );
}
