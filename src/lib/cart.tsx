import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "./auth";
import { MAX_QTY_PER_ITEM } from "./pricing";

export interface CartLine {
  product_id: string;
  quantity: number;
}

interface CartState {
  lines: CartLine[];
  count: number;
  open: boolean;
  setOpen: (open: boolean) => void;
  add: (productId: string, qty?: number) => void;
  setQty: (productId: string, qty: number) => void;
  remove: (productId: string) => void;
  clear: () => void;
}

const STORAGE_KEY = "rw-bag-v1";
const CartContext = createContext<CartState | null>(null);

function readLocal(): CartLine[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? (JSON.parse(raw) as CartLine[]) : [];
    return Array.isArray(parsed)
      ? parsed.filter((l) => typeof l.product_id === "string" && l.quantity > 0)
      : [];
  } catch {
    return [];
  }
}

export function mergeLines(a: CartLine[], b: CartLine[]): CartLine[] {
  const map = new Map<string, number>();
  // Take the larger quantity per saree (not the sum): the local bag already mirrors the saved bag
  // after the first sign-in, so summing would double the bag on every page load.
  for (const l of [...a, ...b])
    map.set(
      l.product_id,
      Math.min(MAX_QTY_PER_ITEM, Math.max(map.get(l.product_id) ?? 0, l.quantity)),
    );
  return [...map].map(([product_id, quantity]) => ({ product_id, quantity }));
}

export function CartProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [lines, setLines] = useState<CartLine[]>([]);
  const [open, setOpen] = useState(false);
  const hydrated = useRef(false);
  const syncedUser = useRef<string | null>(null);

  useEffect(() => {
    setLines(readLocal());
    hydrated.current = true;
  }, []);

  useEffect(() => {
    if (hydrated.current) window.localStorage.setItem(STORAGE_KEY, JSON.stringify(lines));
  }, [lines]);

  // On sign-in: merge the guest bag into the saved bag, then keep both in step.
  useEffect(() => {
    if (!user) {
      syncedUser.current = null;
      return;
    }
    if (syncedUser.current === user.id) return;
    syncedUser.current = user.id;
    (async () => {
      const { data } = await supabase.from("cart_items").select("product_id, quantity");
      const merged = mergeLines(data ?? [], readLocal());
      setLines(merged);
      if (merged.length) {
        await supabase.from("cart_items").upsert(
          merged.map((l) => ({ ...l, user_id: user.id })),
          { onConflict: "user_id,product_id" },
        );
      }
    })();
  }, [user]);

  const persist = useCallback(
    async (productId: string, qty: number) => {
      if (!user) return;
      if (qty <= 0) {
        await supabase
          .from("cart_items")
          .delete()
          .eq("user_id", user.id)
          .eq("product_id", productId);
      } else {
        await supabase
          .from("cart_items")
          .upsert(
            { user_id: user.id, product_id: productId, quantity: qty },
            { onConflict: "user_id,product_id" },
          );
      }
    },
    [user],
  );

  const setQty = useCallback(
    (productId: string, qty: number) => {
      const q = Math.max(0, Math.min(MAX_QTY_PER_ITEM, Math.floor(qty)));
      setLines((prev) => {
        if (q <= 0) return prev.filter((l) => l.product_id !== productId);
        return prev.some((l) => l.product_id === productId)
          ? prev.map((l) => (l.product_id === productId ? { ...l, quantity: q } : l))
          : [...prev, { product_id: productId, quantity: q }];
      });
      void persist(productId, q);
    },
    [persist],
  );

  const add = useCallback(
    (productId: string, qty = 1) => {
      setLines((prev) => {
        const existing = prev.find((l) => l.product_id === productId);
        const nextQty = Math.min(MAX_QTY_PER_ITEM, (existing?.quantity ?? 0) + qty);
        void persist(productId, nextQty);
        return existing
          ? prev.map((l) => (l.product_id === productId ? { ...l, quantity: nextQty } : l))
          : [...prev, { product_id: productId, quantity: nextQty }];
      });
      setOpen(true);
    },
    [persist],
  );

  const remove = useCallback((productId: string) => setQty(productId, 0), [setQty]);
  const clear = useCallback(() => {
    setLines([]);
    if (user) void supabase.from("cart_items").delete().eq("user_id", user.id);
  }, [user]);

  const count = lines.reduce((s, l) => s + l.quantity, 0);

  return (
    <CartContext.Provider value={{ lines, count, open, setOpen, add, setQty, remove, clear }}>
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used inside CartProvider");
  return ctx;
}
