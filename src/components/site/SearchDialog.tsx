import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { productsQuery } from "@/lib/products";
import { formatINR } from "@/lib/pricing";
import { SareeImage } from "./SareeImage";

export function SearchDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
}) {
  const { data = [] } = useQuery({ ...productsQuery(), enabled: open });
  const [q, setQ] = useState("");
  const results = useMemo(() => {
    const term = q.trim().toLowerCase();
    if (!term) return data.slice(0, 6);
    return data.filter((p) =>
      [p.title, p.fabric_type, p.weave_technique, p.weave_origin].some((f) =>
        f.toLowerCase().includes(term),
      ),
    );
  }, [q, data]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="surface-espresso max-w-xl border-hairline p-0 text-champagne">
        <DialogTitle className="sr-only">Search sarees</DialogTitle>
        <input
          autoFocus
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search Kanjeevaram, linen, Varanasi…"
          className="w-full border-b border-hairline bg-transparent px-6 py-5 font-display text-2xl text-champagne placeholder:text-champagne/70 focus:outline-none"
        />
        <ul className="max-h-[60vh] overflow-y-auto p-2">
          {results.map((p) => (
            <li key={p.id}>
              <Link
                to="/saree/$slug"
                params={{ slug: p.slug }}
                onClick={() => onOpenChange(false)}
                className="flex items-center gap-4 rounded-sm p-3 transition-colors hover:bg-champagne/5"
              >
                <SareeImage
                  src={p.images[0]}
                  alt=""
                  sizes="48px"
                  width={1024}
                  height={1280}
                  className="h-16 w-12 object-cover"
                  loading="lazy"
                />
                <div className="flex-1">
                  <p className="font-display text-lg">{p.title}</p>
                  <p className="micro-xs text-champagne/80">{p.fabric_type}</p>
                </div>
                <span className="text-sm text-champagne/85">{formatINR(p.price_inr)}</span>
              </Link>
            </li>
          ))}
          {results.length === 0 && (
            <li className="p-6 text-center text-sm text-champagne/80">No sarees match “{q}”.</li>
          )}
        </ul>
      </DialogContent>
    </Dialog>
  );
}
