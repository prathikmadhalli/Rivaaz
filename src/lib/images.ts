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
