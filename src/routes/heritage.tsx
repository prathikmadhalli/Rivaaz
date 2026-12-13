import { createFileRoute, Link } from "@tanstack/react-router";
import { PageShell } from "@/components/site/PageShell";
import { Button } from "@/components/ui/button";
import heritageAvif from "@/assets/heritage-loom.avif";
import heritageWebp from "@/assets/heritage-loom.webp";
import heritageImg from "@/assets/heritage-loom.jpg";

export const Route = createFileRoute("/heritage")({
  head: () => ({
    meta: [
      { title: "Heritage & Craft — The Hands Behind Every Saree | Rivaaz (रिवाज़)" },
      {
        name: "description",
        content:
          "How our sarees are woven: the clusters, techniques and care that go into every Rivaaz drape.",
      },
      { property: "og:title", content: "Heritage & Craft — Rivaaz (रिवाज़)" },
      {
        property: "og:description",
        content: "The clusters, techniques and hands behind every saree.",
      },
      { property: "og:type", content: "article" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: HeritagePage,
});

const CLUSTERS = [
  {
    place: "Kanchipuram",
    craft: "Korvai Kanjeevaram",
    note: "Body and border woven separately and interlocked by hand — the border never comes apart.",
  },
  {
    place: "Varanasi",
    craft: "Kadhua Banarasi",
    note: "Each motif woven individually with its own shuttle. No floats are cut away at the back.",
  },
  {
    place: "Yeola",
    craft: "Tapestry Paithani",
    note: "Interlocking weft tapestry makes the peacock pallu fully reversible.",
  },
  {
    place: "Chanderi",
    craft: "Butti weave",
    note: "Fine cotton-silk with tiny hand-placed zari buttis — sheer, light, luminous.",
  },
];

function HeritagePage() {
  return (
    <PageShell>
      <section className="relative">
        <picture className="contents">
          <source type="image/avif" srcSet={heritageAvif} />
          <source type="image/webp" srcSet={heritageWebp} />
          <img
            src={heritageImg}
            alt="Master weaver at a wooden handloom"
            width={1536}
            height={1024}
            loading="eager"
            decoding="async"
            fetchPriority="high"
            className="h-[60vh] w-full object-cover"
          />
        </picture>
        <div className="absolute inset-0 bg-fade-left" />
        <div className="absolute inset-0 mx-auto flex max-w-[1440px] items-end px-5 pb-14 md:px-10">
          <div>
            <p className="micro-xs text-champagne/85">Heritage</p>
            <h1 className="display-title mt-3 text-6xl text-champagne md:text-8xl">
              The hand, the loom, the drape
            </h1>
          </div>
        </div>
      </section>
      <section className="mx-auto max-w-[1440px] px-5 py-20 md:px-10">
        <div className="grid gap-px border border-hairline bg-hairline md:grid-cols-2">
          {CLUSTERS.map((c) => (
            <article key={c.place} className="bg-mocha p-8 md:p-12">
              <p className="micro-xs text-amber">{c.place}</p>
              <h2 className="mt-3 font-display text-4xl text-champagne">{c.craft}</h2>
              <p className="mt-4 max-w-md text-sm leading-relaxed text-champagne/80">{c.note}</p>
            </article>
          ))}
        </div>
        <div className="mt-16 grid gap-10 md:grid-cols-3">
          {[
            ["Silk Mark", "Every Royal Couture silk carries a Silk Mark tag certifying pure silk."],
            [
              "Fair to weavers",
              "We buy directly from weaving families and pay on delivery of the loom, not on sale.",
            ],
            [
              "Care for life",
              "Each saree ships in muslin with care notes, and we re-fold heirlooms on request.",
            ],
          ].map(([t, d]) => (
            <div key={t} className="border-t border-hairline pt-6">
              <h3 className="font-display text-2xl text-champagne">{t}</h3>
              <p className="mt-3 text-sm leading-relaxed text-champagne/80">{d}</p>
            </div>
          ))}
        </div>
        <div className="mt-16 flex justify-center">
          <Button variant="pill" size="pill" asChild>
            <Link to="/royal-couture">See the couture collection →</Link>
          </Button>
        </div>
      </section>
    </PageShell>
  );
}
