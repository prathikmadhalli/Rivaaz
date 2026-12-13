import { supabase } from "@/integrations/supabase/client";

// Saree photos the owner uploads in the backend's storage screen live in the private
// "saree-images" bucket. A product row may hold either a full link (http… or /images/…)
// or just the uploaded file's name; names are turned into short-lived signed links here.
const BUCKET = "saree-images";
const LINK_LIFETIME_SECONDS = 60 * 60 * 24;

/** True when the value is a file name inside the saree-images bucket rather than a full link. */
export function isStoragePath(value: string | null | undefined): value is string {
  if (!value) return false;
  const v = value.trim();
  if (!v) return false;
  return !/^(https?:|data:|blob:)/i.test(v) && !v.startsWith("/");
}

/** Accepts "photo.jpg", "folder/photo.jpg" or "saree-images/photo.jpg". */
export function bucketPath(value: string): string {
  return value.trim().replace(/^saree-images\//, "");
}

export async function signImagePaths(
  values: (string | null | undefined)[],
): Promise<Map<string, string>> {
  const names = [...new Set(values.filter(isStoragePath).map((v) => v.trim()))];
  const links = new Map<string, string>();
  if (names.length === 0) return links;
  const { data, error } = await supabase.storage
    .from(BUCKET)
    .createSignedUrls(names.map(bucketPath), LINK_LIFETIME_SECONDS);
  if (error || !data) {
    console.error("Could not load saree photos", error?.message);
    return links;
  }
  data.forEach((d, i) => {
    const name = names[i];
    if (name && d.signedUrl) links.set(name, d.signedUrl);
  });
  return links;
}

/** Full links pass through; file names become signed links, or "" when the file isn't found. */
export function resolveImage(links: Map<string, string>, value: string | null | undefined): string {
  const v = value?.trim() ?? "";
  if (!v) return "";
  return isStoragePath(v) ? (links.get(v) ?? "") : v;
}

const LOCAL_SAREE_WIDTHS = new Map<string, number>([
  ["/images/sarees/banarasi-kadhua-amber.jpg", 1024],
  ["/images/sarees/bridal-zardozi-rani.jpg", 1024],
  ["/images/sarees/chanderi-dawn.jpg", 1024],
  ["/images/sarees/chiffon-sand-ripple.jpg", 1024],
  ["/images/sarees/georgette-sienna.jpg", 1024],
  ["/images/sarees/kanjeevaram-temple-gold.jpg", 1024],
  ["/images/sarees/linen-terracotta.jpg", 1024],
  ["/images/sarees/mulmul-morning.jpg", 1024],
  ["/images/sarees/mysore-silk-everyday.jpg", 864],
  ["/images/sarees/mysore-silk-royal.jpg", 864],
  ["/images/sarees/paithani-saffron-peacock.jpg", 1024],
  ["/images/sarees/tissue-kanjeevaram-champagne.jpg", 1024],
  ["/images/sarees/weave-macro-cotton.jpg", 816],
  ["/images/sarees/zari-macro-gold.jpg", 816],
]);

export interface LocalModernImageSources {
  fullWidth: number;
  avifSrcSet: string;
  webpSrcSet: string;
  webpFull: string;
  avifFull: string;
}

/**
 * Returns modern AVIF and WebP responsive source sets when `src` points to a bundled local
 * catalog photo under `/images/sarees/`. Signed Supabase storage URLs and custom uploads return null.
 */
export function getLocalModernImageSources(
  src: string | null | undefined,
): LocalModernImageSources | null {
  const clean = src?.trim() ?? "";
  const fullWidth = LOCAL_SAREE_WIDTHS.get(clean);
  if (!fullWidth) return null;
  const stem = clean.slice(0, -4);
  return {
    fullWidth,
    avifSrcSet: `${stem}-640w.avif 640w, ${stem}.avif ${fullWidth}w`,
    webpSrcSet: `${stem}-640w.webp 640w, ${stem}.webp ${fullWidth}w`,
    webpFull: `${stem}.webp`,
    avifFull: `${stem}.avif`,
  };
}

/** Prefers crisp full-resolution WebP for CSS backgrounds when the catalog photo is bundled locally. */
export function preferredModernImageUrl(src: string | null | undefined): string {
  const clean = src?.trim() ?? "";
  return getLocalModernImageSources(clean)?.webpFull ?? clean;
}
