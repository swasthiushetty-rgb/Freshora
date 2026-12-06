# PROJECT_CONTEXT.md

> **Important:** This file is a concise project summary for engineering continuity. It is **not** a substitute for the authoritative source documents in [`ref/`](../ref/) or owner-approved business decisions.

---

## 1. Project Purpose & Scope

- **Brand Name:** Freshora ("Eat Fresh. Live Healthy.")
- **Business Model:** Single-brand, direct-to-customer (D2C) healthy food e-commerce store (salads, bowls, wraps, soups, smoothies, fresh juices) in Mangaluru, Dakshina Kannada, Karnataka, India (~5 km intended home delivery, pending final kitchen address and delivery rules).
- **Currency & Timezone:** Indian Rupee (`₹`, INR) in integer paise (`BIGINT`), `Asia/Kolkata` display over UTC `TIMESTAMPTZ`.
- **Technology Stack:** React 18 + Vite 7 + JavaScript + Tailwind CSS + React Router 6 + Supabase (PostgreSQL, Auth, Storage, RLS, RPCs).

## 2. Phase Overview & Current Status

### Phase 1 — Admin Panel & Consolidated Database (`database_setup.sql`)
- Delivered consolidated `database_setup.sql` (36 `public` tables, RLS, RPCs, `product-media` bucket/policies, safe category/RBAC/settings seeds) and 15-module Admin Panel under `/admin/*`.
- Local lint, Vitest unit tests, and Vite build verified. Live Supabase Admin login/CRUD QA pending manual verification.

### Phase 2 — Customer Website (`phase2_customer_migration.sql`)
- Delivered additive `phase2_customer_migration.sql` (`cart_items`, `wishlist_items`, `product_reviews`, `orders` idempotency/guest columns, privacy-safe RPCs) and Customer Storefront (`/`, `/menu`, `/category/:slug`, `/product/:slug`, `/offers`, `/cart`, `/wishlist`, `/checkout`, `/account/*`, `/track-order`).
- **Pending:** Manual owner execution of `phase2_customer_migration.sql` in Supabase SQL Editor and live browser/RLS E2E verification.

### Phase 3 — Staff Panel & Management System (`phase3_staff_migration.sql`)
- **Implemented:**
  - Dedicated staff sign-in (`/staff/login`, no public signup) and responsive `/staff/*` operational workspace separated from `/admin/*` and `/`.
  - Role-configurable permissions (`admin.panel.access` vs `staff.panel.access`) & Admin-controlled staff lifecycle, custom roles, and `deny`-precedence per-user overrides (`StaffRolesPage.jsx`).
  - Role-scoped staff dashboard, order queue/detail, kitchen prep queue, audited product sold-out toggle, atomic inventory/waste adjustments, assigned deliveries, assigned support tickets, own notifications, own activity history, factual own performance summaries, and profile.
- **Explicitly Out of Scope:**
  - Rebuilding the Admin Panel or Customer Website; duplicate `staff_*` catalog/order tables; payment gateway/refunds; staff GST/tax/financial controls; external courier GPS, automated WhatsApp/SMS, payroll, or attendance tracking.

### Phase 4 — Advanced E-Commerce Expansion (`phase4_ecommerce_expansion_migration.sql`)
- **Implemented:** Product duplicate/restore/`inactive` status, badges, kitchen prep notes, structured allergen checklist with explicit `allergen_verified` safety gating, 5-macro verified nutrition, image reorder & media reuse, category banners & cycle prevention, free option selection allowances (`free_selections_count`), option images/defaults, `product_relations` (Related & Frequently Bought Together), `meal_combos`, Quick View, Recently Viewed, Meal Comparison, and editorial homepage sections (replacing external stock URLs).

## 3. Source References Inspected

- [`ref/PROJECT_OVERVIEW.md`](../ref/PROJECT_OVERVIEW.md) (1,292 lines)
- [`ref/DESIGN.md`](../ref/DESIGN.md) (1,021 lines)
- [`ref/Freshora_ Eat Fresh, Live Healthy.png`](../ref/Freshora_%20Eat%20Fresh%2C%20Live%20Healthy.png) (1,209,573 bytes)
- *Missing:* FreshBox reference screenshot (absent from `ref/`).
