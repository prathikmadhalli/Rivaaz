export const MAX_IMAGE_UPLOAD_BYTES = 5 * 1024 * 1024;

export interface VerifiedImageType {
  ok: true;
  mime: "image/jpeg" | "image/png" | "image/webp";
  ext: "jpg" | "png" | "webp";
}

export type ImageMagicResult = VerifiedImageType | { ok: false; error: string };

const INVALID_IMAGE_MSG = "Please choose a valid JPG, PNG, or WEBP image (5 MB or smaller).";

/** Verifies binary magic headers so spoofed extensions or MIME types (e.g. SVG/HTML) fail. */
export function inspectImageMagicBytes(bytes: Uint8Array): ImageMagicResult {
  if (bytes.length === 0) {
    return { ok: false, error: INVALID_IMAGE_MSG };
  }

  // JPEG: FF D8 FF
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return { ok: true, mime: "image/jpeg", ext: "jpg" };
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return { ok: true, mime: "image/png", ext: "png" };
  }

  // WEBP: "RIFF" .... "WEBP"
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return { ok: true, mime: "image/webp", ext: "webp" };
  }

  return { ok: false, error: INVALID_IMAGE_MSG };
}

/** Reads bytes from a browser File reliably (supports both modern File.arrayBuffer and older jsdom). */
export async function readFileBytes(blob: Blob): Promise<Uint8Array> {
  if (typeof blob.arrayBuffer === "function") {
    return new Uint8Array(await blob.arrayBuffer());
  }
  const buf = await new Promise<ArrayBuffer>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as ArrayBuffer);
    reader.onerror = () => reject(reader.error ?? new Error("Could not read file"));
    reader.readAsArrayBuffer(blob);
  });
  return new Uint8Array(buf);
}

/** Encodes raw bytes to base64 without exceeding call-stack argument limits. */
export function bytesToBase64(bytes: Uint8Array): string {
  const chunk = 0x8000;
  let binary = "";
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}
