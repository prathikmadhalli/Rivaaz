import { describe, expect, it } from "vitest";
import { bucketPath, isStoragePath, resolveImage } from "@/lib/images";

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
});
