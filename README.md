# Rivaaz (रिवाज़) — Handloom & Heirloom Saree Storefront

Rivaaz is a luxury e-commerce storefront for curated Indian handloom and heirloom sarees, featuring **Everyday Grace** and **Royal Couture** collections, Razorpay online payments (UPI, Cards, NetBanking, Wallets) and Cash on Delivery, dynamic Indian PIN-code delivery estimation, festive sales, and customer self-service order management.

## Key Features

- **Curated Collections**: Filterable and sortable *Everyday Grace* and *Royal Couture* catalogs with fabric, color palette, price range, and Festive Sale filters.
- **Product Detail Pages**: High-resolution image zoom, Silk Mark certification badges, loom craft hours, and dynamic Indian PIN-code delivery SLA & COD eligibility checker.
- **Shopping Bag & Privileges**: Persistent cart drawer with guest-to-user cart merging, 1-click coupon codes (`WELCOME10`, `ROYAL15`), and strikethrough MRP sale pricing.
- **Secure Checkout & Payments**: Server-verified pricing and stock checks in PostgreSQL (`place_order`), Razorpay checkout integration (UPI, Cards, NetBanking), and Cash on Delivery.
- **Post-Purchase Self-Service**: Printable invoices, live order tracking, 1-click pre-dispatch cancellation with automated source-account refunds, and a 7-day return request workflow.
- **Saved Wardrobe & Concierge**: Persistent wishlist saved in user accounts and context-aware WhatsApp styling concierge integration.

## Tech Stack

- **Framework**: TanStack Start + TanStack Router + React 19 + TypeScript
- **Styling**: Tailwind CSS + Radix UI primitives + Framer Motion
- **Database & Auth**: Supabase (PostgreSQL, Row-Level Security, Storage, Auth)
- **Payments**: Razorpay Orders, Payments, Webhooks & Refunds API
- **Testing**: Vitest + Testing Library

## Local Development

1. **Install dependencies**

   ```sh
   pnpm install
   ```

2. **Configure environment variables**

   Copy `.env.example` to `.env` and fill in your Supabase and Razorpay credentials:

   ```sh
   cp .env.example .env
   ```

3. **Run the development server**

   ```sh
   pnpm dev
   ```

4. **Verify types, tests, and build**

   ```sh
   pnpm exec tsc --noEmit
   pnpm test
   pnpm run lint
   pnpm build
   ```
