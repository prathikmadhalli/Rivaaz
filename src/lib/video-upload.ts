export const MAX_EXCHANGE_VIDEO_BYTES = 45 * 1024 * 1024; // 45 MB (within Supabase Free 50 MB limit)

export type AllowedVideoMime = "video/mp4" | "video/quicktime" | "video/webm";
export type AllowedVideoExt = "mp4" | "mov" | "webm";

export type VideoMagicResult =
  { ok: true; mime: AllowedVideoMime; ext: AllowedVideoExt } | { ok: false; error: string };

const QT_BRANDS = new Set(["qt  ", "moov", "wide", "free", "mdat", "skip"]);

/**
 * Inspects leading container bytes to verify a genuine MP4, QuickTime MOV, or WebM video
 * and rejects disguised images, executables, or text files.
 */
export function inspectVideoMagicBytes(bytes: Uint8Array, declaredMime?: string): VideoMagicResult {
  if (bytes.length < 12) {
    return {
      ok: false,
      error: "Please select a valid uncut unboxing video file.",
    };
  }

  // WebM / Matroska EBML magic: 1A 45 DF A3
  if (bytes[0] === 0x1a && bytes[1] === 0x45 && bytes[2] === 0xdf && bytes[3] === 0xa3) {
    return { ok: true, mime: "video/webm", ext: "webm" };
  }

  const boxType = String.fromCharCode(bytes[4] ?? 0, bytes[5] ?? 0, bytes[6] ?? 0, bytes[7] ?? 0);

  // ISO Base Media / MP4 / MOV: 'ftyp' at bytes 4..7, major brand at bytes 8..11
  if (boxType === "ftyp") {
    const brand = String.fromCharCode(bytes[8] ?? 0, bytes[9] ?? 0, bytes[10] ?? 0, bytes[11] ?? 0);
    if (brand === "qt  " || declaredMime === "video/quicktime") {
      return { ok: true, mime: "video/quicktime", ext: "mov" };
    }
    return { ok: true, mime: "video/mp4", ext: "mp4" };
  }

  // Classic QuickTime atoms when 'moov'/'mdat' appears ahead of 'ftyp'
  if (QT_BRANDS.has(boxType)) {
    return { ok: true, mime: "video/quicktime", ext: "mov" };
  }

  return {
    ok: false,
    error: "Please select a standard phone or browser video file.",
  };
}
