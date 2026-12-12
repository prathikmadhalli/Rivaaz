import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Product, Review } from "./types";
import { resolveImage, signImagePaths } from "./images";
import { inspectImageMagicBytes, MAX_IMAGE_UPLOAD_BYTES, readFileBytes } from "./image-upload";

async function withPhotos(list: Product[]): Promise<Product[]> {
  const links = await signImagePaths(list.flatMap((p) => [...p.images, p.zari_detail_image]));
  return list.map((p) => ({
    ...p,
    images: p.images.map((i) => resolveImage(links, i)).filter(Boolean),
    zari_detail_image: resolveImage(links, p.zari_detail_image) || null,
  }));
}

export const productsQuery = (category?: "normal" | "premium") =>
  queryOptions({
    queryKey: ["products", category ?? "all"],
    queryFn: async (): Promise<Product[]> => {
      let q = supabase.from("products").select("*").eq("is_active", true);
      if (category) q = q.eq("category", category);
      const { data, error } = await q
        .order("is_featured", { ascending: false })
        .order("created_at");
      if (error) throw error;
      return withPhotos(data ?? []);
    },
    staleTime: 60_000,
  });

export const productBySlugQuery = (slug: string) =>
  queryOptions({
    queryKey: ["product", slug],
    queryFn: async (): Promise<Product | null> => {
      const { data, error } = await supabase
        .from("products")
        .select("*")
        .eq("slug", slug)
        .eq("is_active", true)
        .maybeSingle();
      if (error) throw error;
      if (!data) return null;
      const [withLinks] = await withPhotos([data]);
      return withLinks ?? null;
    },
    staleTime: 30_000,
  });

export const reviewsQuery = (productId: string) =>
  queryOptions({
    queryKey: ["reviews", productId],
    queryFn: async (): Promise<Review[]> => {
      const { data, error } = await supabase
        .from("reviews")
        .select("*")
        .eq("product_id", productId)
        .eq("is_approved", true)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });

export const SIGNED_URL_TTL_SECONDS = 60 * 60 * 24; // 24 hours standard expiry

/** Uploads to a private bucket and returns a long-lived signed URL. */
export async function uploadImage(
  bucket: "saree-images" | "review-images",
  folder: string,
  file: File,
): Promise<string> {
  const allowed = ["image/jpeg", "image/png", "image/webp"];
  if (!allowed.includes(file.type)) throw new Error("Please choose a JPG, PNG or WEBP image.");
  if (file.size <= 0 || file.size > MAX_IMAGE_UPLOAD_BYTES) {
    throw new Error("Images must be 5 MB or smaller.");
  }
  const headerBytes = await readFileBytes(file.slice(0, 16));
  const magic = inspectImageMagicBytes(headerBytes);
  if (!magic.ok) throw new Error(magic.error);

  const path = `${folder}/${crypto.randomUUID()}.${magic.ext}`;
  const { error } = await supabase.storage.from(bucket).upload(path, file, {
    contentType: magic.mime,
    upsert: false,
  });
  if (error) throw error;
  const { data, error: signErr } = await supabase.storage
    .from(bucket)
    .createSignedUrl(path, SIGNED_URL_TTL_SECONDS);
  if (signErr || !data) throw signErr ?? new Error("Could not create image link");
  return data.signedUrl;
}
