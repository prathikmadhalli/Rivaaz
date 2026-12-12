import { describe, expect, it, vi } from "vitest";
import { uploadImage } from "@/lib/products";
import { processVerifiedReviewUpload } from "@/lib/upload.server";
import { bytesToBase64 } from "@/lib/image-upload";

const mockUpload = vi.fn(async () => ({ data: { path: "u/1.jpg" }, error: null }));
const mockCreateSignedUrl = vi.fn(async () => ({
  data: { signedUrl: "https://project.supabase.co/storage/v1/object/sign/r/1.jpg" },
  error: null,
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    storage: {
      from: () => ({
        upload: mockUpload,
        createSignedUrl: mockCreateSignedUrl,
      }),
    },
  },
}));

describe("Upload magic-byte & size validation (F-07)", () => {
  it("rejects spoofed SVG/HTML content disguised with image/jpeg MIME type", async () => {
    mockUpload.mockClear();
    const spoofedFile = new File(['<svg onload="alert(1)"></svg>'], "evil.jpg", {
      type: "image/jpeg",
    });

    await expect(uploadImage("review-images", "user-1", spoofedFile)).rejects.toThrow(
      /valid JPG, PNG, or WEBP/i,
    );
    expect(mockUpload).not.toHaveBeenCalled();
  });

  it("rejects disguised SVG bytes on the server upload processor", async () => {
    const storeSpy = vi.fn(async () => "https://signed/url");
    const svgBase64 = Buffer.from('<svg onload="alert(1)"></svg>').toString("base64");

    const res = await processVerifiedReviewUpload({
      userId: "user-1",
      orderId: "order-1",
      productId: "prod-1",
      dataBase64: svgBase64,
      deps: {
        verifyDeliveredPurchase: async () => true,
        storeObject: storeSpy,
      },
    });

    expect(res.ok).toBe(false);
    expect(storeSpy).not.toHaveBeenCalled();
  });

  it("rejects oversized (>5 MB) uploads on the server even if headers look valid", async () => {
    const oversized = new Uint8Array(5 * 1024 * 1024 + 10);
    oversized[0] = 0xff;
    oversized[1] = 0xd8;
    oversized[2] = 0xff;
    const storeSpy = vi.fn(async () => "https://signed/url");

    const res = await processVerifiedReviewUpload({
      userId: "user-1",
      orderId: "order-1",
      productId: "prod-1",
      dataBase64: bytesToBase64(oversized),
      deps: {
        verifyDeliveredPurchase: async () => true,
        storeObject: storeSpy,
      },
    });

    expect(res.ok).toBe(false);
    expect(storeSpy).not.toHaveBeenCalled();
  });

  it("derives extension & MIME from real magic bytes for valid PNG uploads", async () => {
    const pngBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00]);
    const storeSpy = vi.fn(
      async (p: string, _b: Uint8Array, mime: string) => `https://cdn/${p}?t=${mime}`,
    );

    const res = await processVerifiedReviewUpload({
      userId: "user-1",
      orderId: "order-1",
      productId: "prod-1",
      dataBase64: bytesToBase64(pngBytes),
      deps: {
        verifyDeliveredPurchase: async () => true,
        storeObject: storeSpy,
        createId: () => "uuid-123",
      },
    });

    expect(res).toEqual({
      ok: true,
      url: "https://cdn/user-1/uuid-123.png?t=image/png",
    });
    expect(storeSpy).toHaveBeenCalledWith("user-1/uuid-123.png", expect.anything(), "image/png");
    expect(storeSpy.mock.calls[0]?.[1]).toHaveLength(10);
  });
});
