# DATABASE_SCHEMA.md

> **Phase 1 SQL (`database_setup.sql`):** Consolidated baseline (36 `public` tables + `product-media` storage).
> **Phase 2 Migration (`phase2_customer_migration.sql`):** Authored & reviewed (**pending manual owner SQL execution**).
> **Phase 3 Migration (`phase3_staff_migration.sql`):** Authored & reviewed (**pending manual owner SQL execution**).
> **Phase 4 Expansion (`phase4_ecommerce_expansion_migration.sql`):** Authored & reviewed (**pending manual owner SQL execution**).

---

## 4. Phase 4 Advanced E-Commerce Expansion (`phase4_ecommerce_expansion_migration.sql`)
- **`categories`**: Added `banner_url`, `banner_storage_path`, plus recursive `trg_prevent_category_cycle` (`prevent_category_cycle()`) rejecting multi-hop parent loops.
- **`products`**: Updated status CHECK (`'draft','active','inactive','archived'`), added `badges TEXT[]`, `prep_notes TEXT`, `allergen_verified BOOLEAN DEFAULT FALSE`, `allergen_note TEXT`, `dietary_labels TEXT[]`.
- **`product_option_groups` / `product_options`**: Added `free_selections_count INTEGER DEFAULT 0` and option `description`, `image_url`, `storage_path`, `is_default`.
- **`product_relations`**: `(product_id, related_product_id, relation_type CHECK ('related','frequently_bought_together'), display_order)`.
- **`meal_combos` & `meal_combo_items`**: Bundle header (`combo_price_paise`) + child items (`quantity`) reused inside existing `cart_items` & `order_items` (`combo_id`, `combo_items_snapshot`).
- **Updated Trusted RPCs**: `revalidate_cart_items` & `place_customer_order` (free selections + combo validation), `validate_coupon_for_cart`, and `get_staff_order_detail` (`allergen_verified`, `allergen_note`, `prep_notes`, `combo_items_snapshot`).

---

## 3. Phase 3 Staff Schema Extensions (`phase3_staff_migration.sql`)

### Existing Structures Reused Without Duplication
- `profiles` (`id -> auth.users`, `is_active`, `admin_notes` protected), `roles`, `permissions`, `role_permissions`, `user_roles`, `get_my_access()`, `assign_user_role()`, `prevent_last_owner_removal()`.
- `orders`, `order_items`, `order_item_options`, `order_status_history`, `transition_order_status()` (to be extended/complemented by role-scoped `staff_transition_order_status`).
- `inventory_items`, `stock_movements`, `adjust_inventory_stock()` (atomic balance + movement + notification + audit log).
- `notifications`, `activity_logs` (append-only trigger already blocks UPDATE/DELETE).

### Verified Schema Gaps Requiring Minimal Additive Migration (`phase3_staff_migration.sql`)
1. **Account Lifecycle & Direct Permission Overrides (Minimal):**
   - `profiles.staff_status` (`TEXT DEFAULT 'none' CHECK (staff_status IN ('none','invited','active','suspended','disabled','revoked'))`) + `profiles.department (TEXT)` (or keep `is_active` synced so disabled/revoked blocks access everywhere).
   - `user_permission_overrides` (`user_id`, `permission_id`, `effect CHECK ('allow','deny')`, `reason`, `updated_by`, `updated_at`, `PK(user_id, permission_id)`) — optional if `DEC-P3-003` approved; explicit `deny` overrides role grants in `has_permission()`.
   - Granular staff permission codes seeded idempotently into `public.permissions` (e.g., `admin.panel.access`, `staff.panel.access`, `staff.dashboard.view`, `orders.view_queue`, `orders.view_assigned`, `orders.accept`, `orders.update_preparation_status`, `orders.mark_ready`, `orders.assign`, `orders.cancel`, `orders.add_internal_note`, `kitchen.queue.view`, `kitchen.preparation.start`, `kitchen.preparation.complete`, `products.view_operational`, `products.update_sold_out`, `inventory.record_waste`, `support.view_assigned`, `support.update_ticket_status`, `delivery.view_assigned`, `delivery.update_status`, `activity.view_own`, `reports.view_own_performance`, `reports.view_team_performance`) + suggested role templates (`kitchen_staff`, `delivery_staff`, `support_staff`, `store_supervisor`).
2. **Order Staff Assignment & Preparation Notes:**
   - `ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS assigned_staff_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL;`
   - `ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS assigned_delivery_staff_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL;`
   - `ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS staff_prep_notes TEXT;` (kept separate from `admin_notes` and `customer_notes`; never exposed to customers).
3. **Conditional Operational Tables (Author Only If Approved in Phase 3A Gate):**
   - **`support_tickets`** & **`support_ticket_notes`** (needed for §12 Customer Support queue, because no support ticket table exists yet): `id`, `order_id (nullable)`, `user_id (nullable)`, `customer_name`, `customer_contact_masked`, `subject`, `status ('open','in_progress','waiting','resolved')`, `assigned_to -> profiles.id`, `created_at`, `updated_at`.
   - **`delivery_assignments`** (needed for §13 Delivery workflow, if in-house delivery is approved): `id`, `order_id UNIQUE -> orders.id`, `assigned_to -> profiles.id`, `assigned_by -> profiles.id`, `status ('assigned','picked_up','delivered','failed_attempt')`, `attempt_note`, `assigned_at`, `picked_up_at`, `completed_at`.
   - **`staff_tasks`** (optional — omit unless owner explicitly requests standalone tasks beyond order/support/delivery queues).
4. **Role-Scoped RLS & Trusted RPCs (`SECURITY DEFINER`, `SET search_path = public, pg_temp`):**
   - Update `has_permission()` / `has_any_permission()` / `get_my_access()` to enforce `profiles.is_active = TRUE` + `staff_status = 'active'` (for staff) + `deny`-precedence overrides.
   - `get_staff_dashboard_summary()`, `get_staff_orders_queue()`, `get_staff_order_detail(p_order_id)`, `staff_transition_order_status(p_order_id, p_to_status, p_note, p_reason)`, `staff_assign_order(...)`, `staff_toggle_product_sold_out(p_product_id, p_is_sold_out, p_reason)`, `get_staff_deliveries()`, `staff_update_delivery_status(...)`, `get_staff_own_performance(...)`.
   - `activity_logs` policy `activity_logs_select_own`: allows `has_permission('activity.view_own')` to read ONLY rows where `actor_id = auth.uid()`.
   - `notifications` policy: staff can read/mark-read ONLY where `recipient_user_id = auth.uid()` (or permitted scope without customer PII).

---

## 1. Verified Phase 1 Schema Inventory (`database_setup.sql`)

### Ready for Phase 2 Public / Customer Reuse
- **Catalog:** `categories`, `products`, `product_images`, `product_option_groups`, `product_options`, `product_option_group_links`, `banners` (already have `anon, authenticated` SELECT on active/published rows).
- **Profiles & Addresses:** `profiles` (`id -> auth.users`, `handle_new_user()` trigger, `protect_profile_restricted_fields()` trigger), `addresses` (`user_id = auth.uid()` RLS).
- **Orders & Snapshots:** `orders`, `order_items`, `order_item_options`, `order_status_history`, `coupon_redemptions`, `payments`, `refunds`, `invoices` (immutable snapshot triggers already exist; no direct customer `INSERT` policies — intentional security).
- **Storage:** `product-media` bucket (`public = true`, 5 MB, image MIME filter).

### Verified Gaps for Phase 2 Customer Workflows
1. **Missing Tables:** `cart_items`, `wishlist_items`, `product_reviews` (none exist in `database_setup.sql`).
2. **Missing Columns on `orders`:** `idempotency_key (TEXT UNIQUE)` for duplicate-submit protection, `guest_token_hash (TEXT)` & `guest_token_expires_at (TIMESTAMPTZ)` for secure opaque guest lookup.
3. **Missing Public/Customer Read Access:**
   - `business_settings` is currently staff-only (`settings.view`). Storefront needs safe read of public config (`brand_profile`, `order_pause`, `delivery_config`, `operating_hours`) via `get_storefront_config()` RPC.
   - `delivery_zones` & `delivery_slots` are currently staff-only. Need `is_active = TRUE` read policy (or inclusion in `get_storefront_config()`).
   - `coupons` is currently staff-only. Need `get_public_offers()` & `validate_coupon_for_cart()` RPCs (avoiding raw `coupons` `anon` table SELECT so internal redemption stats stay private).
4. **Privacy Gap on `orders` (`admin_notes`):**
   - `orders_select_own_or_staff` allows `user_id = auth.uid()` to `SELECT *` from `orders`, which includes `admin_notes`. Customer UI must read orders via `get_my_orders()` / `get_my_order_detail()` RPCs (omitting `admin_notes`), and we propose either moving `admin_notes` or locking down direct customer `SELECT` on `orders` to exclude `admin_notes` cleanly.
5. **Address Default Switching:**
   - `idx_addresses_one_default` (`UNIQUE (user_id) WHERE is_default = TRUE`) fails if a second default address is inserted/updated before clearing the old one. Adding a `BEFORE INSERT OR UPDATE` trigger `sync_default_address()` makes default switching atomic.
6. **Missing Trusted Customer RPCs:**
   - `revalidate_cart_items(p_items jsonb)`
   - `validate_coupon_for_cart(p_code text, p_items jsonb)`
   - `place_customer_order(p_payload jsonb)` (transactional, idempotent, server-priced, pending/unpaid)
   - `get_my_orders()`, `get_my_order_detail(p_order_number text)`
   - `get_guest_order_detail(p_order_number text, p_tracking_token text)`

---

## 2. Proposed Additive Phase 2 Migration (`phase2_customer_migration.sql`) `[PROPOSAL]`

### 2.1 New Tables
- **`public.cart_items`**: `id (UUID PK)`, `user_id (UUID FK -> profiles.id ON DELETE CASCADE)`, `product_id (UUID FK -> products.id ON DELETE CASCADE)`, `selected_option_ids (UUID[] NOT NULL DEFAULT '{}')`, `customization_key (TEXT NOT NULL DEFAULT '')`, `quantity (INTEGER NOT NULL CHECK (quantity > 0 AND quantity <= 50))`, `created_at`, `updated_at`, `UNIQUE(user_id, product_id, customization_key)`.
  - RLS: `user_id = auth.uid()` for `SELECT`, `INSERT`, `UPDATE`, `DELETE`.
- **`public.wishlist_items`**: `user_id (UUID FK -> profiles.id ON DELETE CASCADE)`, `product_id (UUID FK -> products.id ON DELETE CASCADE)`, `created_at`, `PRIMARY KEY (user_id, product_id)`.
  - RLS: `user_id = auth.uid()` for `SELECT`, `INSERT`, `DELETE`.
- **`public.product_reviews`**: `id (UUID PK)`, `product_id (UUID FK -> products.id ON DELETE CASCADE)`, `user_id (UUID FK -> profiles.id ON DELETE CASCADE)`, `order_id (UUID FK -> orders.id ON DELETE RESTRICT)`, `rating (INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5))`, `title (TEXT NOT NULL DEFAULT '')`, `comment (TEXT NOT NULL DEFAULT '')`, `status (TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')))`, `is_verified_purchase (BOOLEAN NOT NULL DEFAULT TRUE)`, `admin_reply (TEXT)`, `created_at`, `updated_at`, `UNIQUE(user_id, product_id, order_id)`.
  - RLS: `anon`/`authenticated` `SELECT` only `status = 'approved' OR user_id = auth.uid()`; customer `INSERT` only if `user_id = auth.uid()`, `status = 'pending'`, and `order_id` belongs to `auth.uid()` with `status = 'delivered'` containing `product_id` (per `DEC-P2-004`); admin moderation via `has_any_permission(ARRAY['products.manage', 'orders.manage'])`.

### 2.2 Proposed Phase 2 RLS Matrix

| Table / RPC | Anonymous (`anon`) | Customer A (`authenticated`) | Customer B (`authenticated`) | Admin (`has_permission`) |
| --- | --- | --- | --- | --- |
| Published Catalog & Banners | Read active/published | Read active/published | Read active/published | Full CRUD per role |
| `cart_items`, `wishlist_items`, `addresses` | Denied | Own rows only (`user_id = auth.uid()`) | Denied on A's rows | Restricted (`customers.view_pii` for addresses) |
| `orders` / `get_my_orders` / `get_guest_order_detail` | Only via `get_guest_order_detail` w/ valid token | Own orders (no `admin_notes`) | Denied on A's orders | Per `orders.view` / `orders.manage` |
| `product_reviews` | Read `status = 'approved'` | Read approved + own; insert own `pending` verified purchase | Cannot edit/read A's pending/rejected reviews | Moderate status & reply |
| `place_customer_order` RPC | Allowed for guest checkout (with token return) | Allowed for own `user_id` | Isolated | N/A |
