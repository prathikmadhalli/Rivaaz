import { inspectImageMagicBytes, MAX_IMAGE_UPLOAD_BYTES } from "./image-upload";

export interface ReviewUploadDeps {
  verifyDeliveredPurchase: (userId: string, orderId: string, productId: string) => Promise<boolean>;
  storeObject: (
    path: string,
    bytes: Uint8Array,
    contentType: "image/jpeg" | "image/png" | "image/webp",
  ) => Promise<string>;
  createId?: () => string;
}

const SIGNED_TTL_SECONDS = 60 * 60 * 24;

/** Server-side image upload validator checking size, magic bytes, and verified purchase. */
export async function processVerifiedReviewUpload(params: {
  userId: string;
  orderId: string;
  productId: string;
  dataBase64: string;
  deps: ReviewUploadDeps;
}): Promise<{ ok: true; url: string } | { ok: false; error: string }> {
  const bytes = Buffer.from(params.dataBase64, "base64");
  if (bytes.length === 0 || bytes.length > MAX_IMAGE_UPLOAD_BYTES) {
    return { ok: false, error: "Images must be 5 MB or smaller and non-empty." };
  }

  const magic = inspectImageMagicBytes(bytes);
  if (!magic.ok) {
    return { ok: false, error: magic.error };
  }

  const eligible = await params.deps.verifyDeliveredPurchase(
    params.userId,
    params.orderId,
    params.productId,
  );
  if (!eligible) {
    return {
      ok: false,
      error: "Only customers who have received this saree can attach a review photo.",
    };
  }

  const id = (params.deps.createId ?? (() => crypto.randomUUID()))();
  const safePath = `${params.userId}/${id}.${magic.ext}`;
  const url = await params.deps.storeObject(safePath, bytes, magic.mime);
  return { ok: true, url };
}

export { SIGNED_TTL_SECONDS as REVIEW_UPLOAD_TTL_SECONDS };
