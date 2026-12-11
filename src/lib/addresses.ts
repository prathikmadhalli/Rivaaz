import type { User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import type { ShippingAddress } from "./types";

export const INDIAN_STATES = [
  "Andhra Pradesh",
  "Assam",
  "Bihar",
  "Delhi NCR",
  "Gujarat",
  "Haryana",
  "Karnataka",
  "Kerala",
  "Madhya Pradesh",
  "Maharashtra",
  "Punjab",
  "Rajasthan",
  "Tamil Nadu",
  "Telangana",
  "Uttar Pradesh",
  "West Bengal",
  "Other State / UT",
] as const;

export const COUNTRIES = [
  ["IN", "India"],
  ["US", "United States"],
  ["GB", "United Kingdom"],
  ["AE", "United Arab Emirates"],
  ["SG", "Singapore"],
  ["CA", "Canada"],
  ["AU", "Australia"],
] as const;

export const ADDRESS_LABEL_PRESETS = ["Home", "Office", "Parents' Place", "Gifting"] as const;

export interface SavedAddress extends ShippingAddress {
  id: string;
  label: string;
  recipientName: string;
  phone: string;
  isDefault: boolean;
}

const storageKey = (userId: string) => `rivaaz_saved_addresses_${userId}`;

/** Normalizes raw metadata or local storage records into valid SavedAddress rows. */
export function normalizeAddresses(raw: unknown): SavedAddress[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: SavedAddress[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const rec = item as Record<string, unknown>;
    const id = typeof rec["id"] === "string" && rec["id"].trim() ? rec["id"].trim() : "";
    const line1 = typeof rec["line1"] === "string" ? rec["line1"].trim() : "";
    const city = typeof rec["city"] === "string" ? rec["city"].trim() : "";
    const state = typeof rec["state"] === "string" ? rec["state"].trim() : "";
    const pincode = typeof rec["pincode"] === "string" ? rec["pincode"].trim() : "";
    if (!id || seen.has(id) || !line1 || !city || !pincode) continue;
    seen.add(id);
    out.push({
      id,
      label:
        typeof rec["label"] === "string" && rec["label"].trim()
          ? rec["label"].trim()
          : "Saved Location",
      recipientName: typeof rec["recipientName"] === "string" ? rec["recipientName"].trim() : "",
      phone: typeof rec["phone"] === "string" ? rec["phone"].trim() : "",
      line1,
      line2: typeof rec["line2"] === "string" ? rec["line2"].trim() : "",
      city,
      state,
      pincode,
      country:
        typeof rec["country"] === "string" && rec["country"].trim()
          ? rec["country"].trim().toUpperCase()
          : "IN",
      isDefault: Boolean(rec["isDefault"]),
    });
  }
  if (out.length > 0 && !out.some((a) => a.isDefault)) {
    out[0] = { ...out[0]!, isDefault: true };
  }
  return out;
}

/** Inserts or updates a saved address while keeping a single default. */
export function upsertSavedAddress(
  list: SavedAddress[],
  entry: Omit<SavedAddress, "id" | "isDefault"> & {
    id?: string | undefined;
    isDefault?: boolean | undefined;
  },
): SavedAddress[] {
  const id = entry.id && entry.id.trim() ? entry.id.trim() : crypto.randomUUID();
  const makeDefault = Boolean(entry.isDefault) || list.length === 0;
  const nextItem: SavedAddress = {
    ...entry,
    id,
    label: entry.label.trim() || "Home",
    recipientName: entry.recipientName.trim(),
    phone: entry.phone.trim(),
    line1: entry.line1.trim(),
    line2: entry.line2?.trim() || "",
    city: entry.city.trim(),
    state: entry.state.trim(),
    pincode: entry.pincode.trim(),
    country: entry.country.trim().toUpperCase() || "IN",
    isDefault: makeDefault,
  };

  const exists = list.some((a) => a.id === id);
  const base = exists ? list.map((a) => (a.id === id ? nextItem : a)) : [...list, nextItem];
  return base.map((a) => ({
    ...a,
    isDefault: makeDefault ? a.id === id : a.isDefault,
  }));
}

/** Removes a saved address and promotes the first remaining item to default if needed. */
export function removeSavedAddress(list: SavedAddress[], id: string): SavedAddress[] {
  const filtered = list.filter((a) => a.id !== id);
  if (filtered.length > 0 && !filtered.some((a) => a.isDefault)) {
    filtered[0] = { ...filtered[0]!, isDefault: true };
  }
  return filtered;
}

/** Marks one saved address as the default delivery location. */
export function setDefaultSavedAddress(list: SavedAddress[], id: string): SavedAddress[] {
  if (!list.some((a) => a.id === id)) return list;
  return list.map((a) => ({ ...a, isDefault: a.id === id }));
}

export function getDefaultAddress(list: SavedAddress[]): SavedAddress | null {
  return list.find((a) => a.isDefault) ?? list[0] ?? null;
}

export function formatAddressSummary(
  addr: Pick<ShippingAddress, "line1" | "line2" | "city" | "state" | "pincode" | "country">,
): string {
  return [addr.line1, addr.line2, `${addr.city}, ${addr.state} ${addr.pincode}`, addr.country]
    .filter(Boolean)
    .join(", ");
}

/** Loads saved delivery locations from user metadata or browser storage fallback. */
export function loadSavedAddresses(user: User | null | undefined): SavedAddress[] {
  if (!user) return [];
  const metaList = normalizeAddresses(user.user_metadata?.["saved_addresses"]);
  if (typeof window === "undefined") return metaList;

  try {
    const rawLocal = localStorage.getItem(storageKey(user.id));
    if (rawLocal) {
      const parsedLocal = normalizeAddresses(JSON.parse(rawLocal));
      if (parsedLocal.length > 0 && metaList.length === 0) return parsedLocal;
      // Prefer metadata when present, preserving local additions if auth update was offline.
      if (metaList.length > 0) {
        const merged = [...metaList];
        for (const loc of parsedLocal) {
          if (!merged.some((m) => m.id === loc.id)) merged.push(loc);
        }
        return normalizeAddresses(merged);
      }
    }
  } catch {
    // Ignore invalid localStorage payload
  }
  return metaList;
}

/** Persists saved locations to local storage and Supabase auth user_metadata. */
export async function persistSavedAddresses(
  userId: string,
  addresses: SavedAddress[],
): Promise<SavedAddress[]> {
  const normalized = normalizeAddresses(addresses);
  if (typeof window !== "undefined") {
    try {
      localStorage.setItem(storageKey(userId), JSON.stringify(normalized));
    } catch {
      // Ignore quota errors
    }
  }

  const def = getDefaultAddress(normalized);
  const metadataPayload = {
    data: {
      saved_addresses: normalized,
      ...(def
        ? {
            city: def.city,
            state: def.state,
            pincode: def.pincode,
          }
        : {}),
    },
  };
  let { error } = await supabase.auth.updateUser(metadataPayload);
  if (error && /jwt|token|unauthori|not authenticated/i.test(error.message)) {
    const { data: refreshed } = await supabase.auth.refreshSession();
    if (refreshed.session) {
      ({ error } = await supabase.auth.updateUser(metadataPayload));
    }
  }
  if (error) {
    console.warn("Saved locations auth sync fallback:", error.message);
  }
  return normalized;
}
