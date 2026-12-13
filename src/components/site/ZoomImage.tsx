import { useState, type MouseEvent } from "react";
import { preferredModernImageUrl } from "@/lib/images";
import { SareeImage } from "./SareeImage";

/** Hover (or tap) to inspect weave and zari details at 2.5x. */
export function ZoomImage({ src, alt }: { src: string; alt: string }) {
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  const zoomSrc = preferredModernImageUrl(src);
  const onMove = (e: MouseEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    setPos({
      x: ((e.clientX - r.left) / r.width) * 100,
      y: ((e.clientY - r.top) / r.height) * 100,
    });
  };
  return (
    <div
      className="relative aspect-[4/5] cursor-zoom-in overflow-hidden border border-hairline"
      onMouseMove={onMove}
      onMouseLeave={() => setPos(null)}
      onClick={(e) => (pos ? setPos(null) : onMove(e))}
    >
      <SareeImage
        src={src}
        alt={alt}
        sizes="(max-width: 1023px) 92vw, 48vw"
        loading="eager"
        fetchPriority="high"
        className="h-full w-full object-cover"
        width={1024}
        height={1280}
      />
      {pos && (
        <div
          className="pointer-events-none absolute inset-0 bg-no-repeat"
          style={{
            backgroundImage: `url(${zoomSrc})`,
            backgroundSize: "250%",
            backgroundPosition: `${pos.x}% ${pos.y}%`,
          }}
          aria-hidden
        />
      )}
      <span className="micro-xs pointer-events-none absolute bottom-3 left-3 rounded-full bg-espresso-deep/70 px-3 py-1.5 text-champagne/85">
        {pos ? "Move to explore" : "Hover to zoom"}
      </span>
    </div>
  );
}
