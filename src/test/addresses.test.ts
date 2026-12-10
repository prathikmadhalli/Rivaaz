import { describe, expect, it } from "vitest";
import {
  formatAddressSummary,
  getDefaultAddress,
  normalizeAddresses,
  removeSavedAddress,
  setDefaultSavedAddress,
  upsertSavedAddress,
  type SavedAddress,
} from "@/lib/addresses";

describe("Saved Delivery Locations", () => {
  it("marks first saved address as default and allows adding multiple locations", () => {
    const homeList = upsertSavedAddress([], {
      id: "addr-1",
      label: "Home",
      recipientName: "Ananya Deshmukh",
      phone: "+91 98765 43210",
      line1: "42 Indiranagar 12th Main",
      line2: "HAL 2nd Stage",
      city: "Bengaluru",
      state: "Karnataka",
      pincode: "560001",
      country: "IN",
      isDefault: false,
    });

    expect(homeList).toHaveLength(1);
    expect(homeList[0]?.isDefault).toBe(true);

    const bothList = upsertSavedAddress(homeList, {
      id: "addr-2",
      label: "Office",
      recipientName: "Ananya Deshmukh",
      phone: "+91 98765 43210",
      line1: "14 Church Street",
      city: "Bengaluru",
      state: "Karnataka",
      pincode: "560001",
      country: "IN",
      isDefault: false,
    });

    expect(bothList).toHaveLength(2);
    expect(getDefaultAddress(bothList)?.id).toBe("addr-1");
  });

  it("updates an existing saved location and switches default cleanly", () => {
    const start: SavedAddress[] = [
      {
        id: "addr-1",
        label: "Home",
        recipientName: "Ananya",
        phone: "9876543210",
        line1: "12 MG Road",
        city: "Bengaluru",
        state: "Karnataka",
        pincode: "560001",
        country: "IN",
        isDefault: true,
      },
      {
        id: "addr-2",
        label: "Parents",
        recipientName: "Meera",
        phone: "9876500000",
        line1: "88 Sadashivanagar",
        city: "Bengaluru",
        state: "Karnataka",
        pincode: "560080",
        country: "IN",
        isDefault: false,
      },
    ];

    const updated = upsertSavedAddress(start, {
      ...start[1]!,
      line1: "90 Sadashivanagar Main",
      isDefault: true,
    });
    expect(updated.find((a) => a.id === "addr-2")?.line1).toBe("90 Sadashivanagar Main");
    expect(getDefaultAddress(updated)?.id).toBe("addr-2");
    expect(updated.filter((a) => a.isDefault)).toHaveLength(1);

    const switched = setDefaultSavedAddress(updated, "addr-1");
    expect(getDefaultAddress(switched)?.id).toBe("addr-1");
  });

  it("promotes another location to default when default address is deleted", () => {
    const start = normalizeAddresses([
      {
        id: "a1",
        label: "Home",
        recipientName: "Patron",
        phone: "9999999999",
        line1: "Street 1",
        city: "Mumbai",
        state: "Maharashtra",
        pincode: "400001",
        country: "IN",
        isDefault: true,
      },
      {
        id: "a2",
        label: "Studio",
        recipientName: "Patron",
        phone: "9999999999",
        line1: "Street 2",
        city: "Pune",
        state: "Maharashtra",
        pincode: "411001",
        country: "IN",
        isDefault: false,
      },
    ]);

    const afterDelete = removeSavedAddress(start, "a1");
    expect(afterDelete).toHaveLength(1);
    expect(afterDelete[0]?.id).toBe("a2");
    expect(afterDelete[0]?.isDefault).toBe(true);
    expect(formatAddressSummary(afterDelete[0]!)).toContain("Street 2");
  });
});
