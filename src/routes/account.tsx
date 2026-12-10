import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import {
  Calendar,
  Edit3,
  Heart,
  MapPin,
  Package,
  Phone,
  RotateCcw,
  Sparkles,
  User,
  XCircle,
} from "lucide-react";
import { PageShell } from "@/components/site/PageShell";
import { useRequireAuth } from "@/components/site/useRequireAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useAuth } from "@/lib/auth";
import { useWishlist } from "@/lib/wishlist";
import { productsQuery } from "@/lib/products";
import { ProductCard } from "@/components/site/ProductCard";
import {
  getReturnEligibility,
  myOrdersQuery,
  ORDER_STATUS_LABEL,
  PAYMENT_STATUS_LABEL,
  type OrderWithItems,
} from "@/lib/orders";
import { formatINR } from "@/lib/pricing";
import { supabase } from "@/integrations/supabase/client";
import { CancelOrderDialog } from "@/components/site/CancelOrderDialog";
import { ReturnOrderDialog } from "@/components/site/ReturnOrderDialog";

const INDIAN_STATES = [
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

const WARDROBE_PREFERENCES: Record<string, string> = {
  everyday: "Everyday Handlooms & Cottons",
  royal: "Royal Bridal & Heirloom Silk",
  gifting: "Occasions & Gifting",
  all: "Explore All Collections",
};

export const Route = createFileRoute("/account")({
  validateSearch: (s: Record<string, unknown>): { tab?: string | undefined } => ({
    tab: typeof s["tab"] === "string" ? s["tab"] : undefined,
  }),
  head: () => ({
    meta: [
      { title: "My Account | Rivaaz (रिवाज़)" },
      {
        name: "description",
        content: "Manage your Rivaaz profile, track saree orders, and view delivery status.",
      },
      { property: "og:title", content: "My Account | Rivaaz (रिवाज़)" },
      { property: "og:description", content: "Manage your profile, saree orders and invoices." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AccountPage,
});

function AccountPage() {
  const { tab } = Route.useSearch();
  const { user, ready } = useRequireAuth("/account");
  const { signOut } = useAuth();
  const qc = useQueryClient();
  const { wishlist } = useWishlist();

  const { data: orders = [], isLoading } = useQuery({
    ...myOrdersQuery(user?.id ?? ""),
    enabled: ready,
  });

  const { data: allProducts = [] } = useQuery(productsQuery());
  const savedSarees = allProducts.filter((p) => wishlist.includes(p.id));

  const [activeTab, setActiveTab] = useState<"orders" | "profile" | "wishlist">(
    tab === "wishlist" ? "wishlist" : "orders",
  );

  useEffect(() => {
    if (tab === "wishlist") {
      setActiveTab("wishlist");
    }
  }, [tab]);

  const [editOpen, setEditOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  // Cancellation and Return dialog state
  const [selectedOrderForCancel, setSelectedOrderForCancel] = useState<OrderWithItems | null>(null);
  const [selectedOrderForReturn, setSelectedOrderForReturn] = useState<OrderWithItems | null>(null);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [returnOpen, setReturnOpen] = useState(false);

  // Profile fields initialized from user_metadata
  const meta = (user?.user_metadata ?? {}) as Record<string, unknown>;
  const [fullName, setFullName] = useState(String(meta["full_name"] ?? ""));
  const [phone, setPhone] = useState(String(meta["phone"] ?? ""));
  const [age, setAge] = useState(meta["age"] ? String(meta["age"]) : "");
  const [city, setCity] = useState(String(meta["city"] ?? ""));
  const [state, setState] = useState(String(meta["state"] ?? "Karnataka"));
  const [pincode, setPincode] = useState(String(meta["pincode"] ?? ""));
  const [preference, setPreference] = useState(String(meta["wardrobe_preference"] ?? "all"));

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const cleanPhone = phone ? phone.replace(/[^\d+]/g, "").trim() : "";
      const updatedData = {
        full_name: fullName.trim(),
        phone: cleanPhone,
        age: age ? Number(age) : null,
        city: city.trim(),
        state,
        pincode: pincode.trim(),
        wardrobe_preference: preference,
      };

      // 1. Update Supabase Auth user metadata
      const { error: authErr } = await supabase.auth.updateUser({
        data: updatedData,
      });
      if (authErr) throw authErr;

      // 2. Also sync to public.profiles if available
      if (user?.id) {
        await supabase
          .from("profiles")
          .update({
            full_name: fullName.trim(),
            phone: cleanPhone,
          })
          .eq("id", user.id);
      }

      toast.success("Profile and shipping preferences updated!");
      setEditOpen(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update profile.");
    } finally {
      setSaving(false);
    }
  };

  const displayName = fullName || String(meta["full_name"] ?? "") || "Royal Patron";
  const displayPhone = phone || String(meta["phone"] ?? "") || "Not specified";
  const displayAge = age || (meta["age"] ? `${meta["age"]} years` : "Not specified");
  const displayLocation =
    [city || meta["city"], state || meta["state"], pincode || meta["pincode"]]
      .filter(Boolean)
      .join(", ") || "Not specified";
  const displayPreference =
    WARDROBE_PREFERENCES[preference] ||
    WARDROBE_PREFERENCES[String(meta["wardrobe_preference"])] ||
    "Explore All Collections";

  return (
    <PageShell>
      <div className="mx-auto max-w-[1000px] px-5 py-16 md:px-10">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-hairline pb-8">
          <div>
            <p className="micro-xs text-champagne/80">{user?.email}</p>
            <h1 className="display-title mt-2 text-4xl text-champagne md:text-5xl">
              Namaste, {displayName}
            </h1>
          </div>
          <div className="flex items-center gap-3">
            <Button
              variant="hairline"
              size="sm"
              onClick={() => {
                setFullName(String(meta["full_name"] ?? ""));
                setPhone(String(meta["phone"] ?? ""));
                setAge(meta["age"] ? String(meta["age"]) : "");
                setCity(String(meta["city"] ?? ""));
                setState(String(meta["state"] ?? "Karnataka"));
                setPincode(String(meta["pincode"] ?? ""));
                setPreference(String(meta["wardrobe_preference"] ?? "all"));
                setEditOpen(true);
              }}
              className="gap-2"
            >
              <Edit3 className="h-4 w-4" />
              Edit Profile
            </Button>
            <Button variant="hairline" size="sm" onClick={() => void signOut()}>
              Sign out
            </Button>
          </div>
        </div>

        {/* Tab selection */}
        <div className="mt-8 flex flex-wrap gap-4 border-b border-hairline">
          <button
            type="button"
            onClick={() => setActiveTab("orders")}
            className={
              "flex items-center gap-2 border-b-2 pb-3 font-sans text-sm tracking-wider uppercase transition-colors " +
              (activeTab === "orders"
                ? "border-amber text-champagne font-medium"
                : "border-transparent text-champagne/80 hover:text-champagne")
            }
          >
            <Package className="h-4 w-4" />
            My Orders ({orders.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("wishlist")}
            className={
              "flex items-center gap-2 border-b-2 pb-3 font-sans text-sm tracking-wider uppercase transition-colors " +
              (activeTab === "wishlist"
                ? "border-amber text-champagne font-medium"
                : "border-transparent text-champagne/80 hover:text-champagne")
            }
          >
            <Heart className="h-4 w-4" />
            Saved Wardrobe ({wishlist.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("profile")}
            className={
              "flex items-center gap-2 border-b-2 pb-3 font-sans text-sm tracking-wider uppercase transition-colors " +
              (activeTab === "profile"
                ? "border-amber text-champagne font-medium"
                : "border-transparent text-champagne/80 hover:text-champagne")
            }
          >
            <User className="h-4 w-4" />
            Profile &amp; Delivery Details
          </button>
        </div>

        {activeTab === "profile" && (
          <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2">
            <div className="border border-hairline bg-espresso/40 p-6">
              <div className="flex items-center gap-2 text-amber">
                <User className="h-5 w-5" />
                <h3 className="font-display text-xl text-champagne">Personal Details</h3>
              </div>
              <div className="mt-4 flex flex-col gap-3 text-sm">
                <div>
                  <span className="micro-xs text-champagne/80">Full Name</span>
                  <p className="font-medium text-champagne">{displayName}</p>
                </div>
                <div>
                  <span className="micro-xs text-champagne/80">Email</span>
                  <p className="font-mono text-champagne/90">{user?.email}</p>
                </div>
                <div>
                  <span className="micro-xs text-champagne/80">Mobile Number</span>
                  <p className="flex items-center gap-2 text-champagne">
                    <Phone className="h-3.5 w-3.5 text-amber" />
                    {displayPhone}
                  </p>
                </div>
                <div>
                  <span className="micro-xs text-champagne/80">Age</span>
                  <p className="flex items-center gap-2 text-champagne">
                    <Calendar className="h-3.5 w-3.5 text-amber" />
                    {displayAge}
                  </p>
                </div>
              </div>
            </div>

            <div className="border border-hairline bg-espresso/40 p-6">
              <div className="flex items-center gap-2 text-amber">
                <MapPin className="h-5 w-5" />
                <h3 className="font-display text-xl text-champagne">Location &amp; Curation</h3>
              </div>
              <div className="mt-4 flex flex-col gap-3 text-sm">
                <div>
                  <span className="micro-xs text-champagne/80">Primary Delivery Address</span>
                  <p className="font-medium text-champagne">{displayLocation}</p>
                </div>
                <div>
                  <span className="micro-xs text-champagne/80">Styling Preference</span>
                  <p className="flex items-center gap-2 font-medium text-champagne">
                    <Sparkles className="h-3.5 w-3.5 text-amber" />
                    {displayPreference}
                  </p>
                </div>
                <div className="mt-2 pt-2 border-t border-hairline/50">
                  <span className="micro-xs text-champagne/80">Account Status</span>
                  <p className="mt-1 inline-flex items-center gap-1.5 rounded bg-amber/15 px-2.5 py-1 text-xs font-medium text-amber">
                    Verified Royal Patron
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === "orders" && (
          <div className="mt-8">
            {!ready || isLoading ? (
              <p className="py-20 text-center font-display text-2xl text-champagne/80">
                Loading your orders…
              </p>
            ) : orders.length === 0 ? (
              <div className="py-20 text-center">
                <p className="font-display text-2xl text-champagne/85">No orders yet</p>
                <p className="mt-2 text-sm text-champagne/80">
                  Your handwoven heirloom pieces and invoices will appear here.
                </p>
                <Button variant="pill" size="pill" className="mt-6" asChild>
                  <Link to="/everyday">Find your first drape →</Link>
                </Button>
              </div>
            ) : (
              <ul className="flex flex-col divide-y divide-hairline border-y border-hairline">
                {orders.map((o) => {
                  const eligibility = getReturnEligibility(o);
                  const canCancel = o.order_status === "processing";
                  const canReturn = o.order_status === "delivered" && eligibility.eligible;

                  return (
                    <li key={o.id}>
                      <Link
                        to="/order/$id"
                        params={{ id: o.id }}
                        className="flex flex-wrap items-center gap-5 py-5 transition-colors hover:bg-champagne/5"
                      >
                        <div className="flex -space-x-3">
                          {o.order_items
                            .slice(0, 3)
                            .map((it) =>
                              it.product_image ? (
                                <img
                                  key={it.id}
                                  src={it.product_image}
                                  alt={it.product_title || "Saree item"}
                                  className="h-16 w-12 border border-espresso object-cover"
                                />
                              ) : null,
                            )}
                        </div>
                        <div className="flex min-w-[180px] flex-1 flex-col">
                          <span className="font-display text-xl text-champagne">
                            {o.order_number}
                          </span>
                          <span className="text-xs text-champagne/80">
                            {new Date(o.created_at).toLocaleDateString("en-IN", {
                              day: "numeric",
                              month: "short",
                              year: "numeric",
                            })}{" "}
                            · {o.order_items.reduce((s, i) => s + i.quantity, 0)} saree(s)
                          </span>
                        </div>
                        <div className="flex flex-col items-end gap-1.5">
                          <span className="text-sm text-ivory">{formatINR(o.total_amount)}</span>
                          <span
                            className={
                              "micro-xs " +
                              (o.order_status === "cancelled"
                                ? "text-amber font-medium"
                                : "text-champagne/85")
                            }
                          >
                            {ORDER_STATUS_LABEL[o.order_status]} ·{" "}
                            {PAYMENT_STATUS_LABEL[o.payment_status]}
                          </span>
                          {/* Quick action triggers */}
                          <div className="flex items-center gap-2 mt-1">
                            {canCancel && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.preventDefault();
                                  e.stopPropagation();
                                  setSelectedOrderForCancel(o);
                                  setCancelOpen(true);
                                }}
                                className="inline-flex items-center gap-1 border border-amber/40 px-2 py-0.5 text-[11px] text-amber hover:bg-amber/10 transition-colors"
                              >
                                <XCircle className="h-3 w-3" /> Cancel
                              </button>
                            )}
                            {canReturn && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.preventDefault();
                                  e.stopPropagation();
                                  setSelectedOrderForReturn(o);
                                  setReturnOpen(true);
                                }}
                                className="inline-flex items-center gap-1 border border-champagne/40 px-2 py-0.5 text-[11px] text-champagne hover:bg-champagne/10 transition-colors"
                              >
                                <RotateCcw className="h-3 w-3 text-amber" /> Return (
                                {eligibility.daysRemaining}d)
                              </button>
                            )}
                          </div>
                        </div>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        )}

        {activeTab === "wishlist" && (
          <div className="mt-8">
            {savedSarees.length === 0 ? (
              <div className="py-20 text-center">
                <Heart className="mx-auto h-8 w-8 text-amber/60 stroke-[1.25]" />
                <p className="mt-4 font-display text-2xl text-champagne/75">
                  Your Saved Wardrobe is Empty
                </p>
                <p className="mx-auto mt-2 max-w-md text-sm text-champagne/50">
                  Explore our handloom drapes and tap the heart icon on any saree to curate your
                  personal heirloom collection.
                </p>
                <Button variant="pill" size="pill" className="mt-6" asChild>
                  <Link to="/everyday">Discover Handloom Sarees →</Link>
                </Button>
              </div>
            ) : (
              <div>
                <div className="mb-6 flex items-center justify-between">
                  <p className="micro-xs text-champagne/70">
                    {savedSarees.length} Handloom {savedSarees.length === 1 ? "Drape" : "Drapes"}{" "}
                    Curated
                  </p>
                </div>
                <div className="grid gap-5 md:gap-7 grid-cols-2 lg:grid-cols-3">
                  {savedSarees.map((p, i) => (
                    <ProductCard key={p.id} product={p} index={i} />
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Edit Profile Dialog */}
        <Dialog open={editOpen} onOpenChange={setEditOpen}>
          <DialogContent className="border-hairline bg-espresso text-champagne sm:max-w-lg">
            <DialogHeader>
              <DialogTitle className="font-display text-2xl text-champagne">
                Edit Profile &amp; Preferences
              </DialogTitle>
            </DialogHeader>

            <form onSubmit={handleSaveProfile} className="mt-4 flex flex-col gap-4">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="edit-name" className="micro text-champagne/80">
                  Full Name
                </label>
                <Input
                  id="edit-name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Full name"
                  required
                  className="rounded-none border-hairline bg-transparent"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="edit-phone" className="micro text-champagne/80">
                    Mobile Number
                  </label>
                  <Input
                    id="edit-phone"
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 98765 43210"
                    className="rounded-none border-hairline bg-transparent"
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="edit-age" className="micro text-champagne/80">
                    Age (Years)
                  </label>
                  <Input
                    id="edit-age"
                    type="number"
                    min="16"
                    max="105"
                    value={age}
                    onChange={(e) => setAge(e.target.value)}
                    placeholder="e.g. 28"
                    className="rounded-none border-hairline bg-transparent"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="edit-city" className="micro text-champagne/80">
                    City / Town
                  </label>
                  <Input
                    id="edit-city"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="e.g. Bengaluru"
                    className="rounded-none border-hairline bg-transparent"
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="edit-state" className="micro text-champagne/80">
                    State
                  </label>
                  <select
                    id="edit-state"
                    value={state}
                    onChange={(e) => setState(e.target.value)}
                    className="h-10 rounded-none border border-hairline bg-espresso px-3 text-sm text-champagne focus:border-amber focus:outline-none"
                  >
                    {INDIAN_STATES.map((st) => (
                      <option key={st} value={st} className="bg-espresso text-champagne">
                        {st}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="edit-pincode" className="micro text-champagne/80">
                    PIN Code
                  </label>
                  <Input
                    id="edit-pincode"
                    maxLength={6}
                    pattern="[0-9]{6}"
                    value={pincode}
                    onChange={(e) => setPincode(e.target.value)}
                    placeholder="e.g. 560001"
                    className="rounded-none border-hairline bg-transparent"
                  />
                </div>
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="edit-preference" className="micro text-champagne/80">
                  Wardrobe Preference
                </label>
                <select
                  id="edit-preference"
                  value={preference}
                  onChange={(e) => setPreference(e.target.value)}
                  className="h-10 rounded-none border border-hairline bg-espresso px-3 text-sm text-champagne focus:border-amber focus:outline-none"
                >
                  <option value="everyday" className="bg-espresso text-champagne">
                    Everyday Handlooms &amp; Cottons
                  </option>
                  <option value="royal" className="bg-espresso text-champagne">
                    Royal Bridal &amp; Heirloom Silk
                  </option>
                  <option value="gifting" className="bg-espresso text-champagne">
                    Occasions &amp; Gifting
                  </option>
                  <option value="all" className="bg-espresso text-champagne">
                    Explore All Collections
                  </option>
                </select>
              </div>

              <DialogFooter className="mt-4">
                <Button
                  type="button"
                  variant="hairline"
                  size="sm"
                  onClick={() => setEditOpen(false)}
                >
                  Cancel
                </Button>
                <Button type="submit" variant="gold" size="sm" disabled={saving}>
                  {saving ? "Saving…" : "Save Changes"}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>

        {/* Order Action Dialogs */}
        {selectedOrderForCancel && (
          <CancelOrderDialog
            open={cancelOpen}
            onOpenChange={setCancelOpen}
            order={selectedOrderForCancel}
            onSuccess={async () => {
              await qc.invalidateQueries({ queryKey: ["my-orders", user?.id] });
            }}
          />
        )}
        {selectedOrderForReturn && (
          <ReturnOrderDialog
            open={returnOpen}
            onOpenChange={setReturnOpen}
            order={selectedOrderForReturn}
            onSuccess={async () => {
              await qc.invalidateQueries({ queryKey: ["my-orders", user?.id] });
            }}
          />
        )}
      </div>
    </PageShell>
  );
}
