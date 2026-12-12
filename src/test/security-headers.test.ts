import { afterEach, describe, expect, it, vi } from "vitest";
import server from "@/server";

vi.mock("@tanstack/react-start/server-entry", () => ({
  default: {
    fetch: async () => new Response("<html><body>ok</body></html>", { status: 200 }),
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
    expect(res.headers.get("X-Content-Type-Options")).toBe("nosniff");
    expect(res.headers.get("X-Frame-Options")).toBe("SAMEORIGIN");
    expect(res.headers.get("Referrer-Policy")).toBe("strict-origin-when-cross-origin");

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
});
