import type { ImgHTMLAttributes } from "react";
import rivaazLogoPng from "@/assets/rivaaz-opt1-cutout.png";
import rivaazLogoWebp from "@/assets/rivaaz-opt1-cutout.webp";
import { getLocalModernImageSources } from "@/lib/images";

export interface SareeImageProps extends ImgHTMLAttributes<HTMLImageElement> {
  src: string | undefined;
  alt: string;
  sizes?: string | undefined;
}

const DEFAULT_CARD_SIZES = "(max-width: 639px) 92vw, (max-width: 1023px) 46vw, 31vw";

/**
 * Serves AVIF and WebP with responsive width negotiation for bundled local saree photos
 * while preserving exact fallback `<img>` layout and passing through uploaded/external URLs.
 */
export function SareeImage({ src, alt, sizes, decoding = "async", ...imgProps }: SareeImageProps) {
  const modern = getLocalModernImageSources(src);
  if (!modern) {
    return <img src={src} alt={alt} decoding={decoding} {...imgProps} />;
  }

  const effectiveSizes = sizes ?? DEFAULT_CARD_SIZES;
  return (
    <picture className="contents">
      <source type="image/avif" srcSet={modern.avifSrcSet} sizes={effectiveSizes} />
      <source type="image/webp" srcSet={modern.webpSrcSet} sizes={effectiveSizes} />
      <img src={src} alt={alt} decoding={decoding} {...imgProps} />
    </picture>
  );
}

export function RivaazLogo({
  className,
  alt = "रिवाज़",
  decoding = "async",
}: {
  className?: string | undefined;
  alt?: string | undefined;
  decoding?: "async" | "sync" | "auto" | undefined;
}) {
  return (
    <picture className="contents">
      <source type="image/webp" srcSet={rivaazLogoWebp} />
      <img
        src={rivaazLogoPng}
        alt={alt}
        width={515}
        height={355}
        decoding={decoding}
        className={className}
      />
    </picture>
  );
}
