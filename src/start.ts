import { createStart, createCsrfMiddleware, createMiddleware } from "@tanstack/react-start";

import { renderErrorPage } from "./lib/error-page";
import { attachSupabaseAuth } from "@/integrations/supabase/auth-attacher";
import { supabase } from "@/integrations/supabase/client";

const TOKEN_REFRESH_BUFFER_MS = 30_000;

/** Returns true when no token is present or the JWT has three segments and isn't about to expire. */
function isSessionTokenFresh(token?: string | null): boolean {
  if (!token) return true;
  const parts = token.split(".");
  if (parts.length !== 3) return false;
  try {
    const base64 = parts[1]!.replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), "=");
    const payload = JSON.parse(atob(padded)) as { exp?: number };
    if (typeof payload.exp === "number") {
      return payload.exp * 1000 > Date.now() + TOKEN_REFRESH_BUFFER_MS;
    }
    return true;
  } catch {
    return false;
  }
}

/** Proactively refreshes stale or malformed client session tokens before attachSupabaseAuth reads them. */
const ensureFreshSupabaseSession = createMiddleware({ type: "function" }).client(
  async ({ next }) => {
    if (typeof window !== "undefined") {
      try {
        const { data } = await supabase.auth.getSession();
        if (data.session && !isSessionTokenFresh(data.session.access_token)) {
          await supabase.auth.refreshSession().catch(() => {});
        }
      } catch {
        // Let downstream server auth enforce validity cleanly if client session lookup fails.
      }
    }
    return next();
  },
);

const errorMiddleware = createMiddleware().server(async ({ next }) => {
  try {
    return await next();
  } catch (error) {
    if (error != null && typeof error === "object" && "statusCode" in error) {
      throw error;
    }
    console.error(error);
    return new Response(renderErrorPage(), {
      status: 500,
      headers: { "content-type": "text/html; charset=utf-8" },
    });
  }
});

// Start installs this automatically when src/start.ts is absent; defining the
// file opts out, so re-add it explicitly to keep server functions protected
// from cross-site requests.
const csrfMiddleware = createCsrfMiddleware({
  filter: (ctx) => ctx.handlerType === "serverFn",
});

// requestMiddleware runs on every request; functionMiddleware only on server functions, where
// client sendContext is unvalidated input. Append to these arrays, never replace them.
// attachSupabaseAuth forwards the bearer token that requireSupabaseAuth server functions require.
export const startInstance = createStart(() => ({
  functionMiddleware: [ensureFreshSupabaseSession, attachSupabaseAuth],
  requestMiddleware: [errorMiddleware, csrfMiddleware],
}));
