import { describe, expect, it } from "vitest";
import {
  bucketPath,
  getLocalModernImageSources,
  isStoragePath,
  preferredModernImageUrl,
  resolveImage,
} from "@/lib/images";

describe("saree photos added from the backend", () => {
  it("treats a bare uploaded file name as a backend photo", () => {
    expect(isStoragePath("kanjeevaram-front.jpg")).toBe(true);
    expect(bucketPath("saree-images/kanjeevaram-front.jpg")).toBe("kanjeevaram-front.jpg");
  });

  it("leaves full links and bundled photos untouched", () => {
    const links = new Map<string, string>();
    expect(resolveImage(links, "/images/sarees/chanderi-dawn.jpg")).toBe(
      "/images/sarees/chanderi-dawn.jpg",
    );
    expect(resolveImage(links, "https://example.com/a.jpg")).toBe("https://example.com/a.jpg");
  });

  it("swaps a file name for its signed link, or hides it when the file is missing", () => {
    const links = new Map([["front.jpg", "https://signed/front"]]);
    expect(resolveImage(links, " front.jpg ")).toBe("https://signed/front");
    expect(resolveImage(links, "missing.jpg")).toBe("");
  });

  it("provides responsive AVIF and WebP source sets only for bundled catalog images", () => {
    const mysore = getLocalModernImageSources("/images/sarees/mysore-silk-royal.jpg");
    expect(mysore).toEqual({
      fullWidth: 864,
      avifSrcSet: "/images/sarees/mysore-silk-royal-640w.avif 640w, /images/sarees/mysore-silk-royal.avif 864w",
      webpSrcSet: "/images/sarees/mysore-silk-royal-640w.webp 640w, /images/sarees/mysore-silk-royal.webp 864w",
      webpFull: "/images/sarees/mysore-silk-royal.webp",
      avifFull: "/images/sarees/mysore-silk-royal.avif",
    });

    expect(preferredModernImageUrl("/images/sarees/banarasi-kadhua-amber.jpg")).toBe(
      "/images/sarees/banarasi-kadhua-amber.webp",
    );
    expect(
      getLocalModernImageSources("https://example.supabase.co/storage/v1/object/sign/saree.jpg"),
    ).toBeNull();
    expect(preferredModernImageUrl("https://example.com/custom.jpg")).toBe(
      "https://example.com/custom.jpg",
    );
  });
});
