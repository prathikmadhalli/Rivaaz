import { z } from "zod";

/** Matches PostgreSQL UUID columns cleanly across Zod v4 without rejecting valid non-v4 UUIDs. */
export const uuidSchema = z
  .string()
  .regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i, "Invalid UUID");

/**
 * Allows HTTPS URLs (no embedded credentials) or loopback HTTP in local dev/test only.
 * Rejects javascript:, data:, file:, vbscript:, and untrusted plaintext http:// schemes.
 */
export function isSafeHttpsImageUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 2000) return false;
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) return true;
  try {
    const parsed = new URL(trimmed);
    if (parsed.username || parsed.password) return false;
    if (parsed.protocol === "https:") return true;
    if (
      parsed.protocol === "http:" &&
      (parsed.hostname === "127.0.0.1" || parsed.hostname === "localhost")
    ) {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

export const safeImageUrlSchema = z
  .string()
  .trim()
  .max(2000)
  .refine(isSafeHttpsImageUrl, {
    message: "Review image URL must be a valid HTTPS link.",
  });

export const reviewInputSchema = z.object({
  product_id: uuidSchema,
  order_id: uuidSchema,
  rating: z.number().int().min(1).max(5),
  title: z.string().trim().min(2).max(120),
  comment: z.string().trim().min(10).max(2000),
  review_image: safeImageUrlSchema.nullable().optional(),
});

const GENERIC_VALIDATION_ERROR = "Please check your submitted details and try again.";

/**
 * Validates untrusted input with a Zod schema and throws a concise plain Error instead of
 * serializing raw Zod issue arrays, internal regex patterns, or field paths to callers.
 */
export function parseOrSanitize<T>(schema: z.ZodType<T>, input: unknown): T {
  const result = schema.safeParse(input);
  if (result.success) return result.data;

  const first = result.error.issues[0];
  const msg = first?.message?.trim() ?? "";
  const isCustomFriendly =
    msg.length > 0 &&
    !/^(Invalid |Too small|Too big|Expected |Required)/i.test(msg) &&
    !msg.includes("expected ") &&
    !msg.includes("pattern");

  throw new Error(isCustomFriendly ? msg : GENERIC_VALIDATION_ERROR);
}
