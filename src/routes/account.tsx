import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import {
  Calendar,
  Check,
  Edit3,
  Heart,
  MapPin,
  Package,
  Phone,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
  Truck,
  User,
  XCircle,
} from "lucide-react";
import { PageShell } from "@/components/site/PageShell";
import { SareeImage } from "@/components/site/SareeImage";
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
import {
  ADDRESS_LABEL_PRESETS,
  COUNTRIES,
  formatAddressSummary,
  getDefaultAddress,
  INDIAN_STATES,
  loadSavedAddresses,
  persistSavedAddresses,
  removeSavedAddress,
  setDefaultSavedAddress,
  upsertSavedAddress,
  type SavedAddress,
} from "@/lib/addresses";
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
import { formatINR, isValidIndianPincode } from "@/lib/pricing";
import { supabase } from "@/integrations/supabase/client";
import { CancelOrderDialog } from "@/components/site/CancelOrderDialog";
import { ReturnOrderDialog } from "@/components/site/ReturnOrderDialog";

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

  // Saved delivery locations state
  const [savedAddresses, setSavedAddresses] = useState<SavedAddress[]>([]);
  const [addrDialogOpen, setAddrDialogOpen] = useState(false);
  const [editingAddrId, setEditingAddrId] = useState<string | null>(null);
  const [addrLabel, setAddrLabel] = useState("Home");
  const [addrName, setAddrName] = useState("");
  const [addrPhone, setAddrPhone] = useState("");
  const [addrCountry, setAddrCountry] = useState("IN");
  const [addrLine1, setAddrLine1] = useState("");
  const [addrLine2, setAddrLine2] = useState("");
  const [addrCity, setAddrCity] = useState("");
  const [addrState, setAddrState] = useState("Karnataka");
  const [addrPincode, setAddrPincode] = useState("");
  const [addrDefault, setAddrDefault] = useState(false);
  const [addrSaving, setAddrSaving] = useState(false);

  useEffect(() => {
    setSavedAddresses(loadSavedAddresses(user));
  }, [user]);

  const openNewAddressDialog = () => {
    setEditingAddrId(null);
    setAddrLabel(savedAddresses.length === 0 ? "Home" : "Office");
    setAddrName(fullName || String(meta["full_name"] ?? ""));
    setAddrPhone(phone || String(meta["phone"] ?? ""));
    setAddrCountry("IN");
    setAddrLine1("");
    setAddrLine2("");
    setAddrCity(city || String(meta["city"] ?? ""));
    setAddrState(state || String(meta["state"] ?? "Karnataka"));
    setAddrPincode(pincode || String(meta["pincode"] ?? ""));
    setAddrDefault(savedAddresses.length === 0);
    setAddrDialogOpen(true);
  };

  const openEditAddressDialog = (loc: SavedAddress) => {
    setEditingAddrId(loc.id);
    setAddrLabel(loc.label);
    setAddrName(loc.recipientName);
    setAddrPhone(loc.phone);
    setAddrCountry(loc.country || "IN");
    setAddrLine1(loc.line1);
    setAddrLine2(loc.line2 ?? "");
    setAddrCity(loc.city);
    setAddrState(loc.state);
    setAddrPincode(loc.pincode);
    setAddrDefault(Boolean(loc.isDefault));
    setAddrDialogOpen(true);
  };

  const handleSaveAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.id) return;
    if (addrCountry === "IN" && !isValidIndianPincode(addrPincode.trim())) {
      toast.error("Please enter a valid 6-digit Indian PIN code.");
      return;
    }
    setAddrSaving(true);
    try {
      const next = upsertSavedAddress(savedAddresses, {
        id: editingAddrId ?? undefined,
        label: addrLabel,
        recipientName: addrName,
        phone: addrPhone,
        country: addrCountry,
        line1: addrLine1,
        line2: addrLine2,
        city: addrCity,
        state: addrState,
        pincode: addrPincode,
        isDefault: addrDefault,
      });
      const persisted = await persistSavedAddresses(user.id, next);
      setSavedAddresses(persisted);
      toast.success(editingAddrId ? "Delivery location updated." : "New location saved.");
      setAddrDialogOpen(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save location.");
    } finally {
      setAddrSaving(false);
    }
  };

  const handleDeleteAddress = async (id: string) => {
    if (!user?.id) return;
    const next = removeSavedAddress(savedAddresses, id);
    const persisted = await persistSavedAddresses(user.id, next);
    setSavedAddresses(persisted);
    toast.success("Location removed.");
  };

  const handleMakeDefault = async (id: string) => {
    if (!user?.id) return;
    const next = setDefaultSavedAddress(savedAddresses, id);
    const persisted = await persistSavedAddresses(user.id, next);
    setSavedAddresses(persisted);
    toast.success("Default delivery location updated.");
  };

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

  const defaultLocation = getDefaultAddress(savedAddresses);
  const displayName = fullName || String(meta["full_name"] ?? "") || "Royal Patron";
  const displayPhone = phone || String(meta["phone"] ?? "") || "Not specified";
  const displayAge = age || (meta["age"] ? `${meta["age"]} years` : "Not specified");
  const displayLocation =
    (defaultLocation && formatAddressSummary(defaultLocation)) ||
    [city || meta["city"], state || meta["state"], pincode || meta["pincode"]]
      .filter(Boolean)
      .join(", ") ||
    "Not specified";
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
              "flex min-h-11 items-center gap-2 border-b-2 pb-3 font-sans text-sm tracking-wider uppercase transition-colors " +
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
              "flex min-h-11 items-center gap-2 border-b-2 pb-3 font-sans text-sm tracking-wider uppercase transition-colors " +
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
              "flex min-h-11 items-center gap-2 border-b-2 pb-3 font-sans text-sm tracking-wider uppercase transition-colors " +
              (activeTab === "profile"
                ? "border-amber text-champagne font-medium"
                : "border-transparent text-champagne/80 hover:text-champagne")
            }
          >
            <User className="h-4 w-4" />
            Profile &amp; Saved Locations
          </button>
        </div>

        {activeTab === "profile" && (
          <div className="mt-8 flex flex-col gap-6">
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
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
                  <div className="mt-2 border-t border-hairline/50 pt-2">
                    <span className="micro-xs text-champagne/80">Account Status</span>
                    <p className="mt-1 inline-flex items-center gap-1.5 rounded border border-amber/45 bg-espresso-deep/85 px-2.5 py-1 text-xs font-medium text-amber">
                      Verified Royal Patron
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <div className="border border-hairline bg-espresso/40 p-6">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-hairline pb-4">
                <div>
                  <h3 className="font-display text-2xl text-champagne">Saved Delivery Locations</h3>
                  <p className="mt-1 text-xs text-champagne/80">
                    Add home, workplace, or gifting addresses and switch between them at checkout.
                  </p>
                </div>
                <Button
                  type="button"
                  variant="gold"
                  size="sm"
                  onClick={openNewAddressDialog}
                  className="gap-2"
                >
                  <Plus className="h-4 w-4" />
                  Add New Location
                </Button>
              </div>

              {savedAddresses.length === 0 ? (
                <div className="py-10 text-center">
                  <MapPin className="mx-auto h-7 w-7 text-amber/70" />
                  <p className="mt-3 font-display text-xl text-champagne">
                    No saved delivery locations yet
                  </p>
                  <p className="mt-1 text-xs text-champagne/80">
                    Save multiple addresses for faster one-click selection when ordering sarees.
                  </p>
                </div>
              ) : (
                <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
                  {savedAddresses.map((loc) => (
                    <div
                      key={loc.id}
                      className={
                        "flex flex-col justify-between gap-4 border p-4 " +
                        (loc.isDefault
                          ? "border-amber/60 bg-espresso-deep/65"
                          : "border-hairline bg-espresso-deep/35")
                      }
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-display text-xl text-champagne">{loc.label}</span>
                          {loc.isDefault && (
                            <span className="rounded bg-amber px-2 py-0.5 font-sans text-xs font-semibold uppercase tracking-wider text-espresso-deep">
                              Default
                            </span>
                          )}
                        </div>
                        {loc.recipientName && (
                          <p className="mt-2 text-sm font-medium text-ivory">{loc.recipientName}</p>
                        )}
                        <p className="mt-1 text-xs leading-relaxed text-champagne/85">
                          {formatAddressSummary(loc)}
                        </p>
                        {loc.phone && (
                          <p className="mt-1 text-xs text-champagne/80">Phone: {loc.phone}</p>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-2 border-t border-hairline/50 pt-3">
                        {!loc.isDefault && (
                          <Button
                            type="button"
                            variant="hairline"
                            size="sm"
                            onClick={() => void handleMakeDefault(loc.id)}
                          >
                            <Check className="h-3.5 w-3.5 text-amber" />
                            Set Default
                          </Button>
                        )}
                        <Button
                          type="button"
                          variant="hairline"
                          size="sm"
                          onClick={() => openEditAddressDialog(loc)}
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                          Edit
                        </Button>
                        <Button
                          type="button"
                          variant="hairline"
                          size="sm"
                          onClick={() => void handleDeleteAddress(loc.id)}
                          aria-label={`Delete ${loc.label}`}
                        >
                          <Trash2 className="h-3.5 w-3.5 text-amber" />
                          Delete
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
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
                    <li
                      key={o.id}
                      className="flex flex-wrap items-center justify-between gap-5 py-5"
                    >
                      <Link
                        to="/order/$id"
                        params={{ id: o.id }}
                        className="flex min-w-0 flex-1 flex-wrap items-center gap-5 transition-colors hover:opacity-90"
                      >
                        <div className="flex -space-x-3">
                          {o.order_items
                            .slice(0, 3)
                            .map((it) =>
                              it.product_image ? (
                                <SareeImage
                                  key={it.id}
                                  src={it.product_image}
                                  alt={it.product_title || "Saree item"}
                                  sizes="48px"
                                  width={1024}
                                  height={1280}
                                  loading="lazy"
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
                      </Link>
                      <div className="flex flex-col items-end gap-2">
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
                        <div className="mt-1 flex flex-wrap items-center justify-end gap-2">
                          <Button variant="hairline" size="sm" asChild>
                            <Link to="/order/$id" params={{ id: o.id }}>
                              <Truck className="h-3.5 w-3.5 text-amber" />
                              Track Order
                            </Link>
                          </Button>
                          {canCancel && (
                            <Button
                              type="button"
                              variant="hairline"
                              size="sm"
                              onClick={() => {
                                setSelectedOrderForCancel(o);
                                setCancelOpen(true);
                              }}
                              className="border-amber/40 text-amber hover:bg-amber/10"
                            >
                              <XCircle className="h-3.5 w-3.5" /> Cancel
                            </Button>
                          )}
                          {canReturn && (
                            <Button
                              type="button"
                              variant="hairline"
                              size="sm"
                              onClick={() => {
                                setSelectedOrderForReturn(o);
                                setReturnOpen(true);
                              }}
                            >
                              <RotateCcw className="h-3.5 w-3.5 text-amber" /> Exchange (
                              {eligibility.hoursRemaining}h left)
                            </Button>
                          )}
                        </div>
                      </div>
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

            <form method="post" onSubmit={handleSaveProfile} className="mt-4 flex flex-col gap-4">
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

        {/* Add / Edit Saved Location Dialog */}
        <Dialog open={addrDialogOpen} onOpenChange={setAddrDialogOpen}>
          <DialogContent className="border-hairline bg-espresso text-champagne sm:max-w-lg">
            <DialogHeader>
              <DialogTitle className="font-display text-2xl text-champagne">
                {editingAddrId ? "Edit Delivery Location" : "Add New Delivery Location"}
              </DialogTitle>
            </DialogHeader>
            <form method="post" onSubmit={handleSaveAddress} className="mt-2 flex flex-col gap-3.5">
              <div>
                <p className="micro-xs mb-2 text-champagne/85">Location Label</p>
                <div className="flex flex-wrap gap-2">
                  {ADDRESS_LABEL_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setAddrLabel(preset)}
                      className={
                        "micro-xs min-h-11 border px-3 py-2 transition-colors " +
                        (addrLabel === preset
                          ? "border-amber bg-amber text-espresso-deep font-semibold"
                          : "border-hairline text-champagne/85 hover:border-champagne/60")
                      }
                    >
                      {preset}
                    </button>
                  ))}
                </div>
                <Input
                  value={addrLabel}
                  onChange={(e) => setAddrLabel(e.target.value)}
                  placeholder="Custom label (e.g. Home, Sister's House)"
                  required
                  aria-label="Location label"
                  className="mt-2 rounded-none border-hairline bg-transparent"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Input
                  value={addrName}
                  onChange={(e) => setAddrName(e.target.value)}
                  placeholder="Recipient full name"
                  required
                  aria-label="Recipient name"
                  className="rounded-none border-hairline bg-transparent"
                />
                <Input
                  type="tel"
                  inputMode="tel"
                  value={addrPhone}
                  onChange={(e) => setAddrPhone(e.target.value)}
                  placeholder="Phone (e.g. +91 98765 43210)"
                  required
                  aria-label="Recipient phone"
                  className="rounded-none border-hairline bg-transparent"
                />
              </div>

              <select
                value={addrCountry}
                onChange={(e) => setAddrCountry(e.target.value)}
                aria-label="Country"
                className="min-h-11 rounded-none border border-hairline bg-espresso px-3 text-sm text-champagne focus:border-amber focus:outline-none"
              >
                {COUNTRIES.map(([c, n]) => (
                  <option key={c} value={c} className="bg-espresso text-champagne">
                    {n}
                  </option>
                ))}
              </select>

              <Input
                value={addrLine1}
                onChange={(e) => setAddrLine1(e.target.value)}
                placeholder="House / Flat / Street address"
                required
                minLength={3}
                aria-label="Address line 1"
                className="rounded-none border-hairline bg-transparent"
              />
              <Input
                value={addrLine2}
                onChange={(e) => setAddrLine2(e.target.value)}
                placeholder="Apartment, area, landmark (optional)"
                aria-label="Address line 2"
                className="rounded-none border-hairline bg-transparent"
              />

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <Input
                  value={addrCity}
                  onChange={(e) => setAddrCity(e.target.value)}
                  placeholder="City"
                  required
                  aria-label="City"
                  className="rounded-none border-hairline bg-transparent"
                />
                <Input
                  value={addrState}
                  onChange={(e) => setAddrState(e.target.value)}
                  placeholder="State"
                  required
                  aria-label="State"
                  className="rounded-none border-hairline bg-transparent"
                />
                <Input
                  value={addrPincode}
                  onChange={(e) => setAddrPincode(e.target.value)}
                  placeholder={addrCountry === "IN" ? "6-digit PIN" : "Postal code"}
                  inputMode={addrCountry === "IN" ? "numeric" : "text"}
                  maxLength={12}
                  required
                  aria-label="PIN code"
                  className="rounded-none border-hairline bg-transparent"
                />
              </div>

              <label className="flex min-h-11 cursor-pointer items-center gap-2.5 text-sm text-champagne/90">
                <input
                  type="checkbox"
                  checked={addrDefault}
                  onChange={(e) => setAddrDefault(e.target.checked)}
                  className="h-4 w-4 accent-[var(--amber)]"
                />
                Set as my default delivery location
              </label>

              <DialogFooter className="mt-2">
                <Button
                  type="button"
                  variant="hairline"
                  size="sm"
                  onClick={() => setAddrDialogOpen(false)}
                >
                  Cancel
                </Button>
                <Button type="submit" variant="gold" size="sm" disabled={addrSaving}>
                  {addrSaving ? "Saving…" : editingAddrId ? "Update Location" : "Save Location"}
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
