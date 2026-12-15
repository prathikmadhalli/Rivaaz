import "./lib/error-capture";

import { consumeLastCapturedError } from "./lib/error-capture";
import { renderErrorPage } from "./lib/error-page";

type ServerEntry = {
  fetch: (request: Request, env: unknown, ctx: unknown) => Promise<Response> | Response;
};

let serverEntryPromise: Promise<ServerEntry> | undefined;

async function getServerEntry(): Promise<ServerEntry> {
  if (!serverEntryPromise) {
    serverEntryPromise = import("@tanstack/react-start/server-entry").then(
      (m) => (m.default ?? m) as ServerEntry,
    );
  }
  return serverEntryPromise;
}

// h3 swallows in-handler throws into a normal 500 Response with body
// {"unhandled":true,"message":"HTTPError"} — try/catch alone never fires for those.
async function normalizeCatastrophicSsrResponse(response: Response): Promise<Response> {
  if (response.status < 500) return response;
  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) return response;

  const body = await response.clone().text();
  if (!isH3SwallowedErrorBody(body)) return response;

  console.error(consumeLastCapturedError() ?? new Error(`h3 swallowed SSR error: ${body}`));
  return new Response(renderErrorPage(), {
    status: 500,
    headers: { "content-type": "text/html; charset=utf-8" },
  });
}

function isH3SwallowedErrorBody(body: string): boolean {
  try {
    const payload = JSON.parse(body) as { unhandled?: unknown; message?: unknown };
    return payload.unhandled === true && payload.message === "HTTPError";
  } catch {
    return false;
  }
}

function collectSupabaseOrigins(): string {
  const origins: string[] = [];
  for (const key of ["SUPABASE_URL", "VITE_SUPABASE_URL"]) {
    const val = process.env[key];
    if (!val) continue;
    try {
      const origin = new URL(val).origin;
      if (!origins.includes(origin)) origins.push(origin);
    } catch {
      // Ignore invalid URL
    }
  }
  return origins.length > 0 ? " " + origins.join(" ") : "";
}

function isHttpsRequest(request?: Request): boolean {
  if (!request) return false;
  const forwardedProto = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim();
  if (forwardedProto) return forwardedProto === "https";
  try {
    return new URL(request.url).protocol === "https:";
  } catch {
    return false;
  }
}

function getRequestPathname(request?: Request): string {
  if (!request) return "/";
  try {
    return new URL(request.url).pathname;
  } catch {
    return "/";
  }
}

const PRIVATE_CACHE_PREFIXES = [
  "/auth",
  "/reset-password",
  "/account",
  "/checkout",
  "/order",
  "/track-order",
  "/api",
  "/_serverFn",
] as const;

function isPrivateCacheRoute(pathname: string): boolean {
  return PRIVATE_CACHE_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

function applySecurityHeaders(response: Response, request?: Request): Response {
  const headers = new Headers(response.headers);
  const isDev = process.env["NODE_ENV"] !== "production";

  headers.set("X-Content-Type-Options", "nosniff");
  headers.set("X-Frame-Options", "SAMEORIGIN");
  headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  headers.set("Cross-Origin-Opener-Policy", "same-origin-allow-popups");
  headers.set("Cross-Origin-Resource-Policy", "same-origin");
  if (!isDev) {
    headers.set("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
  }

  if (!headers.has("Cache-Control")) {
    const pathname = getRequestPathname(request);
    if (isPrivateCacheRoute(pathname)) {
      headers.set("Cache-Control", "private, no-store, max-age=0");
    } else if ((headers.get("content-type") ?? "").toLowerCase().includes("text/html")) {
      headers.set("Cache-Control", "public, max-age=0, must-revalidate");
    }
  }

  if (!headers.has("Content-Security-Policy")) {
    const extraOrigins = collectSupabaseOrigins();
    const wsDirective = isDev ? " ws: wss:" : "";
    // TanStack Start emits inline SSR dehydration/scroll scripts, so script-src retains 'unsafe-inline' in prod.
    const scriptSrc = isDev
      ? "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://checkout.razorpay.com;"
      : "script-src 'self' 'unsafe-inline' https://checkout.razorpay.com;";

    const directives = [
      "default-src 'self';",
      scriptSrc,
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com;",
      "font-src 'self' https://fonts.gstatic.com data:;",
      `img-src 'self' data: blob: https://*.supabase.co https://*.razorpay.com${extraOrigins};`,
      `connect-src 'self' https://fonts.googleapis.com https://fonts.gstatic.com https://*.supabase.co https://api.razorpay.com https://lumberjack.razorpay.com https://lumberjack-cx.razorpay.com${wsDirective}${extraOrigins};`,
      "worker-src 'self' blob:;",
      "frame-src 'self' https://api.razorpay.com https://checkout.razorpay.com;",
      "frame-ancestors 'self';",
      "object-src 'none';",
      "base-uri 'self';",
      `form-action 'self' https://api.razorpay.com https://checkout.razorpay.com https://*.supabase.co${extraOrigins};`,
    ];
    if (!isDev && isHttpsRequest(request)) {
      directives.push("upgrade-insecure-requests;");
    }

    headers.set("Content-Security-Policy", directives.join(" "));
  }
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

// Hosting compresses every response at the edge. Never compress a body (gzip, brotli,
// CompressionStream) or set content-encoding here or in a server route: the body gets encoded
// twice and renders garbled.
export default {
  async fetch(request: Request, env: unknown, ctx: unknown) {
    try {
      const handler = await getServerEntry();
      const response = await handler.fetch(request, env, ctx);
      const normalized = await normalizeCatastrophicSsrResponse(response);
      return applySecurityHeaders(normalized, request);
    } catch (error) {
      console.error(error);
      const errRes = new Response(renderErrorPage(), {
        status: 500,
        headers: { "content-type": "text/html; charset=utf-8" },
      });
      return applySecurityHeaders(errRes, request);
    }
  },
};
