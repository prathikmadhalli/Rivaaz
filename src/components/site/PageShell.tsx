import type { ReactNode } from "react";
import { Header } from "./Header";
import { Footer } from "./Footer";

export function PageShell({ children, royal = false }: { children: ReactNode; royal?: boolean }) {
  return (
    <div className={"flex min-h-screen flex-col " + (royal ? "surface-royal" : "bg-background")}>
      <Header royal={royal} />
      <main id="main-content" tabIndex={-1} className="flex-1 focus:outline-none">
        {children}
      </main>
      <Footer />
    </div>
  );
}

export function SectionHeading({
  eyebrow,
  title,
  description,
  royal = false,
}: {
  eyebrow: string;
  title: string;
  description?: string;
  royal?: boolean;
}) {
  return (
    <div className="mb-10 flex flex-col gap-6 md:flex-row md:items-end md:justify-between md:gap-12 lg:gap-16">
      <div>
        <p className={"micro-xs " + (royal ? "text-amber" : "text-champagne/80")}>{eyebrow}</p>
        <h2 className="display-title mt-3 text-5xl text-champagne md:text-7xl">{title}</h2>
      </div>
      {description && (
        <p className="max-w-md text-sm leading-relaxed text-champagne/80">{description}</p>
      )}
    </div>
  );
}
