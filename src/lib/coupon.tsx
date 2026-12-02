import { createContext, useContext, useState, type ReactNode } from "react";
import { supabase } from "@/integrations/supabase/client";

export interface AppliedCoupon {
  code: string;
  percent_off: number;
  min_subtotal: number;
}

interface CouponState {
  coupon: AppliedCoupon | null;
  error: string | null;
  apply: (code: string) => Promise<void>;
  clear: () => void;
}

const CouponContext = createContext<CouponState | null>(null);

export function CouponProvider({ children }: { children: ReactNode }) {
  const [coupon, setCoupon] = useState<AppliedCoupon | null>(null);
  const [error, setError] = useState<string | null>(null);

  const apply = async (code: string) => {
    setError(null);
    const clean = code.trim().toUpperCase();
    if (!/^[A-Z0-9]{3,24}$/.test(clean)) {
      setError("Enter a valid code.");
      return;
    }
    const { data } = await supabase.rpc("check_coupon", { _code: clean });
    const found = data?.[0];
    if (!found) {
      setError("That code isn't valid.");
      return;
    }
    setCoupon(found);
  };

  return (
    <CouponContext.Provider value={{ coupon, error, apply, clear: () => setCoupon(null) }}>
      {children}
    </CouponContext.Provider>
  );
}

export function useCoupon() {
  const ctx = useContext(CouponContext);
  if (!ctx) throw new Error("useCoupon must be used inside CouponProvider");
  return ctx;
}
