import { describe, expect, it } from "vitest";
import {
  matchesColor,
  COLOR_OPTIONS,
  fabricGroup,
  sareeTypeGroup,
  fabricMaterialGroup,
} from "@/components/site/Collection";
import { resolvePincodeRegion } from "@/components/site/PincodeEstimator";
import type { Product } from "@/lib/types";

describe("Collection Color & Fabric Filtering", () => {
  const sampleProduct: Product = {
    id: "p1",
    slug: "banarasi-katan-silk-crimson",
    title: "Banarasi Katan Silk Crimson Zari",
    description:
      "Handwoven pure katan silk in deep vermillion red with gold zari motifs from Varanasi.",
    category: "premium",
    price_inr: 45000,
    fabric_type: "Pure Katan Silk",
    weave_technique: "Banarasi Handloom Kadwa",
    weave_origin: "Varanasi, Uttar Pradesh",
    dimensions: "5.5m saree + 0.8m blouse piece",
    blouse_details: "Unstitched running blouse piece included",
    weight_feel: "Medium-heavy heirloom silk",
    craft_hours: 120,
    silk_mark: true,
    cod_available: true,
    images: ["/images/sarees/banarasi-crimson.jpg"],
    zari_detail_image: null,
    stock_count: 5,
    is_active: true,
    is_featured: true,
    avg_rating: 5,
    review_count: 4,
    created_at: new Date().toISOString(),
    care_instructions: null,
  };

  it("identifies fabric group correctly", () => {
    expect(fabricGroup(sampleProduct)).toBe("Banarasi");
    expect(sareeTypeGroup(sampleProduct)).toBe("Banarasi");
    expect(fabricMaterialGroup(sampleProduct)).toBe("Katan Silk");
  });

  it("classifies Mysore Silk for both everyday crepe and royal mulberry silk sarees", () => {
    const everydayMysore: Product = {
      ...sampleProduct,
      id: "m1",
      category: "normal",
      title: "Mysore Crepe Silk Ivory",
      fabric_type: "100% Pure Crepe Mysore Silk",
      weave_technique: "Handloom Mysore Silk Weave",
      weave_origin: "Mysuru, Karnataka (GI Tag)",
    };
    const royalMysore: Product = {
      ...sampleProduct,
      id: "m2",
      category: "premium",
      title: "Mysore Royal Kasuti Silk",
      fabric_type: "100% Pure Mulberry Mysore Silk with Gold Zari",
      weave_technique: "Handloom Royal Mysore Silk",
      weave_origin: "Mysuru, Karnataka (GI Tag)",
    };

    expect(sareeTypeGroup(everydayMysore)).toBe("Mysore Silk");
    expect(fabricMaterialGroup(everydayMysore)).toBe("Crepe Silk");
    expect(sareeTypeGroup(royalMysore)).toBe("Mysore Silk");
    expect(fabricMaterialGroup(royalMysore)).toBe("Mulberry Silk");
  });

  it("matches color filter by keywords in title and description", () => {
    expect(matchesColor(sampleProduct, "Crimson & Red")).toBe(true);
    expect(matchesColor(sampleProduct, "Gold & Yellow")).toBe(true); // contains gold zari
    expect(matchesColor(sampleProduct, "Emerald & Green")).toBe(false);
    expect(matchesColor(sampleProduct, "All")).toBe(true);
  });

  it("has valid regex pattern for all defined color options", () => {
    for (const opt of COLOR_OPTIONS) {
      expect(opt.keywords).toBeInstanceOf(RegExp);
      expect(opt.colorHex).toMatch(/^#[0-9A-Fa-f]{6}$/);
    }
  });
});

describe("Pincode Validation and Region Resolution", () => {
  it("validates correct 6-digit Indian PIN codes", () => {
    const validPins = ["110001", "560001", "400001", "700001", "600001"];
    const invalidPins = ["011001", "12345", "1234567", "ABCDEF", ""];

    const pinRegex = /^[1-9][0-9]{5}$/;

    for (const pin of validPins) {
      expect(pinRegex.test(pin)).toBe(true);
    }

    for (const pin of invalidPins) {
      expect(pinRegex.test(pin)).toBe(false);
    }
  });

  it("resolves different pincodes to distinct regions and transit times", () => {
    const metroPin = resolvePincodeRegion("560001"); // Bengaluru
    const regionalPin = resolvePincodeRegion("411001"); // Pune
    const nePin = resolvePincodeRegion("795001"); // Manipur
    const islandPin = resolvePincodeRegion("744101"); // Port Blair

    expect(metroPin.region).toContain("Bengaluru");
    expect(metroPin.days).toBe(2);

    expect(regionalPin.region).toContain("Pune");
    expect(regionalPin.days).toBe(3);

    expect(nePin.region).toContain("Northeast");
    expect(nePin.days).toBe(7);

    expect(islandPin.region).toContain("Andaman");
    expect(islandPin.days).toBe(8);
  });
});
