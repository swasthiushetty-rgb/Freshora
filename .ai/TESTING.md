# TESTING.md

> Never fabricate test results. Record only commands actually executed in this repository and their real outputs.

---

## 1. Automated Unit Tests
- [`src/lib/__tests__/formattersAndValidators.test.js`](../src/lib/__tests__/formattersAndValidators.test.js) (6 tests): paise<->INR conversion, `slugify`, product pricing validation, coupon bounds, legal order transitions, RBAC permission checks.
- [`src/lib/__tests__/pricingHelpers.test.js`](../src/lib/__tests__/pricingHelpers.test.js) (6 tests): promo start/end window checks, deterministic customization keys, integer paise line estimates, `free_selections_count` fee logic, `isComboPurchasable` validation, purchasable state checks.
- [`src/lib/__tests__/staffPermissions.test.js`](../src/lib/__tests__/staffPermissions.test.js) (4 tests): inactive staff denial, `staff.panel.access` vs `admin.panel.access` isolation, active `owner` wildcard override, multi-permission Staff route checks.

## 2. Executed Checks & Verification Log

| Date | Command | Scope | Result | Notes |
| --- | --- | --- | --- | --- |
| 2026-12-04 | `npm.cmd run lint` | ESLint across all Phase 1–4 JS/JSX | **PASS** (0 errors, 7 warnings) | `react-refresh/only-export-components` warnings on context hooks |
| 2026-12-04 | `npm.cmd test` | Vitest unit tests | **PASS** (16/16 tests, 3 files) | `Vitest v3.2.7`, duration 3.85s |
| 2026-12-04 | `npm.cmd run build` | Vite production bundle | **PASS** | `vite v7.3.8`, 1706 modules, built in 18.08s, main chunk `449.84 kB` |
| 2026-12-04 | `phase2` / `phase3` / `phase4` SQL scripts | Supabase SQL Editor | **NOT RUN (Owner Manual Step)** | Drafted & statically reviewed; owner must execute in sequence |
| 2026-12-04 | Live Browser E2E & RLS Integration QA | Customer/Admin/Staff flows & `320`–`1440` px visual QA | **NOT RUN** | Requires manual execution of SQL migrations + running `npm.cmd run dev` |

## 3. Manual E2E & RLS Verification Checklist (After Owner Executes SQL Migrations)
- Anonymous user can browse `/`, `/menu`, `/category/:slug`, `/product/:slug`, `/offers`, `/track-order` (draft/archived hidden, expired promos ignored, sold-out items disabled).
- Customer A cannot read Customer B's `profiles`, `addresses`, `cart_items`, `wishlist_items`, or orders; customers cannot read `orders.admin_notes` or `/admin/*` or `/staff/*`.
- Guest cart persists across reload and merges into `cart_items` on login with live `revalidate_cart_items` RPC.
- Checkout refuses submission when `delivery_config.is_enabled = false`; once configured in Admin, `place_customer_order` creates `pending`/`unpaid` orders idempotently and returns a one-time guest tracking token.
- Delivered orders allow verified-buyer review submission (`pending` moderation); one-click reorder adds validated items to `/cart` for review.
- **Phase 3 Staff RBAC & RLS Checks:**
  - `kitchen_staff` can log in at `/staff/login` and view `/staff/kitchen`, but direct navigation or Supabase queries for `/admin/*`, `tax_settings`, `coupons`, `activity_logs` (other actors), or `orders.total_paise` are blocked.
  - Per-user `deny` override in `/admin/staff` blocks that capability in both UI and PostgreSQL RPCs even when the user's role grants it.
  - Setting a staff account `suspended`/`disabled` in `/admin/staff` immediately rejects active staff queries and `/staff/*` access on next `get_my_access()` check.
  - `staff_toggle_product_sold_out` requires a non-empty reason and writes an `activity_logs` entry; delivery staff sees only `assigned_to = auth.uid()` drops; support staff sees only assigned tickets with masked contacts.
