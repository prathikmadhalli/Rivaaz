import { ArrowRight } from "lucide-react";
import heroImg from "@/assets/hero-origami-idol.jpg";
import rivaazLogo from "@/assets/rivaaz-opt1-cutout.png";
import { Header } from "./Header";

export function Hero({ showHeader = true }: { showHeader?: boolean }) {
  return (
    <section className="relative h-[100svh] min-h-[640px] w-full overflow-hidden bg-espresso-deep">
      <img
        src={heroImg}
        alt="Sculptural idol in a pleated origami gold silk saree, lit by amber light"
        width={1666}
        height={944}
        fetchPriority="high"
        className="hero-idol-img absolute inset-x-0 top-[96px] h-[calc(100%-96px)] w-full object-cover object-[66%_top] lg:inset-0 lg:h-full lg:object-center"
      />
      <div className="absolute inset-0 bg-fade-left" />
      <div className="light-rays pointer-events-none absolute inset-0" />
      <div className="hero-top-rays pointer-events-none absolute inset-0 lg:bg-rays lg:mix-blend-screen" />
      <div className="bg-fade-bottom pointer-events-none absolute inset-0" />

      {showHeader && <Header overlay />}

      <div className="relative mx-auto flex h-full max-w-[1440px] items-start px-5 pt-28 lg:items-center lg:px-10 lg:pt-0">
        <div className="flex flex-col lg:pt-10">
          <p className="micro-xs flex flex-col text-champagne">
            <span>A</span>
            <span>Timeless</span>
            <span>Drape</span>
          </p>

          <div className="mt-6 flex flex-col items-start">
            <h1 className="sr-only">रिवाज़ · Rivaaz</h1>
            <img
              src={rivaazLogo}
              alt="रिवाज़"
              width={480}
              height={320}
              fetchPriority="high"
              className="h-44 sm:h-60 lg:h-72 w-auto object-contain drop-shadow-[0_8px_40px_rgba(244,217,160,0.35)]"
            />
          </div>

          <p className="micro mt-6 flex flex-col text-champagne/85">
            <span>Crafted</span>
            <span>For every</span>
            <span>Occasion</span>
          </p>

          <a
            href="#collections"
            className="micro mt-10 inline-flex min-h-11 w-fit items-center gap-10 rounded-full border border-champagne/50 py-3 pl-6 pr-5 text-champagne transition-all duration-500 hover:border-champagne/80 hover:bg-amber/25"
          >
            Explore
            <ArrowRight className="h-4 w-4 stroke-[1.25]" />
          </a>
        </div>
      </div>

      {/* Far-right editorial callouts */}
      <aside className="absolute right-10 top-1/2 hidden -translate-y-1/2 flex-col items-end gap-6 text-right lg:flex">
        <p className="micro-xs max-w-[9rem] text-champagne">Handloom silks &amp; daily drapes</p>
        <div className="h-[90px] w-[90px] overflow-hidden border border-champagne/45 shadow-soft">
          <img
            src="/images/sarees/zari-macro-gold.jpg"
            alt="Macro detail of folded gold zari silk"
            className="h-full w-full object-cover"
            width={90}
            height={90}
          />
        </div>
        <p className="micro-xs max-w-[9rem] text-champagne">Heirloom luxury collection</p>
      </aside>
    </section>
  );
}
