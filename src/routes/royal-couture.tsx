import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { PageShell, SectionHeading } from "@/components/site/PageShell";
import { Collection } from "@/components/site/Collection";
import { productsQuery } from "@/lib/products";

export const Route = createFileRoute("/royal-couture")({
  head: () => ({
    meta: [
      { title: "Royal Couture — Kanjeevaram, Banarasi & Bridal Sarees | Rivaaz (रिवाज़)" },
      {
        name: "description",
        content:
          "Silk Mark certified Kanjeevaram, handwoven Banarasi, Paithani and bridal zardozi heirloom sarees from Rivaaz.",
      },
      { property: "og:title", content: "Royal Couture — Rivaaz (रिवाज़)" },
      { property: "og:description", content: "Heirloom silk sarees, woven by master weavers." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(productsQuery("premium")),
  component: RoyalPage,
});

function RoyalPage() {
  const { data } = useSuspenseQuery(productsQuery("premium"));
  return (
    <PageShell royal>
      <div className="mx-auto max-w-[1440px] px-5 py-20 md:px-10">
        <SectionHeading
          royal
          eyebrow="Premium luxury sarees"
          title="Royal Couture"
          description="Kanjeevaram, Banarasi, Paithani, Mysore silk, bridal zardozi and much more — each piece carries its weaving cluster, GI region and loom hours."
        />
        <Collection products={data} variant="royal" />
      </div>
    </PageShell>
  );
}
