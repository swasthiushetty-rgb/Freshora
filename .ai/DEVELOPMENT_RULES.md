# DEVELOPMENT_RULES.md

> Mandatory engineering, security, UI/UX, and workflow standards for Freshora (Phases 1 & 2).

---

## 1. Language, Stack & Architecture Rules
- **Stack:** React 18 + Vite 7 + JavaScript (`.jsx` / `.js`) + Tailwind CSS + Supabase (`@supabase/supabase-js`). Do not switch to TypeScript or add Express without explicit owner approval.
- **Reuse & Preserve:** Extend the existing repository; preserve Phase 1 Admin modules, `database_setup.sql`, `.env`, and shared helpers (`formatters.js`, `validators.js`, `Primitives.jsx`, `ToastContext.jsx`).
- **Clear Separation:** Keep `CustomerLayout` and `CustomerAuthProvider` strictly separate from `AdminShell` and Admin `AuthContext`. Never expose admin routes or admin permission checks in public storefront navigation.

## 2. Customer Privacy, Pricing & Order Security (Phase 2)
- **No Browser-Trusted Totals:** Never trust client-submitted unit prices, option deltas, discounts, delivery charges, tax amounts, or order totals. Authoritative validation and calculation must happen in PostgreSQL RPCs using integer **paise** (`BIGINT`).
- **Guest Privacy:** Never expose guest orders via public table `SELECT`. Require `order_number` + opaque hashed tracking token (`guest_token_hash`).
- **Customer Data Isolation:** Customers read/write only their own profile, addresses, `cart_items`, and `wishlist_items`. Never expose `orders.admin_notes`, `activity_logs`, `suppliers`, `inventory_items`, or internal coupons usage counts to customers or `anon`.
- **No Payment Gateway / No False Paid Orders:** Razorpay/payment gateways are excluded in Phase 2. Orders created in Phase 2 must remain in an explicit `pending` / `unpaid` state; never mark an order `paid` without verified payment evidence.
- **Honest Compliance & Claims:** Never invent products, prices, recipes, allergens, nutrition claims (`nutrition_verified = true` required), GST rates/breakdowns, FSSAI numbers, legal policies, or delivery promises when unconfigured.

## 3. Database & Migration Discipline
- Do **not** overwrite or destructively alter `database_setup.sql` assuming live changes. Author additive Phase 2 schema/RLS/RPC changes in a separate numbered migration (`supabase/migrations/` or `phase2_customer_migration.sql`) after owner approval.
- **Never connect to or execute SQL against the owner's Supabase project.** Deliver SQL scripts for manual owner execution.

## 4. UI/UX, Accessibility & Performance
- Follow `ref/DESIGN.md` (cream `#FFF9F0`, navy `#142D4B`, peach `#FBE8DF`, yellow `#F5B51B` + restrained logo green/orange accents) without copying FreshBox branding.
- Mobile-first across `320`, `375`, `768`, `1024`, `1280`, `1440` px with zero horizontal overflow.
- Provide loading skeletons, empty states, error states, sold-out states, keyboard navigation, visible focus rings, and `prefers-reduced-motion` support.
- Optimize images (`loading="lazy"` below fold, explicit aspect ratios to prevent CLS) and use route-level code splitting.

## 5. `.ai/` Documentation & Verification
- Update `CURRENT_STATE.md`, `PROGRESS.md`, `TASKS.md`, `DEVELOPMENT_LOG.md`, and relevant architecture/schema/testing docs after every meaningful step.
- On Windows PowerShell where `npm.ps1` is blocked by execution policy, execute npm via `npm.cmd` and record only real observed outputs.

## 6. Staff Workspace Security & Privacy Rules (Phase 3)
- **Strict Workspace Isolation:** Keep `/staff/*`, `/admin/*`, and `/` customer routes/contexts strictly separated. Operational staff roles never gain `/admin/*` access.
- **Least Privilege & Deny Precedence:** Enforce all permissions in PostgreSQL RLS and `SECURITY DEFINER` RPCs (`SET search_path = public, pg_temp`). If per-user overrides are enabled, explicit `deny` always overrides role `allow`.
- **Staff PII Minimization:** Kitchen and Inventory staff must not receive customer phone numbers, full addresses, or revenue figures. Delivery staff see only assigned active deliveries (`assigned_to = auth.uid()`).
- **No Self-Modification & Audit Integrity:** Staff cannot alter their own roles, permissions, `is_active`, or `staff_status`, cannot delete/edit `activity_logs` or `stock_movements`, and cannot modify order prices, totals, tax, or payment status (`paid`).
- **Actor Identity Derived Server-Side:** Always use `auth.uid()` inside RPCs and RLS — never trust browser-supplied actor IDs.
