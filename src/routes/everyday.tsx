import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { PageShell, SectionHeading } from "@/components/site/PageShell";
import { Collection } from "@/components/site/Collection";
import { productsQuery } from "@/lib/products";

export const Route = createFileRoute("/everyday")({
  head: () => ({
    meta: [
      { title: "Everyday Grace — Handloom Cotton, Linen & Chiffon Sarees | Rivaaz (रिवाज़)" },
      {
        name: "description",
        content:
          "Breathable mulmul, Chanderi, linen, georgette and chiffon sarees for daily wear from Rivaaz, each with a blouse piece.",
      },
      { property: "og:title", content: "Everyday Grace — Rivaaz (रिवाज़)" },
      { property: "og:description", content: "Breathable handloom sarees for every day." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(productsQuery("normal")),
  component: EverydayPage,
});

function EverydayPage() {
  const { data } = useSuspenseQuery(productsQuery("normal"));
  return (
    <PageShell>
      <div className="mx-auto max-w-[1440px] px-5 py-20 md:px-10">
        <SectionHeading
          eyebrow="Everyday sarees"
          title="Everyday Grace"
          description="Light, breathable drapes — mulmul, Chanderi, linen, Mysore silk and much more for long days and easy evenings. Filter by saree type, fabric or budget."
        />
        <Collection products={data} variant="everyday" />
      </div>
    </PageShell>
  );
}
