export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.18";
  };
  public: {
    Tables: {
      cart_items: {
        Row: {
          created_at: string;
          id: string;
          product_id: string;
          quantity: number;
          user_id: string;
        };
        Insert: {
          created_at?: string;
          id?: string;
          product_id: string;
          quantity: number;
          user_id: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          product_id?: string;
          quantity?: number;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "cart_items_product_id_fkey";
            columns: ["product_id"];
            isOneToOne: false;
            referencedRelation: "products";
            referencedColumns: ["id"];
          },
        ];
      };
      coupons: {
        Row: {
          code: string;
          created_at: string;
          is_active: boolean;
          min_subtotal: number;
          percent_off: number;
        };
        Insert: {
          code: string;
          created_at?: string;
          is_active?: boolean;
          min_subtotal?: number;
          percent_off: number;
        };
        Update: {
          code?: string;
          created_at?: string;
          is_active?: boolean;
          min_subtotal?: number;
          percent_off?: number;
        };
        Relationships: [];
      };
      order_items: {
        Row: {
          id: string;
          order_id: string;
          product_id: string | null;
          product_image: string | null;
          product_title: string;
          quantity: number;
          unit_price: number;
        };
        Insert: {
          id?: string;
          order_id: string;
          product_id?: string | null;
          product_image?: string | null;
          product_title: string;
          quantity: number;
          unit_price: number;
        };
        Update: {
          id?: string;
          order_id?: string;
          product_id?: string | null;
          product_image?: string | null;
          product_title?: string;
          quantity?: number;
          unit_price?: number;
        };
        Relationships: [
          {
            foreignKeyName: "order_items_order_id_fkey";
            columns: ["order_id"];
            isOneToOne: false;
            referencedRelation: "orders";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "order_items_product_id_fkey";
            columns: ["product_id"];
            isOneToOne: false;
            referencedRelation: "products";
            referencedColumns: ["id"];
          },
        ];
      };
      orders: {
        Row: {
          coupon_code: string | null;
          courier_name: string | null;
          created_at: string;
          customer_email: string | null;
          customer_name: string;
          customer_phone: string;
          delivered_at: string | null;
          discount: number;
          gateway_order_id: string | null;
          id: string;
          order_number: string;
          order_status: Database["public"]["Enums"]["order_status"];
          payment_gateway_id: string | null;
          payment_method: Database["public"]["Enums"]["payment_method"];
          payment_status: Database["public"]["Enums"]["payment_status"];
          shipped_at: string | null;
          shipping_address: Json;
          shipping_fee: number;
          subtotal: number;
          total_amount: number;
          tracking_number: string | null;
          tracking_url: string | null;
          updated_at: string;
          user_id: string;
        };
        Insert: {
          coupon_code?: string | null;
          courier_name?: string | null;
          created_at?: string;
          customer_email?: string | null;
          customer_name: string;
          customer_phone: string;
          delivered_at?: string | null;
          discount?: number;
          gateway_order_id?: string | null;
          id?: string;
          order_number: string;
          order_status?: Database["public"]["Enums"]["order_status"];
          payment_gateway_id?: string | null;
          payment_method: Database["public"]["Enums"]["payment_method"];
          payment_status?: Database["public"]["Enums"]["payment_status"];
          shipped_at?: string | null;
          shipping_address: Json;
          shipping_fee?: number;
          subtotal: number;
          total_amount: number;
          tracking_number?: string | null;
          tracking_url?: string | null;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          coupon_code?: string | null;
          courier_name?: string | null;
          created_at?: string;
          customer_email?: string | null;
          customer_name?: string;
          customer_phone?: string;
          delivered_at?: string | null;
          discount?: number;
          gateway_order_id?: string | null;
          id?: string;
          order_number?: string;
          order_status?: Database["public"]["Enums"]["order_status"];
          payment_gateway_id?: string | null;
          payment_method?: Database["public"]["Enums"]["payment_method"];
          payment_status?: Database["public"]["Enums"]["payment_status"];
          shipped_at?: string | null;
          shipping_address?: Json;
          shipping_fee?: number;
          subtotal?: number;
          total_amount?: number;
          tracking_number?: string | null;
          tracking_url?: string | null;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      products: {
        Row: {
          avg_rating: number;
          blouse_details: string;
          care_instructions: Json;
          category: Database["public"]["Enums"]["saree_category"];
          cod_available: boolean;
          craft_hours: number | null;
          created_at: string;
          description: string;
          dimensions: string;
          fabric_type: string;
          id: string;
          images: string[];
          is_active: boolean;
          is_featured: boolean;
          price_inr: number;
          review_count: number;
          silk_mark: boolean;
          slug: string;
          stock_count: number;
          title: string;
          weave_origin: string;
          weave_technique: string;
          weight_feel: string;
          zari_detail_image: string | null;
        };
        Insert: {
          avg_rating?: number;
          blouse_details?: string;
          care_instructions?: Json;
          category: Database["public"]["Enums"]["saree_category"];
          cod_available?: boolean;
          craft_hours?: number | null;
          created_at?: string;
          description?: string;
          dimensions?: string;
          fabric_type?: string;
          id?: string;
          images?: string[];
          is_active?: boolean;
          is_featured?: boolean;
          price_inr: number;
          review_count?: number;
          silk_mark?: boolean;
          slug: string;
          stock_count?: number;
          title: string;
          weave_origin?: string;
          weave_technique?: string;
          weight_feel?: string;
          zari_detail_image?: string | null;
        };
        Update: {
          avg_rating?: number;
          blouse_details?: string;
          care_instructions?: Json;
          category?: Database["public"]["Enums"]["saree_category"];
          cod_available?: boolean;
          craft_hours?: number | null;
          created_at?: string;
          description?: string;
          dimensions?: string;
          fabric_type?: string;
          id?: string;
          images?: string[];
          is_active?: boolean;
          is_featured?: boolean;
          price_inr?: number;
          review_count?: number;
          silk_mark?: boolean;
          slug?: string;
          stock_count?: number;
          title?: string;
          weave_origin?: string;
          weave_technique?: string;
          weight_feel?: string;
          zari_detail_image?: string | null;
        };
        Relationships: [];
      };
      profiles: {
        Row: {
          created_at: string;
          full_name: string | null;
          id: string;
          phone: string | null;
        };
        Insert: {
          created_at?: string;
          full_name?: string | null;
          id: string;
          phone?: string | null;
        };
        Update: {
          created_at?: string;
          full_name?: string | null;
          id?: string;
          phone?: string | null;
        };
        Relationships: [];
      };
      reviews: {
        Row: {
          comment: string;
          created_at: string;
          id: string;
          is_approved: boolean;
          is_verified_purchase: boolean;
          order_id: string;
          product_id: string;
          rating: number;
          review_image: string | null;
          reviewer_name: string;
          title: string;
          user_id: string;
        };
        Insert: {
          comment: string;
          created_at?: string;
          id?: string;
          is_approved?: boolean;
          is_verified_purchase?: boolean;
          order_id: string;
          product_id: string;
          rating: number;
          review_image?: string | null;
          reviewer_name?: string;
          title: string;
          user_id: string;
        };
        Update: {
          comment?: string;
          created_at?: string;
          id?: string;
          is_approved?: boolean;
          is_verified_purchase?: boolean;
          order_id?: string;
          product_id?: string;
          rating?: number;
          review_image?: string | null;
          reviewer_name?: string;
          title?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "reviews_order_id_fkey";
            columns: ["order_id"];
            isOneToOne: false;
            referencedRelation: "orders";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "reviews_product_id_fkey";
            columns: ["product_id"];
            isOneToOne: false;
            referencedRelation: "products";
            referencedColumns: ["id"];
          },
        ];
      };
      user_roles: {
        Row: {
          id: string;
          role: Database["public"]["Enums"]["app_role"];
          user_id: string;
        };
        Insert: {
          id?: string;
          role: Database["public"]["Enums"]["app_role"];
          user_id: string;
        };
        Update: {
          id?: string;
          role?: Database["public"]["Enums"]["app_role"];
          user_id?: string;
        };
        Relationships: [];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      check_coupon: {
        Args: { _code: string };
        Returns: {
          code: string;
          min_subtotal: number;
          percent_off: number;
        }[];
      };
      consume_rate_limit: {
        Args: { _key: string; _max_requests: number; _window_ms: number };
        Returns: {
          allowed: boolean;
          remaining: number;
          retry_after_seconds: number;
        }[];
      };
      has_delivered_purchase: {
        Args: { _order_id: string; _product_id: string; _user_id: string };
        Returns: boolean;
      };
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"];
          _user_id: string;
        };
        Returns: boolean;
      };
      is_admin: { Args: never; Returns: boolean };
      my_reviewable_order: { Args: { _product_id: string }; Returns: string };
      place_order: {
        Args: {
          _coupon: string;
          _customer: Json;
          _items: Json;
          _payment_method: Database["public"]["Enums"]["payment_method"];
          _shipping: Json;
          _user_id: string;
        };
        Returns: {
          coupon_code: string | null;
          courier_name: string | null;
          created_at: string;
          customer_email: string | null;
          customer_name: string;
          customer_phone: string;
          delivered_at: string | null;
          discount: number;
          gateway_order_id: string | null;
          id: string;
          order_number: string;
          order_status: Database["public"]["Enums"]["order_status"];
          payment_gateway_id: string | null;
          payment_method: Database["public"]["Enums"]["payment_method"];
          payment_status: Database["public"]["Enums"]["payment_status"];
          shipped_at: string | null;
          shipping_address: Json;
          shipping_fee: number;
          subtotal: number;
          total_amount: number;
          tracking_number: string | null;
          tracking_url: string | null;
          updated_at: string;
          user_id: string;
        };
        SetofOptions: {
          from: "*";
          to: "orders";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      record_payment: {
        Args: {
          _gateway_order_id: string;
          _payment_id: string;
          _success: boolean;
        };
        Returns: {
          coupon_code: string | null;
          courier_name: string | null;
          created_at: string;
          customer_email: string | null;
          customer_name: string;
          customer_phone: string;
          delivered_at: string | null;
          discount: number;
          gateway_order_id: string | null;
          id: string;
          order_number: string;
          order_status: Database["public"]["Enums"]["order_status"];
          payment_gateway_id: string | null;
          payment_method: Database["public"]["Enums"]["payment_method"];
          payment_status: Database["public"]["Enums"]["payment_status"];
          shipped_at: string | null;
          shipping_address: Json;
          shipping_fee: number;
          subtotal: number;
          total_amount: number;
          tracking_number: string | null;
          tracking_url: string | null;
          updated_at: string;
          user_id: string;
        };
        SetofOptions: {
          from: "*";
          to: "orders";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      release_stale_orders: { Args: never; Returns: number };
    };
    Enums: {
      app_role: "admin" | "customer";
      order_status: "processing" | "shipped" | "delivered" | "cancelled";
      payment_method: "upi" | "card" | "netbanking" | "wallet" | "cod";
      payment_status: "pending" | "paid" | "failed" | "cod_pending";
      saree_category: "normal" | "premium";
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema["Enums"] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema["CompositeTypes"] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {
      app_role: ["admin", "customer"],
      order_status: ["processing", "shipped", "delivered", "cancelled"],
      payment_method: ["upi", "card", "netbanking", "wallet", "cod"],
      payment_status: ["pending", "paid", "failed", "cod_pending"],
      saree_category: ["normal", "premium"],
    },
  },
} as const;
