// Penetration checks against the real backend. Run with: RUN_LIVE_SECURITY=1 bunx vitest run src/test/security.live.test.ts
// Optional CUSTOMER_SESSION_FILE points to a signed-in non-admin session JSON to run the customer checks.
import { readFileSync, existsSync } from "node:fs";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { beforeAll, describe, expect, it } from "vitest";

const live = process.env["RUN_LIVE_SECURITY"] === "1";
const env = Object.fromEntries(
  (existsSync(".env") ? readFileSync(".env", "utf8") : "")
    .split("\n")
    .map((l) => l.match(/^([A-Z_]+)="?([^"]*)"?$/))
    .filter((m): m is RegExpMatchArray => !!m)
    .map((m) => [m[1], m[2]]),
);
const url = env["VITE_SUPABASE_URL"] ?? "";
const key = env["VITE_SUPABASE_PUBLISHABLE_KEY"] ?? "";
const anon = () => createClient(url, key, { auth: { persistSession: false } });

async function anyProduct(c: SupabaseClient) {
  const { data } = await c.from("products").select("id, price_inr, stock_count").limit(1).single();
  return data!;
}

describe.skipIf(!live)("visitors who are not signed in", () => {
  const c = anon();
  it("cannot change a saree's price", async () => {
    const p = await anyProduct(c);
    await c.from("products").update({ price_inr: 1 }).eq("id", p.id);
    expect((await anyProduct(c)).price_inr).toBe(p.price_inr);
  });
  it("cannot add a saree", async () => {
    const { error } = await c
      .from("products")
      .insert({ title: "x", slug: `x-${Date.now()}`, category: "normal", price_inr: 1 });
    expect(error).not.toBeNull();
  });
  it("cannot read any orders", async () => {
    const { data } = await c.from("orders").select("id");
    expect(data ?? []).toHaveLength(0);
  });
  it("cannot create an order directly", async () => {
    const { error } = await c.from("orders").insert({
      order_number: "X",
      user_id: crypto.randomUUID(),
      customer_name: "x",
      customer_phone: "9999999999",
      shipping_address: {},
      payment_method: "cod",
      total_amount: 1,
      subtotal: 1,
    });
    expect(error).not.toBeNull();
  });
  it("cannot call the order or payment functions", async () => {
    const a = await c.rpc("place_order", {
      _user_id: crypto.randomUUID(),
      _items: [],
      _customer: {},
      _shipping: {},
      _payment_method: "cod",
      _coupon: "",
    });
    const b = await c.rpc("record_payment", {
      _gateway_order_id: "order_x",
      _payment_id: "pay_x",
      _success: true,
    });
    expect(a.error).not.toBeNull();
    expect(b.error).not.toBeNull();
  });
  it("cannot make anyone an admin", async () => {
    const { error } = await c
      .from("user_roles")
      .insert({ user_id: crypto.randomUUID(), role: "admin" });
    expect(error).not.toBeNull();
  });
  it("cannot post a review", async () => {
    const p = await anyProduct(c);
    const { error } = await c.from("reviews").insert({
      product_id: p.id,
      user_id: crypto.randomUUID(),
      order_id: crypto.randomUUID(),
      rating: 5,
      title: "fake",
      comment: "fake review text",
    });
    expect(error).not.toBeNull();
  });
});

const sessionFile = process.env["CUSTOMER_SESSION_FILE"];
describe.skipIf(!live || !sessionFile)("signed-in customers", () => {
  let c: SupabaseClient;
  let userId: string;
  beforeAll(async () => {
    const s = JSON.parse(readFileSync(sessionFile!, "utf8")).session;
    c = createClient(url, key, {
      auth: { persistSession: false },
      global: { headers: { Authorization: `Bearer ${s.access_token}` } },
    });
    userId = s.user.id;
    // Guard against false passes: the session must really be signed in as a customer.
    const { data, error } = await c.from("user_roles").select("role").eq("user_id", userId);
    expect(error).toBeNull();
    expect(data?.map((r) => r.role)).toEqual(["customer"]);
  });
  it("cannot make themselves admin", async () => {
    const { error } = await c.from("user_roles").insert({ user_id: userId, role: "admin" });
    expect(error).not.toBeNull();
    const { data } = await c.from("user_roles").select("role").eq("user_id", userId);
    expect((data ?? []).some((r) => r.role === "admin")).toBe(false);
  });
  it("cannot change a saree's price or stock", async () => {
    const p = await anyProduct(c);
    await c.from("products").update({ price_inr: 1, stock_count: 9999 }).eq("id", p.id);
    const after = await anyProduct(c);
    expect(after.price_inr).toBe(p.price_inr);
    expect(after.stock_count).toBe(p.stock_count);
  });
  it("only see their own orders", async () => {
    const { data } = await c.from("orders").select("user_id");
    expect((data ?? []).every((o) => o.user_id === userId)).toBe(true);
  });
  it("cannot mark an order paid or change its total", async () => {
    const { data } = await c
      .from("orders")
      .update({ payment_status: "paid", total_amount: 1 })
      .neq("id", crypto.randomUUID())
      .select("id");
    expect(data ?? []).toHaveLength(0);
  });
  it("cannot review a saree they haven't received", async () => {
    const p = await anyProduct(c);
    const { error } = await c.from("reviews").insert({
      product_id: p.id,
      user_id: userId,
      order_id: crypto.randomUUID(),
      rating: 5,
      title: "fake",
      comment: "never bought this",
    });
    expect(error).not.toBeNull();
  });
  it("cannot read the coupon list", async () => {
    const { data } = await c.from("coupons").select("code");
    expect(data ?? []).toHaveLength(0);
  });
});
