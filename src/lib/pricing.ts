// Pricing rules shown in the browser. The database function `place_order`
// applies the same rules and is the source of truth for what a customer pays.

export const FREE_SHIPPING_THRESHOLD = 5000;
export const DOMESTIC_SHIPPING_FEE = 150;
export const INTERNATIONAL_SHIPPING_FEE = 2500;
export const COD_MAX_TOTAL = 25000;
export const MAX_QTY_PER_ITEM = 10;

export function formatINR(amount: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(amount);
}

export function couponDiscount(subtotal: number, percentOff: number, minSubtotal = 0): number {
  if (percentOff <= 0 || subtotal < minSubtotal) return 0;
  return Math.floor((subtotal * percentOff) / 100);
}

export function shippingFee(subtotalAfterDiscount: number, country = "IN"): number {
  if (country.toUpperCase() !== "IN") return INTERNATIONAL_SHIPPING_FEE;
  if (subtotalAfterDiscount <= 0) return 0;
  return subtotalAfterDiscount >= FREE_SHIPPING_THRESHOLD ? 0 : DOMESTIC_SHIPPING_FEE;
}

export function codAllowed(opts: {
  total: number;
  country: string;
  allItemsCod: boolean;
}): boolean {
  return opts.country.toUpperCase() === "IN" && opts.allItemsCod && opts.total <= COD_MAX_TOTAL;
}

export interface PriceBreakdown {
  subtotal: number;
  discount: number;
  shipping: number;
  total: number;
}

export function priceBreakdown(opts: {
  lines: { price: number; quantity: number }[];
  coupon?: { percent_off: number; min_subtotal: number } | null;
  country?: string;
}): PriceBreakdown {
  const subtotal = opts.lines.reduce((s, l) => s + l.price * l.quantity, 0);
  const discount = opts.coupon
    ? couponDiscount(subtotal, opts.coupon.percent_off, opts.coupon.min_subtotal)
    : 0;
  const shipping = opts.lines.length ? shippingFee(subtotal - discount, opts.country ?? "IN") : 0;
  return { subtotal, discount, shipping, total: subtotal - discount + shipping };
}

/** Indian PIN codes: 6 digits, first digit 1-9. */
export function isValidIndianPincode(pin: string): boolean {
  return /^[1-9][0-9]{5}$/.test(pin.trim());
}
