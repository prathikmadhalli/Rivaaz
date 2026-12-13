import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Header } from "@/components/site/Header";
import { Hero } from "@/components/site/Hero";
import { Footer } from "@/components/site/Footer";
import { Collection } from "@/components/site/Collection";
import { SectionHeading } from "@/components/site/PageShell";
import { Button } from "@/components/ui/button";
import { productsQuery } from "@/lib/products";
import heritageAvif from "@/assets/heritage-loom.avif";
import heritageWebp from "@/assets/heritage-loom.webp";
import heritageImg from "@/assets/heritage-loom.jpg";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Rivaaz (रिवाज़) — A Timeless Drape, Crafted for Every Occasion" },
      {
        name: "description",
        content:
          "Shop handloom everyday sarees and royal Kanjeevaram, Banarasi, Paithani and bridal couture at Rivaaz. Free shipping across India above ₹5,000.",
      },
      { property: "og:title", content: "Rivaaz (रिवाज़) — A Timeless Drape" },
      {
        property: "og:description",
        content: "Everyday handloom sarees and heirloom couture, woven with love at Rivaaz.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(productsQuery()),
  component: Index,
});

function Index() {
  const { data: products } = useSuspenseQuery(productsQuery());
  const everyday = products.filter((p) => p.category === "normal");
  const royal = products.filter((p) => p.category === "premium");

  return (
    <div className="relative bg-background">
      <Header overlay />
      <main id="main-content" tabIndex={-1} className="focus:outline-none">
        <Hero showHeader={false} />

        <section id="collections" data-nav-surface="everyday" className="surface-everyday py-24">
          <div className="mx-auto max-w-[1440px] px-5 md:px-10">
            <SectionHeading
              eyebrow="Section I · Everyday sarees"
              title="Everyday Grace"
              description="Breathable mulmul, Chanderi, linen, georgette, chiffon and much more — easy drapes for work, travel and festive afternoons. Every piece comes with its blouse fabric."
            />
            <Collection products={everyday} variant="everyday" />
            <div className="mt-12 flex justify-center">
              <Button variant="pill" size="pill" asChild>
                <Link to="/everyday">View all everyday sarees →</Link>
              </Button>
            </div>
          </div>
        </section>

        <section data-nav-surface="royal" className="surface-royal py-24">
          <div className="mx-auto max-w-[1440px] px-5 md:px-10">
            <SectionHeading
              royal
              eyebrow="Section II · Premium couture"
              title="Royal Couture"
              description="Pure Kanjeevaram, handwoven Banarasi, Paithani, bridal zardozi and much more. Silk Mark certified, with the weaving cluster and loom hours for every piece."
            />
            <Collection products={royal} variant="royal" />
            <div className="mt-12 flex justify-center">
              <Button variant="pill" size="pill" asChild>
                <Link to="/royal-couture">Enter the couture room →</Link>
              </Button>
            </div>
          </div>
        </section>

        <section className="relative overflow-hidden">
          <picture className="contents">
            <source type="image/avif" srcSet={heritageAvif} />
            <source type="image/webp" srcSet={heritageWebp} />
            <img
              src={heritageImg}
              alt="A master weaver threading gold zari on a wooden handloom"
              loading="lazy"
              decoding="async"
              width={1536}
              height={1024}
              className="h-[70vh] w-full object-cover"
            />
          </picture>
          <div className="absolute inset-0 bg-fade-left" />
          <div className="absolute inset-0 mx-auto flex max-w-[1440px] items-center px-5 md:px-10">
            <div className="max-w-md">
              <p className="micro-xs text-champagne/85">Heritage</p>
              <h2 className="display-title mt-3 text-5xl text-champagne md:text-6xl">
                Woven by hand, worn for generations
              </h2>
              <p className="mt-5 text-sm leading-relaxed text-champagne/85">
                We work directly with weaving families in Kanchipuram, Varanasi, Yeola and Chanderi
                — so every rupee honours the hands behind the loom.
              </p>
              <Button variant="pill" size="pill" className="mt-8" asChild>
                <Link to="/heritage">Our craft →</Link>
              </Button>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
