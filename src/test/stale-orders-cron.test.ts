import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import releaseStaleTask from "@/tasks/release-stale";

vi.mock("@/lib/razorpay.server", () => ({
  razorpayEnv: () => ({ mode: "test", keyId: "rzp_test_cron" }),
  confirmGatewayOrder: async () => ({ found: true, paid: true }),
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
                  data: [{ gateway_order_id: "order_test_cron_1" }],
                  error: null,
                }),
              }),
            }),
          }),
        }),
      }),
    }),
    rpc: async () => ({ data: 2, error: null }),
  },
}));

describe("Stale order scheduled cron task", () => {
  it("runs the shared stale order reconciliation logic and returns counts", async () => {
    const out = await releaseStaleTask.run();
    expect(out.result).toEqual({ checked: 1, paid: 1, released: 2 });
  });

  it("configures a 10-minute Cloudflare cron schedule in vite.config.ts", () => {
    const viteCfg = readFileSync(path.resolve(import.meta.dirname, "../../vite.config.ts"), "utf8");
    expect(viteCfg).toContain("experimental: { tasks: true }");
    expect(viteCfg).toContain('"*/10 * * * *": ["orders:release-stale"]');
  });
});
