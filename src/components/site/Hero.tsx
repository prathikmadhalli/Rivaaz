import { ArrowRight } from "lucide-react";
import heroAvif from "@/assets/hero-origami-idol.avif";
import heroWebp from "@/assets/hero-origami-idol.webp";
import heroImg from "@/assets/hero-origami-idol.jpg";
import { Header } from "./Header";
import { RivaazLogo, SareeImage } from "./SareeImage";

export function Hero({ showHeader = true }: { showHeader?: boolean }) {
  return (
    <section className="relative h-[100svh] min-h-[680px] w-full overflow-hidden bg-espresso-deep">
      <picture className="contents">
        <source type="image/avif" srcSet={heroAvif} />
        <source type="image/webp" srcSet={heroWebp} />
        <img
          src={heroImg}
          alt="Sculptural idol in a pleated origami gold silk saree, lit by amber light"
          width={1666}
          height={944}
          loading="eager"
          decoding="async"
          fetchPriority="high"
          className="hero-idol-img absolute inset-x-0 top-[96px] h-[calc(100%-96px)] w-full object-cover object-[66%_top] lg:top-[32px] lg:h-[calc(100%-32px)] lg:object-center"
        />
      </picture>
      <div className="bg-fade-left pointer-events-none absolute inset-0" />
      <div className="light-rays pointer-events-none absolute inset-0" />
      <div className="hero-top-rays pointer-events-none absolute inset-0 lg:bg-rays lg:mix-blend-screen" />
      <div className="bg-fade-bottom pointer-events-none absolute inset-0" />

      {showHeader && <Header overlay />}

      <div className="relative mx-auto flex h-full max-w-[1440px] items-start px-6 pt-36 pb-10 sm:px-8 lg:items-center lg:px-10 lg:pt-24 lg:pb-12 xl:pt-20">
        <div className="flex flex-col lg:pt-4">
          <p className="micro-xs flex flex-col text-champagne">
            <span>A</span>
            <span>Timeless</span>
            <span>Drape</span>
          </p>

          <div className="mt-5 flex flex-col items-start xl:mt-6">
            <h1 className="sr-only">रिवाज़ · Rivaaz</h1>
            <RivaazLogo className="h-40 sm:h-48 lg:h-56 xl:h-64 2xl:h-72 w-auto object-contain drop-shadow-[0_8px_40px_rgba(244,217,160,0.35)]" />
          </div>

          <p className="micro mt-5 flex flex-col text-champagne/85 xl:mt-6">
            <span>Crafted</span>
            <span>For every</span>
            <span>Occasion</span>
          </p>

          <a
            href="#collections"
            className="micro mt-7 inline-flex min-h-11 w-fit items-center gap-8 rounded-full border border-champagne/50 py-3 pl-6 pr-5 text-champagne transition-all duration-500 hover:border-champagne/80 hover:bg-amber/25 xl:mt-10 xl:gap-10"
          >
            Explore
            <ArrowRight className="h-4 w-4 stroke-[1.25]" />
          </a>
        </div>
      </div>

      {/* Far-right editorial callouts */}
      <aside className="absolute right-6 top-1/2 hidden -translate-y-1/2 flex-col items-end gap-5 text-right lg:flex xl:right-10 xl:gap-6">
        <p className="micro-xs max-w-[9rem] text-champagne">Handloom silks &amp; daily drapes</p>
        <div className="h-[82px] w-[82px] overflow-hidden border border-champagne/45 shadow-soft xl:h-[90px] xl:w-[90px]">
          <SareeImage
            src="/images/sarees/zari-macro-gold.jpg"
            alt="Macro detail of folded gold zari silk"
            className="h-full w-full object-cover"
            sizes="90px"
            loading="lazy"
            fetchPriority="low"
            width={90}
            height={90}
          />
        </div>
        <p className="micro-xs max-w-[9rem] text-champagne">Heirloom luxury collection</p>
      </aside>
    </section>
  );
}
