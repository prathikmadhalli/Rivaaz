import type { Database } from "@/integrations/supabase/types";

export type Product = Database["public"]["Tables"]["products"]["Row"] & {
  original_price_inr?: number | null;
  is_on_sale?: boolean | null;
  sale_tag?: string | null;
};
export type Review = Database["public"]["Tables"]["reviews"]["Row"];
export type Order = Database["public"]["Tables"]["orders"]["Row"];
export type OrderItem = Database["public"]["Tables"]["order_items"]["Row"];
export type PaymentMethod = Database["public"]["Enums"]["payment_method"];
export type OrderStatus = Database["public"]["Enums"]["order_status"];
export type PaymentStatus = Database["public"]["Enums"]["payment_status"];

export interface CareInstructions {
  wash?: string;
  iron?: string;
  storage?: string;
}

export interface ShippingAddress {
  line1: string;
  line2?: string;
  city: string;
  state: string;
  pincode: string;
  country: string;
}
