import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";

import appCss from "../styles.css?url";
import { reportClientError } from "../lib/error-reporting";
import { AuthProvider } from "@/lib/auth";
import { CartProvider } from "@/lib/cart";
import { CouponProvider } from "@/lib/coupon";
import { WishlistProvider } from "@/lib/wishlist";
import { CartDrawer } from "@/components/site/CartDrawer";
import { Footer } from "@/components/site/Footer";
import { PageShell } from "@/components/site/PageShell";
import { WhatsAppConcierge } from "@/components/site/WhatsAppConcierge";
import { Button } from "@/components/ui/button";
import { Toaster } from "@/components/ui/sonner";
import rivaazLogo from "@/assets/rivaaz-opt1-cutout.png";

function NotFoundComponent() {
  return (
    <PageShell>
      <div className="mx-auto flex min-h-[60vh] max-w-xl flex-col items-center justify-center px-5 py-24 text-center">
        <p className="micro-xs text-amber">Atelier archive</p>
        <h1 className="display-title mt-3 text-7xl text-champagne md:text-8xl">404</h1>
        <h2 className="mt-4 font-display text-3xl text-champagne">Page not found</h2>
        <p className="mt-3 text-sm leading-relaxed text-champagne/80">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Button variant="gold" size="xl" asChild>
            <Link to="/">Go home</Link>
          </Button>
          <Button variant="hairline" size="xl" asChild>
            <Link to="/everyday">Explore sarees →</Link>
          </Button>
        </div>
      </div>
    </PageShell>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportClientError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="flex min-h-screen flex-col bg-background text-champagne">
      <header className="surface-espresso border-b border-hairline">
        <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between px-5 md:px-10">
          <a href="/" className="flex min-h-11 items-center" aria-label="Rivaaz home">
            <img
              src={rivaazLogo}
              alt="रिवाज़"
              className="h-11 w-auto object-contain drop-shadow-[0_2px_12px_rgba(244,217,160,0.25)]"
            />
          </a>
        </div>
      </header>
      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto flex flex-1 max-w-xl flex-col items-center justify-center px-5 py-24 text-center focus:outline-none"
      >
        <h1 className="font-display text-4xl text-champagne">This page didn't load</h1>
        <p className="mt-3 text-sm leading-relaxed text-champagne/80">
          Something went wrong on our end. You can try refreshing or head back home.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Button
            type="button"
            variant="gold"
            size="xl"
            onClick={() => {
              router.invalidate();
              reset();
            }}
          >
            Try again
          </Button>
          <Button variant="hairline" size="xl" asChild>
            <a href="/">Go home</a>
          </Button>
        </div>
      </main>
      <Footer />
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    // Replace these placeholders with the app's name and description when first building the app.
    // Each content route, / included, must still set its own head(). Never add og:image or
    // twitter:image here: every page without its own would inherit the root's preview image.
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "Rivaaz (रिवाज़) — Handloom & Heirloom Sarees" },
      {
        name: "description",
        content:
          "Bespoke handloom sarees from Rivaaz: everyday cottons and royal Kanjeevaram, Banarasi and Paithani silk couture.",
      },
      { name: "theme-color", content: "#584632" },
      { property: "og:title", content: "Rivaaz (रिवाज़) — Handloom & Heirloom Sarees" },
      {
        property: "og:description",
        content: "Bespoke handloom sarees from Rivaaz: everyday cottons and royal silk couture.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [
      {
        rel: "stylesheet",
        href: appCss,
      },
      { rel: "icon", href: "/favicon.ico", sizes: "any" },
      { rel: "icon", href: "/favicon.png", type: "image/png", sizes: "64x64" },
      { rel: "apple-touch-icon", href: "/apple-touch-icon.png", sizes: "180x180" },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,300;0,400;0,500;1,300;1,400&family=Jost:wght@300;400;500&display=swap",
      },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body>
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-[100] focus:rounded-none focus:border focus:border-hairline focus:bg-amber focus:px-4 focus:py-2 focus:text-espresso-deep focus:font-sans focus:text-sm focus:font-semibold focus:shadow-md focus:outline-none"
        >
          Skip to main content
        </a>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();

  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <WishlistProvider>
          <CouponProvider>
            <CartProvider>
              {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
              <Outlet />
              <CartDrawer />
              <WhatsAppConcierge />
              <Toaster position="bottom-center" />
            </CartProvider>
          </CouponProvider>
        </WishlistProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}
