import { describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { parseOrSanitize, reviewInputSchema } from "@/lib/safe-validation";
import { Route } from "@/routes/api/public/release-stale-orders";

vi.mock("@/integrations/supabase/cron-auth", () => ({
  authenticateCronRequest: async () => null,
}));

vi.mock("@/lib/razorpay.server", () => ({
  razorpayEnv: () => ({ mode: "test" }),
  confirmGatewayOrder: async () => ({ found: false, paid: false }),
}));

vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: {
    from: () => ({
      select: () => ({
        eq: () => ({
          eq: () => ({
            not: () => ({
              order: () => ({
                limit: async () => ({
                  data: null,
                  error: { message: 'relation "public.orders" column leak_details' },
                }),
              }),
            }),
          }),
        }),
      }),
    }),
    rpc: async () => ({ data: null, error: { message: "pg internal exception details" } }),
  },
}));

type PostHandler = (ctx: { request: Request }) => Promise<Response>;

describe("Error sanitization (F-09)", () => {
  it("does not expose raw Supabase/PostgreSQL error details from release-stale-orders", async () => {
    const server = (Route.options as { server?: { handlers?: { POST?: PostHandler } } }).server;
    const handler = server?.handlers?.POST;
    expect(handler).toBeDefined();

    const res = await handler!({
      request: new Request("http://127.0.0.1/api/public/release-stale-orders", { method: "POST" }),
    });
    expect(res.status).toBe(500);
    const text = await res.text();
    expect(text).not.toContain("public.orders");
    expect(text).not.toContain("leak_details");
    expect(text).toBe("Service unavailable, retry later");
  });

  it("strips raw Zod JSON/regex details while preserving clean custom validation prompts", () => {
    let caughtRaw: Error | undefined;
    try {
      parseOrSanitize(reviewInputSchema, {
        product_id: "1 OR 1=1",
        order_id: "not-a-uuid",
        rating: 99,
        title: "A",
        comment: "short",
      });
    } catch (e) {
      caughtRaw = e as Error;
    }
    expect(caughtRaw).toBeInstanceOf(Error);
    expect(caughtRaw?.message).toBe("Please check your submitted details and try again.");
    expect(caughtRaw?.message).not.toContain("invalid_format");

    const customSchema = z.object({
      phone: z.string().regex(/^\d{10}$/, "Enter a valid phone number"),
    });
    expect(() => parseOrSanitize(customSchema, { phone: "abc" })).toThrow(
      "Enter a valid phone number",
    );
  });
});
