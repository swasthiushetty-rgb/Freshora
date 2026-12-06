# DECISIONS.md

> Architectural, design, security, and business decisions log.
> Status values: `Proposed` | `Approved` | `Rejected` | `Unresolved (Owner Input Required)`

---

## Phase 1 Tracked Decisions (Still Relevant / Unresolved)

- **DEC-001 (Brand Palette — Logo Green/Orange vs Navy/Yellow `DESIGN.md`):** **Unresolved.** Interim policy per Phase 2 §5: preserve unmodified logo (`public/freshora-logo.png`), use Warm Cream (`#FFF9F0`) + White surfaces, Deep Navy (`#142D4B`) structural/text neutrals, and restrained Golden Yellow (`#F5B51B`) / Green / Orange accents via centralized Tailwind tokens (`tailwind.config.js`).
- **DEC-002 / DEC-003:** Phase 1 RBAC (7 roles, 22 permissions) and SQL Editor `bootstrap_first_owner` implemented in `database_setup.sql`.
- **DEC-004..DEC-007:** Food option groups/options model implemented; `inventory_items` decoupled from BOM/POs (pending launch rules).
- **DEC-008..DEC-012, DEC-015:** Kitchen address, 5 km delivery zones/fees/hours, pre-order slots/cutoffs, GST registration/rates/invoices, FSSAI details, and tax report policy remain **Unresolved** and intentionally disabled/unconfigured in DB defaults.
- **DEC-013:** `product-media` bucket configured public-read with admin-only writes in `database_setup.sql`.
- **DEC-014:** React + Vite + JavaScript + Tailwind + Supabase (no Express backend) active and verified.

---

## Phase 2 Decisions (Added in Phase 2A)

### DEC-P2-001: Customer vs Admin Route Separation (`/admin/*` vs `/`)
- **Date:** 2026-12-04 | **Status:** **Approved & Implemented**
- **Context:** Phase 1 originally mounted Admin Dashboard at `/` and Admin Login at `/login`. Phase 2 requires `/` for Customer Homepage, `/login` for Customer Login, and full storefront routes without weakening or rebuilding Admin routes.
- **Decision:** Moved existing Phase 1 Admin routes under `/admin/*` (`/admin`, `/admin/login`, `/admin/products`, etc.) with lazy code-splitting, while Customer Storefront owns `/` and `/login`..`/checkout`. `/admin` is unlinked from all public customer navigation.

### DEC-P2-002: Checkout Behavior While Delivery Serviceability Is Unconfigured
- **Date:** 2026-12-04 | **Status:** **Approved & Implemented**
- **Decision:** Storefront displays *"Delivery Availability Needs Confirmation"* when `delivery_config.is_enabled = false` or no active delivery zones exist, and `place_customer_order` blocks checkout until the owner configures and enables at least one active zone + `delivery_config.is_enabled = true` in `/admin/delivery` and `/admin/settings`.

### DEC-P2-003: Guest Order Lookup & Privacy Protection
- **Date:** 2026-12-04 | **Status:** **Approved & Implemented**
- **Decision:** Guest checkout generates a 24-byte random tracking token, stores only its SHA-256 hash (`guest_token_hash`) and 30-day expiry on `orders`, returns the token once to `/checkout/confirmation/:orderRef?token=...`, and verifies lookups via `get_guest_order_detail(order_number, token)` RPC. Authenticated customer order reads go through `get_my_orders()` / `get_my_order_detail()`, keeping `orders.admin_notes` hidden from customers.

### DEC-P2-004: Customer Reviews Eligibility & Moderation
- **Date:** 2026-12-04 | **Status:** **Approved & Implemented**
- **Decision:** Reviews live in `product_reviews` with `status = 'pending'` by default; only `status = 'approved'` reviews are publicly visible; submission restricted via RLS (`is_verified_delivered_buyer`) to authenticated buyers with `delivered` orders containing the product.

### DEC-P2-005: Customer Auth Method & Order Stock Deduction
- **Date:** 2026-12-04 | **Status:** **Approved & Implemented**
- **Decision:** Supabase Auth Email + Password for customer registration/login/reset in Phase 2 (`CustomerAuthProvider` separate from Admin `AuthContext`); `place_customer_order` validates `is_sold_out` and `is_paused` without auto-deducting `inventory_items` until launch stock model is finalized.

### DEC-P2-006: COD & Payment State in Phase 2 Checkout
- **Date:** 2026-12-04 | **Status:** **Approved & Implemented**
- **Decision:** Payment gateway integration is excluded from Phase 2. `place_customer_order` creates orders strictly with `status = 'pending'` and `payment_status = 'unpaid'`.

---

## Phase 3 Decisions (Approved in Phase 3A — Implemented in Phase 3B–3F)

### DEC-P3-001: Admin vs Staff Panel Separation (`admin.panel.access` vs `staff.panel.access`)
- **Date:** 2026-12-04 | **Status:** **Approved & Implemented**
- **Context:** Previously `AuthContext.isStaff` checked `roles.length > 0`, which would allow any newly created Kitchen/Delivery/Support staff user to enter `/admin/*`.
- **Decision:** Added explicit `admin.panel.access` and `staff.panel.access` permissions. Operational staff roles enter `/staff/*` via `/staff/login` and are denied `/admin/*`; Admin roles enter `/admin/*` via `/admin/login` (and owners/store supervisors can optionally hold both).

### DEC-P3-002: Staff Roles, Multi-Role Support & Custom Role Editor
- **Date:** 2026-12-04 | **Status:** **Approved & Implemented**
- **Decision:** Kept multi-role support in `user_roles`, retained Phase 1 roles, seeded 5 suggested staff templates (`kitchen_staff`, `inventory_staff`, `support_staff`, `delivery_staff`, `store_supervisor`), and extended `/admin/staff` so `owner` (`roles.manage`) can create/edit custom roles and toggle per-role permissions via `admin_upsert_role_permissions`.

### DEC-P3-003: Per-User Permission Overrides (Allow / Deny Precedence)
- **Date:** 2026-12-04 | **Status:** **Approved & Implemented**
- **Decision:** Added `user_permission_overrides` (`allow` / `deny`) managed by `owner` in `/admin/staff` (`admin_set_user_permission_override`), with **explicit `deny` always taking precedence over role grants** in `has_permission`, `has_any_permission`, and `get_my_access`.

### DEC-P3-004: Kitchen Workflow, Sold-Out Controls & Order Assignment
- **Date:** 2026-12-04 | **Status:** **Approved & Implemented**
- **Decision:** Built Kitchen Queue (`/staff/kitchen`) via `get_staff_orders_queue('kitchen')` showing items/quantities/options/verified allergens without customer PII or revenue; added audited `staff_toggle_product_sold_out` RPC requiring a reason; added `orders.assigned_staff_id`, `orders.assigned_delivery_staff_id`, `orders.staff_prep_notes`, and `staff_assign_order` (`orders.assign`).

### DEC-P3-005: Delivery Assignment & Customer Support Scope
- **Date:** 2026-12-04 | **Status:** **Approved & Implemented**
- **Decision:** Added minimal normalized `delivery_assignments` (with `get_staff_deliveries` & `staff_update_delivery_status` showing only `assigned_to = auth.uid()` unless `orders.assign`) and `support_tickets` + `support_ticket_notes` (with `staff_update_support_ticket` and masked customer contacts).

### DEC-P3-006: Staff Auth Provisioning / Invitation Workflow
- **Date:** 2026-12-04 | **Status:** **Approved & Implemented (Option A)**
- **Decision:** Owner creates staff Auth account in Supabase Dashboard (`Authentication -> Users -> Add user`, Auto Confirm), then sets `staff_status = 'active'` (`admin_update_staff_status`), assigns roles, and configures overrides in `/admin/staff`. No `service_role` key is exposed in frontend code.

### DEC-P3-007: Tasks Table vs Operational Queues & Team Performance
- **Date:** 2026-12-04 | **Status:** **Approved & Implemented**
- **Decision:** Reused order/kitchen/delivery/support queues rather than creating a generic `staff_tasks` table. Built `/staff/performance` calling `get_staff_own_performance` for factual own operational counts (no revenue/profit or employee ranking), with optional store order count gated behind `reports.view_team_performance`.
