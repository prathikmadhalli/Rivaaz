import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import server from "@/server";

const mockServerFetch = vi.fn(
  async (_request: Request) =>
    new Response("<html><body>ok</body></html>", {
      status: 200,
      headers: { "content-type": "text/html; charset=utf-8" },
    }),
);

vi.mock("@tanstack/react-start/server-entry", () => ({
  default: {
    fetch: (request: Request) => mockServerFetch(request),
  },
}));

describe("HTTP security headers & CSP (F-06)", () => {
  const originalEnv = process.env["NODE_ENV"];

  afterEach(() => {
    if (originalEnv === undefined) delete process.env["NODE_ENV"];
    else process.env["NODE_ENV"] = originalEnv;
  });

  it("sets HSTS, COOP, tightened CSP directives, and omits ws:/wss: in production", async () => {
    process.env["NODE_ENV"] = "production";
    const req = new Request("https://rivaaz.example/", {
      headers: { "x-forwarded-proto": "https" },
    });

    const res = await server.fetch(req, {}, {});
    expect(res.headers.get("Strict-Transport-Security")).toBe(
      "max-age=31536000; includeSubDomains",
    );
    expect(res.headers.get("Cross-Origin-Opener-Policy")).toBe("same-origin-allow-popups");
    expect(res.headers.get("Cross-Origin-Resource-Policy")).toBe("same-origin");
    expect(res.headers.get("X-Content-Type-Options")).toBe("nosniff");
    expect(res.headers.get("X-Frame-Options")).toBe("SAMEORIGIN");
    expect(res.headers.get("Referrer-Policy")).toBe("strict-origin-when-cross-origin");
    expect(res.headers.get("Cache-Control")).toBe("public, max-age=0, must-revalidate");

    const csp = res.headers.get("Content-Security-Policy") || "";
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("base-uri 'self'");
    expect(csp).toContain("frame-ancestors 'self'");
    expect(csp).toContain("form-action 'self'");
    expect(csp).toContain("upgrade-insecure-requests");
    expect(csp).not.toMatch(/connect-src[^;]*\bws:/);
    expect(csp).not.toMatch(/connect-src[^;]*\bwss:/);
    expect(csp).not.toMatch(/img-src[^;]*\bhttps:;/);
  });

  it("does not emit upgrade-insecure-requests on local http:// requests", async () => {
    process.env["NODE_ENV"] = "production";
    const req = new Request("http://127.0.0.1:4173/");
    const res = await server.fetch(req, {}, {});
    const csp = res.headers.get("Content-Security-Policy") || "";
    expect(csp).not.toContain("upgrade-insecure-requests");
  });

  it("sets Cache-Control: private, no-store, max-age=0 on sensitive auth, account, order, and API routes", async () => {
    process.env["NODE_ENV"] = "production";
    const sensitivePaths = [
      "/auth",
      "/reset-password",
      "/account",
      "/checkout",
      "/order/RW261213-1001",
      "/track-order",
      "/api/public/razorpay-webhook",
      "/_serverFn/createVerifiedOrder",
    ];
    for (const path of sensitivePaths) {
      const res = await server.fetch(new Request(`https://rivaaz.example${path}`), {}, {});
      expect(res.headers.get("Cache-Control")).toBe("private, no-store, max-age=0");
      expect(res.headers.get("Cross-Origin-Resource-Policy")).toBe("same-origin");
    }
  });

  it("includes static asset security headers in public/_headers for Cloudflare Workers Assets", () => {
    const raw = readFileSync(resolve(process.cwd(), "public/_headers"), "utf8");
    expect(raw).toContain("/*");
    expect(raw).toContain("Strict-Transport-Security: max-age=31536000; includeSubDomains");
    expect(raw).toContain("X-Content-Type-Options: nosniff");
    expect(raw).toContain("Referrer-Policy: strict-origin-when-cross-origin");
    expect(raw).toContain("Permissions-Policy: camera=(), microphone=(), geolocation=()");
    expect(raw).toContain("Cross-Origin-Resource-Policy: same-origin");
  });
});
