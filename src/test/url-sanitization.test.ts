import { describe, expect, it } from "vitest";
import { isSafeHttpsImageUrl, reviewInputSchema } from "@/lib/safe-validation";

const BASE_REVIEW = {
  product_id: "11111111-1111-1111-1111-111111111101",
  order_id: "44444444-4444-4444-4444-444444444401",
  rating: 5,
  title: "Exquisite weave",
  comment: "Beautiful Mulmul saree with rich finishing and careful packaging.",
};

describe("Review image URL sanitization (F-05)", () => {
  it("rejects javascript:, data:, vbscript:, and external http:// URLs", () => {
    expect(isSafeHttpsImageUrl("javascript:alert(1)")).toBe(false);
    expect(isSafeHttpsImageUrl("JAVASCRIPT:alert(document.cookie)")).toBe(false);
    expect(isSafeHttpsImageUrl("data:image/svg+xml,<svg onload=alert(1)>")).toBe(false);
    expect(isSafeHttpsImageUrl("vbscript:msgbox(1)")).toBe(false);
    expect(isSafeHttpsImageUrl("http://evil.example/payload.jpg")).toBe(false);
    expect(isSafeHttpsImageUrl("//evil.example/protocol-relative.jpg")).toBe(false);
    expect(isSafeHttpsImageUrl("https://user:pass@evil.example/img.jpg")).toBe(false);

    expect(() =>
      reviewInputSchema.parse({ ...BASE_REVIEW, review_image: "javascript:alert(1)" }),
    ).toThrow();
  });

  it("accepts valid HTTPS storage URLs, relative asset paths, and localhost audit URLs", () => {
    expect(
      isSafeHttpsImageUrl("https://project.supabase.co/storage/v1/object/sign/review-images/a.jpg"),
    ).toBe(true);
    expect(isSafeHttpsImageUrl("/images/sarees/mulmul-morning.jpg")).toBe(true);
    expect(isSafeHttpsImageUrl("http://127.0.0.1:54321/storage/v1/object/sign/r/a.jpg")).toBe(true);

    const parsed = reviewInputSchema.parse({
      ...BASE_REVIEW,
      review_image: "https://project.supabase.co/storage/v1/object/sign/review-images/a.jpg",
    });
    expect(parsed.review_image).toBe(
      "https://project.supabase.co/storage/v1/object/sign/review-images/a.jpg",
    );
  });
});
