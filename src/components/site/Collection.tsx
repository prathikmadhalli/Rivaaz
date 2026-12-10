import { useMemo, useState } from "react";
import { ArrowUpDown, RotateCcw, SlidersHorizontal, Sparkles } from "lucide-react";
import { Slider } from "@/components/ui/slider";
import { formatINR } from "@/lib/pricing";
import type { Product } from "@/lib/types";
import { ProductCard } from "./ProductCard";
import { QuickViewDialog } from "./QuickViewDialog";

/** Returns a canonical weave/tradition type (e.g. Mysore Silk, Kanjeevaram, Chanderi). */
export function sareeTypeGroup(p: Product): string {
  const f = `${p.title} ${p.weave_technique} ${p.fabric_type} ${p.weave_origin}`.toLowerCase();
  if (f.includes("mysore")) return "Mysore Silk";
  if (f.includes("tissue") && (f.includes("kanjeevaram") || f.includes("kanchipuram"))) {
    return "Tissue Kanjeevaram";
  }
  const map: [string, string][] = [
    ["kanjeevaram", "Kanjeevaram"],
    ["kanchipuram", "Kanjeevaram"],
    ["banarasi", "Banarasi"],
    ["paithani", "Paithani"],
    ["zardozi", "Bridal Zardozi"],
    ["chanderi", "Chanderi"],
    ["mulmul", "Mulmul"],
    ["linen", "Linen"],
    ["georgette", "Georgette"],
    ["chiffon", "Chiffon"],
  ];
  return map.find(([k]) => f.includes(k))?.[1] ?? (p.weave_technique || "Handloom");
}

/** Returns the base fabric material for secondary material filtering. */
export function fabricMaterialGroup(p: Product): string {
  const f = p.fabric_type.toLowerCase();
  if (f.includes("cotton-silk") || f.includes("cotton silk")) return "Cotton-Silk";
  if (f.includes("crepe")) return "Crepe Silk";
  if (f.includes("mulberry")) return "Mulberry Silk";
  if (f.includes("katan")) return "Katan Silk";
  if (f.includes("tissue")) return "Silk Tissue";
  if (f.includes("linen")) return "Pure Linen";
  if (f.includes("georgette")) return "Pure Georgette";
  if (f.includes("chiffon")) return "Pure Chiffon";
  if (f.includes("cotton")) return "Handloom Cotton";
  if (f.includes("silk")) return "Pure Silk";
  return p.fabric_type;
}

/** Groups a product's fabric into a short filter label. */
export function fabricGroup(p: Product): string {
  const f = `${p.fabric_type} ${p.weave_technique}`.toLowerCase();
  const map: [string, string][] = [
    ["mulmul", "Mulmul"],
    ["chanderi", "Chanderi"],
    ["linen", "Linen"],
    ["georgette", "Georgette"],
    ["chiffon", "Chiffon"],
    ["mysore", "Mysore Silk"],
    ["kanjeevaram", "Kanjeevaram"],
    ["banarasi", "Banarasi"],
    ["paithani", "Paithani"],
    ["zardozi", "Zardozi"],
    ["tissue", "Tissue Silk"],
    ["cotton", "Cotton"],
    ["silk", "Silk"],
  ];
  return map.find(([k]) => f.includes(k))?.[1] ?? "Other";
}

export interface ColorFilterOption {
  label: string;
  colorHex: string;
  keywords: RegExp;
}

export const COLOR_OPTIONS: ColorFilterOption[] = [
  {
    label: "Crimson & Red",
    colorHex: "#9E2A2B",
    keywords: /(red|crimson|vermillion|maroon|scarlet|ruby)/,
  },
  {
    label: "Gold & Yellow",
    colorHex: "#D4AF37",
    keywords: /(gold|mustard|yellow|amber|zari|turmeric)/,
  },
  {
    label: "Emerald & Green",
    colorHex: "#1B4D3E",
    keywords: /(green|emerald|sage|olive|mint|forest)/,
  },
  { label: "Royal Blue & Teal", colorHex: "#1F3A60", keywords: /(blue|indigo|navy|sapphire|teal)/ },
  {
    label: "Rani Pink & Rose",
    colorHex: "#C71585",
    keywords: /(pink|rose|rani|magenta|blush|peach)/,
  },
  {
    label: "Ivory & Pastel",
    colorHex: "#EAE6DF",
    keywords: /(ivory|cream|white|off-white|pastel|champagne)/,
  },
];

export function matchesColor(p: Product, colorLabel: string): boolean {
  if (colorLabel === "All") return true;
  const opt = COLOR_OPTIONS.find((c) => c.label === colorLabel);
  if (!opt) return true;
  const text = `${p.title} ${p.description}`.toLowerCase();
  return opt.keywords.test(text);
}

export type SortOption = "curated" | "price_asc" | "price_desc" | "rating_desc" | "newest";

export function Collection({
  products,
  variant,
}: {
  products: Product[];
  variant: "everyday" | "royal";
}) {
  const [quick, setQuick] = useState<Product | null>(null);
  const [sareeType, setSareeType] = useState<string>("All");
  const [fabric, setFabric] = useState<string>("All");
  const [selectedColor, setSelectedColor] = useState<string>("All");
  const [sortBy, setSortBy] = useState<SortOption>("curated");
  const [onlySale, setOnlySale] = useState(false);
  const [showFilters, setShowFilters] = useState(false);

  const maxPrice = useMemo(() => Math.max(1000, ...products.map((p) => p.price_inr)), [products]);
  const [range, setRange] = useState<[number, number]>([0, maxPrice]);
  const sareeTypes = useMemo(() => ["All", ...new Set(products.map(sareeTypeGroup))], [products]);
  const fabrics = useMemo(() => ["All", ...new Set(products.map(fabricMaterialGroup))], [products]);

  const upper = Math.min(range[1], maxPrice);

  const filtered = useMemo(() => {
    return products.filter((p) => {
      const matchType = sareeType === "All" || sareeTypeGroup(p) === sareeType;
      const matchFabric = fabric === "All" || fabricMaterialGroup(p) === fabric;
      const matchPrice = p.price_inr >= range[0] && p.price_inr <= upper;
      const matchClr = matchesColor(p, selectedColor);
      const matchSale =
        !onlySale ||
        Boolean((p.original_price_inr && p.original_price_inr > p.price_inr) || p.is_on_sale);
      return matchType && matchFabric && matchPrice && matchClr && matchSale;
    });
  }, [products, sareeType, fabric, range, upper, selectedColor, onlySale]);

  const sorted = useMemo(() => {
    const list = [...filtered];
    switch (sortBy) {
      case "price_asc":
        return list.sort((a, b) => a.price_inr - b.price_inr);
      case "price_desc":
        return list.sort((a, b) => b.price_inr - a.price_inr);
      case "rating_desc":
        return list.sort((a, b) => Number(b.avg_rating || 0) - Number(a.avg_rating || 0));
      case "newest":
        return list.sort(
          (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
        );
      default:
        return list; // default order
    }
  }, [filtered, sortBy]);

  const step = variant === "royal" ? 1000 : 100;
  const hasActiveFilters =
    sareeType !== "All" ||
    fabric !== "All" ||
    selectedColor !== "All" ||
    range[0] > 0 ||
    upper < maxPrice ||
    onlySale;

  function handleResetFilters() {
    setSareeType("All");
    setFabric("All");
    setSelectedColor("All");
    setRange([0, maxPrice]);
    setSortBy("curated");
    setOnlySale(false);
  }

  return (
    <div>
      {/* Top Filter and Sort Bar */}
      <div className="mb-8 border-y border-hairline py-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => setShowFilters(!showFilters)}
              aria-expanded={showFilters}
              className={
                "flex min-h-11 items-center gap-2 border px-3.5 py-2 font-sans text-xs uppercase tracking-wider transition-colors " +
                (showFilters || hasActiveFilters
                  ? "border-amber bg-espresso-deep/80 text-amber"
                  : "border-hairline text-champagne/80 hover:border-champagne/40")
              }
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span>{showFilters ? "Hide Filters" : "Filter Sarees"}</span>
              {hasActiveFilters && (
                <span className="ml-1 flex h-4 w-4 items-center justify-center rounded-full bg-amber text-xs font-bold text-espresso-deep">
                  !
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setOnlySale(!onlySale)}
              aria-pressed={onlySale}
              className={
                "flex min-h-11 items-center gap-1.5 border px-3 py-2 font-sans text-xs uppercase tracking-wider transition-colors " +
                (onlySale
                  ? "border-amber bg-espresso-deep/80 text-amber font-semibold"
                  : "border-hairline text-champagne/85 hover:border-amber hover:text-amber")
              }
            >
              <Sparkles className="h-3 w-3 text-amber" />
              <span>Festive Sale</span>
            </button>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="flex min-h-11 items-center gap-1 px-2 text-xs text-champagne/80 hover:text-amber transition-colors"
              >
                <RotateCcw className="h-3 w-3" /> Clear
              </button>
            )}
          </div>

          <div className="flex items-center gap-3">
            <span className="hidden sm:inline text-xs text-champagne/80">
              Showing {sorted.length} {sorted.length === 1 ? "drape" : "drapes"}
            </span>
            <div className="flex items-center gap-2">
              <ArrowUpDown className="h-3.5 w-3.5 text-champagne/80" />
              <label htmlFor="sort-by" className="sr-only">
                Sort Sarees
              </label>
              <select
                id="sort-by"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                className="min-h-11 border border-hairline bg-espresso py-2 pl-3 pr-8 text-xs text-champagne focus:border-amber focus:outline-none"
              >
                <option value="curated">Curated Collection</option>
                <option value="price_asc">Price: Low to High</option>
                <option value="price_desc">Price: High to Low</option>
                <option value="rating_desc">Highest Patron Rating</option>
                <option value="newest">Newest Arrivals</option>
              </select>
            </div>
          </div>
        </div>

        {/* Collapsible Filter Panel */}
        <div
          inert={!showFilters}
          aria-hidden={!showFilters}
          className={
            "overflow-hidden transition-all duration-300 " +
            (showFilters
              ? "max-h-[1200px] pt-6 opacity-100"
              : "max-h-0 opacity-0 pointer-events-none")
          }
        >
          <div className="grid gap-6 border-t border-hairline/60 pt-5 md:grid-cols-2 xl:grid-cols-4">
            {/* Saree Type Filter */}
            <div>
              <p className="micro-xs mb-3 text-champagne/85">Type of Saree</p>
              <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by saree type">
                {sareeTypes.map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setSareeType(t)}
                    aria-pressed={sareeType === t}
                    className={
                      "micro-xs min-h-11 rounded-full border px-3.5 py-2 transition-colors " +
                      (sareeType === t
                        ? variant === "royal"
                          ? "border-amber bg-espresso-deep/85 text-ivory font-medium"
                          : "border-champagne/70 bg-champagne/15 text-champagne font-medium"
                        : "border-hairline text-champagne/85 hover:border-champagne/60")
                    }
                  >
                    {t === "All" ? "All Types" : t}
                  </button>
                ))}
              </div>
            </div>

            {/* Fabric Material Filter */}
            <div>
              <p className="micro-xs mb-3 text-champagne/85">Handloom Fabric</p>
              <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by fabric">
                {fabrics.map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setFabric(f)}
                    aria-pressed={fabric === f}
                    className={
                      "micro-xs min-h-11 rounded-full border px-3.5 py-2 transition-colors " +
                      (fabric === f
                        ? variant === "royal"
                          ? "border-amber bg-espresso-deep/85 text-ivory font-medium"
                          : "border-champagne/70 bg-champagne/15 text-champagne font-medium"
                        : "border-hairline text-champagne/85 hover:border-champagne/60")
                    }
                  >
                    {f}
                  </button>
                ))}
              </div>
            </div>

            {/* Color Shade Filter */}
            <div>
              <p className="micro-xs mb-3 text-champagne/85">Color &amp; Tone</p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedColor("All")}
                  className={
                    "micro-xs min-h-11 rounded-full border px-3.5 py-2 transition-colors " +
                    (selectedColor === "All"
                      ? "border-amber bg-espresso-deep/85 text-ivory font-medium"
                      : "border-hairline text-champagne/85 hover:border-champagne/60")
                  }
                >
                  All Colors
                </button>
                {COLOR_OPTIONS.map((c) => (
                  <button
                    key={c.label}
                    type="button"
                    onClick={() => setSelectedColor(c.label)}
                    className={
                      "micro-xs flex min-h-11 items-center gap-2 rounded-full border px-3 py-2 transition-colors " +
                      (selectedColor === c.label
                        ? "border-amber bg-espresso-deep/85 text-ivory font-medium"
                        : "border-hairline text-champagne/85 hover:border-champagne/60")
                    }
                  >
                    <span
                      className="h-2.5 w-2.5 rounded-full border border-black/30 shrink-0"
                      style={{ backgroundColor: c.colorHex }}
                    />
                    <span>{c.label}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Price Range Slider */}
            <div>
              <div className="micro-xs mb-3 flex justify-between text-champagne/85">
                <span>Price Window</span>
                <span className="font-mono text-champagne">
                  {formatINR(range[0])} – {formatINR(upper)}
                </span>
              </div>
              <Slider
                min={0}
                max={maxPrice}
                step={step}
                value={[range[0], upper]}
                onValueChange={(v) => setRange([v[0], v[1]] as [number, number])}
                aria-label="Price range"
                className="mt-3"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Product Grid */}
      {sorted.length === 0 ? (
        <div className="py-24 text-center">
          <p className="font-display text-2xl text-champagne/60">
            No sarees match your selected criteria.
          </p>
          <button
            type="button"
            onClick={handleResetFilters}
            className="mt-4 text-xs uppercase tracking-widest text-amber hover:underline"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div
          className={
            "grid gap-6 md:gap-7 " +
            (variant === "royal"
              ? "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3"
              : "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4")
          }
        >
          {sorted.map((p, i) => (
            <ProductCard key={p.id} product={p} index={i} onQuickView={setQuick} />
          ))}
        </div>
      )}
      <QuickViewDialog product={quick} onClose={() => setQuick(null)} />
    </div>
  );
}
