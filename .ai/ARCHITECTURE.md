# ARCHITECTURE.md

> **Status:** All three isolated workspaces — Customer Storefront (`/`), Admin Panel (`/admin/*`), and Staff Workspace (`/staff/*`) — plus the Phase 4 Advanced E-Commerce UI & Catalog Expansion are implemented in React + Vite (`src/App.jsx`). Manual SQL execution of Phases 2–4 migration scripts in Supabase remains required before live DB testing.

---

## 1. Three-Surface Route & Auth Separation

All three surfaces share one React + Vite + React Router SPA (`src/App.jsx`) and one Supabase client (`src/lib/supabase/client.js`, publishable/anon key only), with strictly isolated auth providers, layouts, and route guards:

| Surface | Base Path | Auth Context | Layout & Guard | Target Audience |
| --- | --- | --- | --- | --- |
| **Customer Storefront** | `/` (`/menu`, `/category/:slug`, `/product/:slug`, `/offers`, `/cart`, `/wishlist`, `/checkout`, `/account/*`, `/track-order`) | `CustomerAuthProvider` | `CustomerLayout` / `CustomerProtectedRoute` | Public visitors & customers |
| **Staff Workspace** | `/staff/*` (`/staff/login`, `/staff`, `/staff/orders`, `/staff/kitchen`, `/staff/inventory`, `/staff/support`, `/staff/deliveries`, `/staff/notifications`, `/staff/activity`, `/staff/performance`, `/staff/profile`) | `StaffAuthProvider` (resolves `get_my_access()`) | `StaffShell` / `StaffProtectedRoute` (requires `staff.panel.access` + `is_active = TRUE`) | Provisioned operational staff |
| **Admin Panel** | `/admin/*` (`/admin/login`, `/admin`, `/admin/products`, `/admin/categories`, `/admin/coupons`, `/admin/staff`, etc.) | `AuthProvider` (resolves `get_my_access()`) | `AdminShell` / `ProtectedRoute` (requires `admin.panel.access` + `is_active = TRUE`) | Owner & Admin managers |

### Critical Security Boundary Gap Identified in Phase 3A
- Currently `AuthContext.jsx` grants `/admin/*` entry whenever `access.is_active && access.roles.length > 0`. Once operational staff roles (`kitchen_staff`, `delivery_staff`, `support_staff`, etc.) exist in `user_roles`, they would satisfy `roles.length > 0` unless we explicitly separate `admin.panel.access` from `staff.panel.access` in PostgreSQL and `ProtectedRoute`!
- **Proposed Fix:** Add `admin.panel.access` and `staff.panel.access` permissions (or explicit admin-eligible role check in `get_my_access()`) so operational staff can enter `/staff/*` only and are **denied** `/admin/*` even if they visit `/admin/login`.

## 2. Proposed Staff Panel Route & Module Map `[PROPOSAL]`

- `/staff/login` — Dedicated staff sign-in (`StaffLoginPage`, no public self-registration).
- `/staff` — Role-aware Staff Dashboard (shows only cards/queues matching effective permissions; zero revenue/profit metrics).
- `/staff/orders` & `/staff/orders/:orderId` — Permitted order queue & operationally masked order detail + legal status transitions.
- `/staff/kitchen` — Kitchen preparation queue (`pending`/`accepted`/`preparing`/`ready` items, quantities, BYOB/option snapshots, verified veg/non-veg & allergen disclosures; no customer address/phone/totals).
- `/staff/inventory` — Inventory balances, low-stock alerts, stock movements, atomic `adjust_inventory_stock` (w/ mandatory reason), and `staff_toggle_product_sold_out` (cannot edit price/MRP/images/catalog).
- `/staff/support` — Conditional support queue (only if `support_tickets` migration is approved).
- `/staff/deliveries` — Conditional delivery queue (only assigned deliveries, limited recipient contact/address, delivery status updates — only if in-house delivery assignment is approved).
- `/staff/notifications` — Own / permission-scoped staff notifications (`staff.notifications.view_own`).
- `/staff/activity` — Own audit work history (`activity.view_own`, derived from `actor_id = auth.uid()`).
- `/staff/performance` — Factual own work summary (counts from `order_status_history` / `stock_movements` / `delivery_assignments`, zero employee ranking or revenue).
- `/staff/profile` — Staff identity, assigned roles, account state, limited personal field edits only.

## 3. Proposed Staff Data-Flow & Permission Resolution `[PROPOSAL]`

1. **Permission Resolution (`get_my_access()`):**
   - Resolves `profiles.is_active = TRUE` AND `staff_status = 'active'` (if added) AND active `user_roles` -> `role_permissions` -> `permissions`, **plus** optional `user_permission_overrides` (`allow` / `deny`, where **explicit `deny` always wins over role grants**).
   - Revoked roles or deactivated `profiles.is_active = FALSE` block `has_permission()` / RLS / RPC calls immediately on the next database request.
2. **Staff Provisioning (`Admin -> /admin/staff`):**
   - Reuses `StaffRolesPage.jsx` extended with:
     - Role & Permission Matrix Editor (`roles` + `role_permissions` CRUD for `owner`, preventing edits to `owner` lockouts).
     - Optional User Permission Overrides (`allow` / `deny`) and account status (`invited`, `active`, `suspended`, `disabled`, `revoked`).
     - **Auth Account Provisioning Gap (`DEC-P3-007`):** Because browser Supabase client (`anon` key) cannot call `auth.admin.inviteUserByEmail()` without a `service_role` key, either (a) Owner creates the Auth user in Supabase Dashboard (like Phase 1) and assigns role/permissions in `/admin/staff`, **OR** (b) add a narrowly scoped **Supabase Edge Function** (`invite-staff-user`) holding `SUPABASE_SERVICE_ROLE_KEY` server-side that verifies caller `roles.manage` JWT before calling `auth.admin.inviteUserByEmail()`.
3. **Role-Scoped Data Minimization:**
   - Staff never query raw `orders` with unrestricted customer PII or `admin_notes` unless granted `orders.view_limited_customer_details` / `delivery.view_assigned_address`.
   - Use trusted `SECURITY DEFINER` RPCs (`get_staff_orders_queue`, `get_staff_order_detail`, `staff_transition_order_status`, `staff_toggle_product_sold_out`, `get_staff_deliveries`, `get_staff_own_performance`) so column-level PII minimization and transition guards are enforced inside PostgreSQL.
