import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import {
  Banknote,
  BookmarkPlus,
  CheckSquare,
  CreditCard,
  Landmark,
  Lock,
  MapPin,
  Plus,
  ShieldCheck,
  Smartphone,
  Square,
  Wallet,
} from "lucide-react";
import { PageShell } from "@/components/site/PageShell";
import { SareeImage } from "@/components/site/SareeImage";
import { useRequireAuth } from "@/components/site/useRequireAuth";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  ADDRESS_LABEL_PRESETS,
  COUNTRIES,
  formatAddressSummary,
  getDefaultAddress,
  loadSavedAddresses,
  persistSavedAddresses,
  upsertSavedAddress,
  type SavedAddress,
} from "@/lib/addresses";
import { useCart } from "@/lib/cart";
import { useCoupon } from "@/lib/coupon";
import { productsQuery } from "@/lib/products";
import { supabase } from "@/integrations/supabase/client";
import {
  codAllowed,
  COD_MAX_TOTAL,
  formatINR,
  isValidIndianPincode,
  priceBreakdown,
} from "@/lib/pricing";
import { formatOrderActionError, withSessionRefresh } from "@/lib/orders";
import {
  abandonUnpaidCheckout,
  confirmPayment,
  createVerifiedOrder,
  getPaymentOptions,
} from "@/lib/orders.functions";
import { openRazorpay } from "@/lib/razorpay";
import type { PaymentMethod, ShippingAddress } from "@/lib/types";

export const Route = createFileRoute("/checkout")({
  head: () => ({
    meta: [
      { title: "Checkout | Rivaaz (रिवाज़)" },
      {
        name: "description",
        content:
          "Securely complete your Rivaaz order with UPI, cards, net banking, wallets or Cash on Delivery.",
      },
      { property: "og:title", content: "Checkout | Rivaaz (रिवाज़)" },
      { property: "og:description", content: "Secure checkout for handloom and heirloom sarees." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: CheckoutPage,
});

const METHODS: { id: PaymentMethod; label: string; note: string; icon: typeof Smartphone }[] = [
  { id: "upi", label: "UPI", note: "GPay, PhonePe, Paytm, BHIM, UPI ID or QR", icon: Smartphone },
  {
    id: "card",
    label: "Credit & Debit cards",
    note: "Visa, Mastercard, RuPay, Amex",
    icon: CreditCard,
  },
  { id: "netbanking", label: "Net banking", note: "All major Indian banks", icon: Landmark },
  {
    id: "wallet",
    label: "Wallets, EMI & Pay Later",
    note: "Ideal for Royal Couture pieces",
    icon: Wallet,
  },
  {
    id: "cod",
    label: "Cash on Delivery",
    note: `India only, orders up to ${formatINR(COD_MAX_TOTAL)}`,
    icon: Banknote,
  },
];

const field =
  "h-11 rounded-none border-hairline bg-transparent text-champagne placeholder:text-champagne/70";

function CheckoutPage() {
  const { user, ready } = useRequireAuth("/checkout");
  const navigate = useNavigate();
  const { lines, clear } = useCart();
  const { coupon, apply: applyCoupon, clear: clearCoupon, error: couponError } = useCoupon();
  const [checkoutCouponCode, setCheckoutCouponCode] = useState("");
  const { data: products = [], isLoading } = useQuery(productsQuery());
  const { data: payOpts } = useQuery({
    queryKey: ["payment-options"],
    queryFn: () => getPaymentOptions(),
  });
  const online = payOpts?.online ?? true;

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [addr, setAddr] = useState<ShippingAddress>({
    line1: "",
    line2: "",
    city: "",
    state: "",
    pincode: "",
    country: "IN",
  });
  const [method, setMethod] = useState<PaymentMethod>("upi");
  const [busy, setBusy] = useState(false);
  const [touched, setTouched] = useState(false);
  const [policyDialogOpen, setPolicyDialogOpen] = useState(false);
  const [policyAgreed, setPolicyAgreed] = useState(false);

  const [savedAddresses, setSavedAddresses] = useState<SavedAddress[]>([]);
  const [selectedAddrId, setSelectedAddrId] = useState<string | null>(null);
  const [saveLocation, setSaveLocation] = useState(true);
  const [locationLabel, setLocationLabel] = useState("Home");
  const [savingLoc, setSavingLoc] = useState(false);

  function applySavedAddress(loc: SavedAddress) {
    setSelectedAddrId(loc.id);
    setLocationLabel(loc.label);
    if (loc.recipientName) setName(loc.recipientName);
    if (loc.phone) setPhone(loc.phone);
    setAddr({
      line1: loc.line1,
      line2: loc.line2 ?? "",
      city: loc.city,
      state: loc.state,
      pincode: loc.pincode,
      country: loc.country || "IN",
    });
  }

  function startNewLocation() {
    setSelectedAddrId(null);
    setLocationLabel(savedAddresses.length === 0 ? "Home" : "Office");
    setSaveLocation(true);
    setAddr({
      line1: "",
      line2: "",
      city: "",
      state: "",
      pincode: "",
      country: "IN",
    });
  }

  // Prefill from saved address book first, then fall back to the most recent order or profile.
  useEffect(() => {
    if (!user) return;
    setEmail((e) => e || user.email || "");
    const saved = loadSavedAddresses(user);
    setSavedAddresses(saved);
    const defaultSaved = getDefaultAddress(saved);
    if (defaultSaved) {
      setSelectedAddrId((cur) => cur ?? defaultSaved.id);
      setLocationLabel(defaultSaved.label);
      if (defaultSaved.recipientName) setName((n) => n || defaultSaved.recipientName);
      if (defaultSaved.phone) setPhone((p) => p || defaultSaved.phone);
      setAddr((a) =>
        a.line1
          ? a
          : {
              line1: defaultSaved.line1,
              line2: defaultSaved.line2 ?? "",
              city: defaultSaved.city,
              state: defaultSaved.state,
              pincode: defaultSaved.pincode,
              country: defaultSaved.country || "IN",
            },
      );
      return;
    }

    supabase
      .from("orders")
      .select("customer_name, customer_phone, shipping_address")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle()
      .then(({ data }) => {
        if (!data) {
          const meta = (user.user_metadata ?? {}) as Record<string, unknown>;
          if (meta["full_name"]) setName((n) => n || String(meta["full_name"]));
          if (meta["phone"]) setPhone((v) => v || String(meta["phone"]));
          setAddr((a) => ({
            ...a,
            city: a.city || (typeof meta["city"] === "string" ? meta["city"] : ""),
            state: a.state || (typeof meta["state"] === "string" ? meta["state"] : ""),
            pincode: a.pincode || (typeof meta["pincode"] === "string" ? meta["pincode"] : ""),
          }));

          supabase
            .from("profiles")
            .select("full_name, phone")
            .eq("id", user.id)
            .maybeSingle()
            .then(({ data: p }) => {
              if (p) {
                setName((n) => n || p.full_name || "");
                setPhone((v) => v || p.phone || "");
              }
            });
          return;
        }
        setName((n) => n || data.customer_name);
        setPhone((v) => v || data.customer_phone);
        setAddr((a) =>
          a.line1 ? a : { ...a, ...(data.shipping_address as unknown as ShippingAddress) },
        );
      });
  }, [user]);

  const items = useMemo(
    () =>
      lines
        .map((l) => ({ line: l, product: products.find((p) => p.id === l.product_id) }))
        .filter(
          (x): x is { line: typeof x.line; product: NonNullable<typeof x.product> } => !!x.product,
        ),
    [lines, products],
  );
  const breakdown = priceBreakdown({
    lines: items.map((i) => ({ price: i.product.price_inr, quantity: i.line.quantity })),
    coupon,
    country: addr.country,
  });
  const cod = codAllowed({
    total: breakdown.total,
    country: addr.country,
    allItemsCod: items.every((i) => i.product.cod_available),
  });

  const upiExceedsCap = breakdown.total > 100000;

  useEffect(() => {
    if (method === "cod" && !cod) {
      setMethod(online ? (upiExceedsCap ? "card" : "upi") : "cod");
    } else if (method === "upi" && upiExceedsCap && online) {
      setMethod("card");
    }
    if (method !== "cod" && !online && cod) setMethod("cod");
  }, [cod, online, method, upiExceedsCap]);

  const pinOk = addr.country !== "IN" || isValidIndianPincode(addr.pincode);
  const phoneOk = /^\+?[0-9 ]{8,16}$/.test(phone.trim());
  const methodOk = method === "cod" ? cod : online && !(method === "upi" && upiExceedsCap);
  const stockIssue = items.some((i) => i.product.stock_count < i.line.quantity);

  const set =
    (k: keyof ShippingAddress) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
      setAddr((a) => ({ ...a, [k]: e.target.value }));

  async function saveCurrentLocation(notify = true) {
    if (!user?.id || !addr.line1.trim() || !addr.city.trim() || !pinOk) {
      if (notify) toast.error("Fill in street, city, state and valid PIN before saving.");
      return;
    }
    setSavingLoc(true);
    try {
      const next = upsertSavedAddress(savedAddresses, {
        id: selectedAddrId ?? undefined,
        label: locationLabel || "Home",
        recipientName: name,
        phone,
        ...addr,
        isDefault:
          savedAddresses.length === 0 || selectedAddrId === getDefaultAddress(savedAddresses)?.id,
      });
      const persisted = await persistSavedAddresses(user.id, next);
      setSavedAddresses(persisted);
      const savedEntry =
        persisted.find((a) => a.id === selectedAddrId) ?? persisted[persisted.length - 1] ?? null;
      if (savedEntry) setSelectedAddrId(savedEntry.id);
      if (notify) toast.success(`Saved "${locationLabel || "Home"}" to your locations.`);
    } finally {
      setSavingLoc(false);
    }
  }

  async function placeOrder(e: React.FormEvent) {
    e.preventDefault();
    setTouched(true);
    if (stockIssue || items.length === 0) return;
    if (name.trim().length < 2) {
      toast.error("Please enter your full name.");
      return;
    }
    if (!phoneOk) {
      toast.error("Please enter a valid phone number.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      toast.error("Please enter a valid email address.");
      return;
    }
    if (
      addr.line1.trim().length < 3 ||
      addr.city.trim().length < 2 ||
      addr.state.trim().length < 2
    ) {
      toast.error("Please complete your street, city, and state.");
      return;
    }
    if (!pinOk) {
      toast.error("Please enter a valid PIN / postal code.");
      return;
    }
    if (!methodOk) return;
    setPolicyAgreed(false);
    setPolicyDialogOpen(true);
  }

  async function confirmAndSubmitOrder() {
    if (!policyAgreed || busy) return;
    setPolicyDialogOpen(false);
    if (saveLocation && user?.id) {
      await saveCurrentLocation(false);
    }
    setBusy(true);
    try {
      const res = await withSessionRefresh(() =>
        createVerifiedOrder({
          data: {
            items: items.map((i) => ({ product_id: i.product.id, quantity: i.line.quantity })),
            customer: { name, phone, email },
            shipping: addr,
            payment_method: method,
            coupon: coupon?.code ?? "",
            policy_accepted: true,
          },
        }),
      );
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      if (res.razorpay) {
        let outcome: { status: "submitted" | "dismissed" | "failed"; errorMessage?: string } = {
          status: "submitted",
        };
        if (res.isTest) {
          toast.success("Payment simulated successfully! Creating your order…");
          await new Promise((r) => setTimeout(r, 600));
        } else {
          outcome = await openRazorpay(res.razorpay, (msg) => toast.error(msg));
        }
        const v = await withSessionRefresh(() =>
          confirmPayment({ data: { order_id: res.orderId } }),
        );
        if (!v.paid) {
          const aborted = await withSessionRefresh(() =>
            abandonUnpaidCheckout({ data: { order_id: res.orderId } }),
          ).catch(() => ({ ok: false as const, paid: false }));
          if (aborted.paid) {
            clear();
            navigate({ to: "/order/$id", params: { id: res.orderId }, search: { placed: true } });
            return;
          }
          toast.error(
            outcome.status === "failed"
              ? `${outcome.errorMessage || "Payment failed."} No order was placed — please try again.`
              : "Payment was not completed. No order was placed, and your bag is still intact.",
          );
          return;
        }
      }
      clear();
      navigate({ to: "/order/$id", params: { id: res.orderId }, search: { placed: true } });
    } catch (err) {
      console.error("Order placement exception:", err);
      toast.error(
        formatOrderActionError(err, "Something went wrong placing your order. Please try again."),
      );
    } finally {
      setBusy(false);
    }
  }

  if (!ready || isLoading) {
    return (
      <PageShell>
        <p className="py-40 text-center font-display text-2xl text-champagne/80">
          Preparing your checkout…
        </p>
      </PageShell>
    );
  }

  if (items.length === 0) {
    return (
      <PageShell>
        <div className="mx-auto max-w-xl px-5 py-32 text-center">
          <h1 className="display-title text-5xl text-champagne">Your bag is empty</h1>
          <p className="mt-4 text-sm text-champagne/80">Add a saree to your bag to check out.</p>
          <Button variant="pill" size="pill" className="mt-8" asChild>
            <Link to="/everyday">Explore sarees →</Link>
          </Button>
        </div>
      </PageShell>
    );
  }

  return (
    <PageShell>
      <form
        method="post"
        onSubmit={placeOrder}
        className="mx-auto grid max-w-[1200px] gap-12 px-5 py-16 md:px-10 lg:grid-cols-[1fr_400px]"
        noValidate
      >
        <div className="flex flex-col gap-12">
          <div>
            <Link
              to="/everyday"
              className="micro-xs mb-4 inline-flex min-h-11 items-center text-champagne/85 hover:text-champagne"
            >
              ← Continue shopping
            </Link>
            <p className="micro-xs text-champagne/80">Secure checkout</p>
            <h1 className="display-title mt-3 text-5xl text-champagne md:text-6xl">Checkout</h1>
          </div>

          <section aria-labelledby="contact-h" className="flex flex-col gap-4">
            <h2 id="contact-h" className="font-display text-2xl text-champagne">
              Contact
            </h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <Input
                className={field}
                placeholder="Full name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                minLength={2}
                maxLength={120}
                aria-label="Full name"
                autoComplete="name"
              />
              <Input
                className={field}
                type="tel"
                inputMode="tel"
                placeholder="Phone (e.g. +91 98765 43210)"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                required
                aria-label="Phone"
                autoComplete="tel"
                aria-invalid={touched && !phoneOk}
              />
              <Input
                className={field + " sm:col-span-2"}
                type="email"
                placeholder="Email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                aria-label="Email"
                autoComplete="email"
              />
            </div>
            {touched && !phoneOk && (
              <p className="text-xs text-amber">Enter a valid phone number.</p>
            )}
          </section>

          <section aria-labelledby="ship-h" className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 id="ship-h" className="font-display text-2xl text-champagne">
                Shipping address
              </h2>
              {savedAddresses.length > 0 && (
                <Button
                  type="button"
                  variant="hairline"
                  size="sm"
                  onClick={startNewLocation}
                  className="gap-1.5"
                >
                  <Plus className="h-3.5 w-3.5 text-amber" />
                  Add New Location
                </Button>
              )}
            </div>

            {savedAddresses.length > 0 && (
              <div className="grid gap-3 sm:grid-cols-2" role="group" aria-label="Saved locations">
                {savedAddresses.map((loc) => {
                  const active = selectedAddrId === loc.id;
                  return (
                    <button
                      key={loc.id}
                      type="button"
                      onClick={() => applySavedAddress(loc)}
                      aria-pressed={active}
                      className={
                        "flex min-h-11 flex-col items-start gap-1 border p-3.5 text-left transition-colors " +
                        (active
                          ? "border-amber bg-espresso-deep/80"
                          : "border-hairline bg-espresso/55 hover:border-champagne/50")
                      }
                    >
                      <div className="flex w-full items-center justify-between gap-2">
                        <span className="flex items-center gap-1.5 font-display text-lg text-champagne">
                          <MapPin className="h-3.5 w-3.5 text-amber" />
                          {loc.label}
                        </span>
                        {loc.isDefault && (
                          <span className="rounded bg-amber px-2 py-0.5 font-sans text-xs font-semibold uppercase tracking-wider text-espresso-deep">
                            Default
                          </span>
                        )}
                      </div>
                      <span className="text-xs leading-relaxed text-champagne/90">
                        {formatAddressSummary(loc)}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            <div className="grid gap-3 sm:grid-cols-2">
              <select
                value={addr.country}
                onChange={set("country")}
                aria-label="Country"
                className={field + " border px-3 sm:col-span-2"}
              >
                {COUNTRIES.map(([c, n]) => (
                  <option key={c} value={c} className="bg-espresso">
                    {n}
                  </option>
                ))}
              </select>
              <Input
                className={field + " sm:col-span-2"}
                placeholder="House, street"
                value={addr.line1}
                onChange={set("line1")}
                required
                minLength={3}
                aria-label="Address line 1"
                autoComplete="address-line1"
              />
              <Input
                className={field + " sm:col-span-2"}
                placeholder="Apartment, landmark (optional)"
                value={addr.line2}
                onChange={set("line2")}
                aria-label="Address line 2"
                autoComplete="address-line2"
              />
              <Input
                className={field}
                placeholder="City"
                value={addr.city}
                onChange={set("city")}
                required
                aria-label="City"
                autoComplete="address-level2"
              />
              <Input
                className={field}
                placeholder="State"
                value={addr.state}
                onChange={set("state")}
                required
                aria-label="State"
                autoComplete="address-level1"
              />
              <Input
                className={field}
                placeholder={addr.country === "IN" ? "6-digit PIN code" : "Postal code"}
                value={addr.pincode}
                onChange={set("pincode")}
                required
                inputMode={addr.country === "IN" ? "numeric" : "text"}
                maxLength={12}
                aria-label="PIN code"
                aria-invalid={touched && !pinOk}
                autoComplete="postal-code"
              />
            </div>
            {touched && !pinOk && (
              <p className="text-xs text-amber">Enter a valid 6-digit PIN code.</p>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 border border-hairline bg-espresso/40 p-4">
              <div className="flex flex-col gap-2">
                <label className="flex min-h-11 cursor-pointer items-center gap-2.5 text-xs text-champagne/90">
                  <input
                    type="checkbox"
                    checked={saveLocation}
                    onChange={(e) => setSaveLocation(e.target.checked)}
                    className="h-4 w-4 accent-[var(--amber)]"
                  />
                  <span>
                    {selectedAddrId
                      ? "Update this saved location if edited"
                      : "Save this location for future orders"}
                  </span>
                </label>
                {saveLocation && (
                  <div className="flex flex-wrap items-center gap-2">
                    {ADDRESS_LABEL_PRESETS.slice(0, 3).map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setLocationLabel(preset)}
                        className={
                          "micro-xs min-h-11 border px-3 py-1.5 transition-colors " +
                          (locationLabel === preset
                            ? "border-amber bg-amber text-espresso-deep font-semibold"
                            : "border-hairline text-champagne/85 hover:border-champagne/60")
                        }
                      >
                        {preset}
                      </button>
                    ))}
                    <Input
                      value={locationLabel}
                      onChange={(e) => setLocationLabel(e.target.value)}
                      placeholder="Label (e.g. Home)"
                      aria-label="Saved location label"
                      className="h-11 w-40 rounded-none border-hairline bg-transparent text-xs text-champagne placeholder:text-champagne/70"
                    />
                  </div>
                )}
              </div>
              <Button
                type="button"
                variant="hairline"
                size="sm"
                disabled={savingLoc}
                onClick={() => void saveCurrentLocation(true)}
                className="gap-1.5"
              >
                <BookmarkPlus className="h-3.5 w-3.5 text-amber" />
                {savingLoc ? "Saving…" : selectedAddrId ? "Save Changes" : "Save Location"}
              </Button>
            </div>
          </section>

          <section aria-labelledby="pay-h" className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 id="pay-h" className="font-display text-2xl text-champagne">
                Payment Options
              </h2>
              {payOpts?.mode === "test" && (
                <span className="rounded border border-amber/40 bg-amber/10 px-2.5 py-1 text-[11px] font-medium tracking-wider uppercase text-amber">
                  Gateway Test Mode Active
                </span>
              )}
            </div>
            <div className="flex flex-col gap-2" role="radiogroup" aria-label="Payment method">
              {METHODS.map((m) => {
                const upiBlocked = m.id === "upi" && upiExceedsCap;
                const disabled = m.id === "cod" ? !cod : !online || upiBlocked;
                const active = method === m.id;
                return (
                  <label
                    key={m.id}
                    className={
                      "flex cursor-pointer items-center gap-4 border px-4 py-4 transition-colors " +
                      (active
                        ? "border-champagne/70 bg-champagne/5"
                        : "border-hairline hover:border-champagne/40") +
                      (disabled ? " cursor-not-allowed opacity-40" : "")
                    }
                  >
                    <input
                      type="radio"
                      name="method"
                      value={m.id}
                      checked={active}
                      disabled={disabled}
                      onChange={() => setMethod(m.id)}
                      className="accent-[var(--amber)]"
                    />
                    <m.icon className="h-5 w-5 shrink-0 stroke-[1.25] text-champagne" />
                    <span className="flex flex-col">
                      <span className="text-sm text-champagne">{m.label}</span>
                      <span className="text-xs text-champagne/90">
                        {m.id === "cod" && !cod
                          ? "Not available for this order"
                          : upiBlocked
                            ? "UPI single payment limit is ₹1,00,000 — choose Card or Net banking"
                            : m.id !== "cod" && !online
                              ? "Temporarily unavailable"
                              : m.note}
                      </span>
                    </span>
                  </label>
                );
              })}
            </div>
          </section>
        </div>

        <aside className="h-fit border border-hairline surface-espresso p-6 lg:sticky lg:top-8">
          <h2 className="font-display text-2xl text-champagne">Order summary</h2>
          <ul className="mt-5 flex flex-col gap-4">
            {items.map(({ line, product }) => (
              <li key={product.id} className="flex gap-3">
                <SareeImage
                  src={product.images[0]}
                  alt={product.title}
                  sizes="64px"
                  width={1024}
                  height={1280}
                  loading="lazy"
                  className="h-20 w-16 shrink-0 object-cover"
                />
                <div className="flex flex-1 flex-col text-sm">
                  <span className="font-display text-base leading-tight text-champagne">
                    {product.title}
                  </span>
                  <span className="text-xs text-champagne/80">Qty {line.quantity}</span>
                  {product.stock_count < line.quantity && (
                    <span className="text-xs text-amber">Only {product.stock_count} left</span>
                  )}
                </div>
                <span className="text-sm text-champagne">
                  {formatINR(product.price_inr * line.quantity)}
                </span>
              </li>
            ))}
          </ul>
          {/* Atelier Privileges & Coupons */}
          <div className="mt-5 border-t border-hairline pt-4">
            {coupon ? (
              <div className="flex items-center justify-between border border-amber/40 bg-espresso-deep/75 px-3 py-2 text-xs">
                <span className="font-mono text-amber">
                  Code {coupon.code} applied ({coupon.percent_off}% off)
                </span>
                <button
                  type="button"
                  onClick={clearCoupon}
                  className="text-xs text-champagne/85 underline hover:text-champagne"
                >
                  Remove
                </button>
              </div>
            ) : (
              <div className="space-y-2">
                <div className="flex gap-2">
                  <Input
                    value={checkoutCouponCode}
                    onChange={(e) => setCheckoutCouponCode(e.target.value)}
                    placeholder="Coupon code (e.g. WELCOME10)"
                    className="h-9 rounded-none border-hairline bg-transparent text-xs uppercase tracking-wider text-champagne placeholder:normal-case placeholder:tracking-normal placeholder:text-champagne/65"
                  />
                  <Button
                    type="button"
                    variant="hairline"
                    size="sm"
                    className="h-9 px-3"
                    onClick={() => void applyCoupon(checkoutCouponCode)}
                  >
                    Apply
                  </Button>
                </div>
                {couponError && <p className="text-xs text-amber">{couponError}</p>}
                <div className="flex flex-wrap gap-1.5 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setCheckoutCouponCode("WELCOME10");
                      void applyCoupon("WELCOME10");
                    }}
                    className="border border-amber/40 bg-espresso-deep/75 px-2.5 py-1 text-xs text-amber hover:border-amber transition-colors"
                  >
                    WELCOME10 (10% Off)
                  </button>
                  {breakdown.subtotal >= 50000 && (
                    <button
                      type="button"
                      onClick={() => {
                        setCheckoutCouponCode("ROYAL15");
                        void applyCoupon("ROYAL15");
                      }}
                      className="border border-amber/40 bg-espresso-deep/75 px-2.5 py-1 text-xs text-amber hover:border-amber transition-colors"
                    >
                      ROYAL15 (15% Off)
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>

          <dl className="mt-6 space-y-2 border-t border-hairline pt-4 text-sm">
            <div className="flex justify-between text-champagne/85">
              <dt>Subtotal</dt>
              <dd>{formatINR(breakdown.subtotal)}</dd>
            </div>
            {breakdown.discount > 0 && (
              <div className="flex justify-between text-amber">
                <dt>Coupon {coupon?.code}</dt>
                <dd>−{formatINR(breakdown.discount)}</dd>
              </div>
            )}
            <div className="flex justify-between text-champagne/85">
              <dt>Shipping {addr.country === "IN" ? "(India)" : "(International)"}</dt>
              <dd>{breakdown.shipping === 0 ? "Complimentary" : formatINR(breakdown.shipping)}</dd>
            </div>
            <div className="flex justify-between pt-2 font-display text-2xl text-ivory">
              <dt>Total</dt>
              <dd>{formatINR(breakdown.total)}</dd>
            </div>
          </dl>
          <Button
            type="submit"
            variant="gold"
            size="xl"
            className="mt-6 w-full"
            disabled={busy || stockIssue || !methodOk}
          >
            <Lock className="h-3.5 w-3.5" />
            {busy
              ? "Placing order…"
              : method === "cod"
                ? "Place order"
                : `Pay ${formatINR(breakdown.total)}`}
          </Button>
          <p className="mt-3 text-center text-xs text-champagne/80">
            Final prices and stock are confirmed securely when you place the order.
          </p>
        </aside>
      </form>

      <Dialog open={policyDialogOpen} onOpenChange={setPolicyDialogOpen}>
        <DialogContent className="max-h-[90vh] max-w-[calc(100vw-2rem)] overflow-y-auto border-amber/40 bg-espresso text-champagne sm:max-w-lg">
          <DialogHeader>
            <div className="flex items-center gap-2 text-amber">
              <ShieldCheck className="h-5 w-5 shrink-0" />
              <DialogTitle className="font-display text-2xl text-champagne">
                Confirm Order &amp; Exchange Policy
              </DialogTitle>
            </div>
            <DialogDescription className="text-sm text-champagne/80">
              Please review and agree before completing your order of{" "}
              <span className="font-semibold text-ivory">{formatINR(breakdown.total)}</span>.
            </DialogDescription>
          </DialogHeader>

          <div className="mt-2 space-y-3 border border-champagne/20 bg-champagne/5 p-4 text-xs leading-relaxed text-champagne/90">
            <p>
              <strong className="text-ivory">No Refund / No Return Policy:</strong> Sarees cannot be
              returned or refunded after delivery for change of mind or color preference.
            </p>
            <p>
              <strong className="text-ivory">48-Hour Damaged-Item Exchange Only:</strong> Every
              piece is checked and video-recorded at our atelier before shipping. Exchanges are
              accepted only within <strong>48 hours of delivery</strong> if a damaged or wrong saree
              arrives, verified by uploading a <strong>continuous, uncut unboxing video</strong> on
              your order page (with tags and original packaging intact).
            </p>
            <p>
              If a verified damaged piece is out of stock, a full refund is issued within 5–7
              business days. Once marked shipped, orders cannot be cancelled.{" "}
              <a
                href="/refunds"
                target="_blank"
                rel="noopener noreferrer"
                className="text-amber underline underline-offset-4"
              >
                Read full policy
              </a>
              .
            </p>
          </div>

          <button
            type="button"
            onClick={() => setPolicyAgreed(!policyAgreed)}
            className="mt-2 flex w-full items-start gap-3 border border-amber/40 bg-amber/5 p-3 text-left transition-colors hover:bg-amber/10"
          >
            {policyAgreed ? (
              <CheckSquare className="mt-0.5 h-4 w-4 shrink-0 text-amber" />
            ) : (
              <Square className="mt-0.5 h-4 w-4 shrink-0 text-champagne/65" />
            )}
            <span className="text-xs leading-snug text-champagne/95">
              I agree to Rivaaz&apos;s <strong>no-refund policy</strong> and understand that
              exchanges are accepted only within 48 hours for damaged or wrong items with an uncut
              unboxing video.
            </span>
          </button>

          <DialogFooter className="mt-4 flex gap-2 sm:justify-end">
            <Button
              type="button"
              variant="hairline"
              size="sm"
              onClick={() => setPolicyDialogOpen(false)}
              disabled={busy}
            >
              Go Back
            </Button>
            <Button
              type="button"
              variant="gold"
              size="sm"
              disabled={!policyAgreed || busy}
              onClick={() => void confirmAndSubmitOrder()}
              className="border-amber bg-amber text-espresso-deep hover:bg-amber/90 disabled:opacity-50"
            >
              {method === "cod"
                ? "Agree & Place Order"
                : `Agree & Pay ${formatINR(breakdown.total)}`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </PageShell>
  );
}
