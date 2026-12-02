import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { toast } from "sonner";

interface WishlistContextType {
  wishlist: string[];
  toggleWishlist: (productId: string, productTitle?: string) => void;
  isInWishlist: (productId: string) => boolean;
  count: number;
}

const WishlistContext = createContext<WishlistContextType | null>(null);

const STORAGE_KEY = "rivaaz_saved_wardrobe";

export function WishlistProvider({ children }: { children: ReactNode }) {
  const [wishlist, setWishlist] = useState<string[]>([]);
  const [initialized, setInitialized] = useState(false);

  // Initialize from localStorage
  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          setWishlist(parsed);
        }
      }
    } catch {
      // Ignore parse or storage errors
    } finally {
      setInitialized(true);
    }
  }, []);

  // Save changes to localStorage
  useEffect(() => {
    if (!initialized) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(wishlist));
    } catch {
      // Ignore
    }
  }, [wishlist, initialized]);

  function toggleWishlist(productId: string, productTitle?: string) {
    setWishlist((prev) => {
      const exists = prev.includes(productId);
      if (exists) {
        toast.info(
          productTitle
            ? `"${productTitle}" removed from saved wardrobe.`
            : "Removed from saved wardrobe.",
        );
        return prev.filter((id) => id !== productId);
      } else {
        toast.success(
          productTitle ? `"${productTitle}" saved to your wardrobe.` : "Saved to your wardrobe.",
          {
            action: {
              label: "View Wardrobe",
              onClick: () => {
                if (typeof window !== "undefined") {
                  window.location.href = "/account?tab=wishlist";
                }
              },
            },
          },
        );
        return [...prev, productId];
      }
    });
  }

  function isInWishlist(productId: string): boolean {
    return wishlist.includes(productId);
  }

  return (
    <WishlistContext.Provider
      value={{
        wishlist,
        toggleWishlist,
        isInWishlist,
        count: wishlist.length,
      }}
    >
      {children}
    </WishlistContext.Provider>
  );
}

export function useWishlist() {
  const ctx = useContext(WishlistContext);
  if (!ctx) {
    throw new Error("useWishlist must be used within a WishlistProvider");
  }
  return ctx;
}
