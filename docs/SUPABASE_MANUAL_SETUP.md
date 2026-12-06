# SUPABASE_MANUAL_SETUP.md

> **Important:** **The database is NOT created until you (the project owner) execute `database_setup.sql` manually in your Supabase project.** The AI coding agent never connects to or executes SQL against your Supabase project.

---

## 1. Prerequisites

- A Supabase account and project created at [supabase.com](https://supabase.com).
- Confirm which environment you are configuring (**Development / Staging** vs **Production**). **Do NOT run unreviewed setup or test operations against the wrong Supabase project.**
- The local repository file [`database_setup.sql`](../database_setup.sql).

## 2. Step-by-Step Database Setup (SQL Editor)

1. **Open the correct Supabase project** in the Supabase Dashboard.
2. In the left sidebar, click **SQL Editor**.
3. Click **New query**.
4. Open [`database_setup.sql`](../database_setup.sql) in your local editor, select its **complete contents**, and copy them.
5. Paste the complete script into the Supabase SQL Editor.
6. **Confirm the target environment** shown at the top of the Supabase Dashboard (project name & ref) before clicking **Run**.
7. Click **Run** to execute the script manually.
8. **Inspect the output panel** for any SQL errors:
   - If the query succeeds (`Success. No rows returned` or similar), proceed to verification.
   - If an error occurs on Section 18 (`storage.buckets` or `storage.objects` permissions), see **Section 4 (Dashboard-Only / Storage Fallback)** below.

## 3. Run Verification Queries

In a new SQL Editor query, copy and uncomment the verification queries from **Section 20** of [`database_setup.sql`](../database_setup.sql) and run them to confirm:
- **Tables & RLS:** All 36 `public` tables exist and every table has `rowsecurity = true`.
- **Foreign Keys & Indexes:** Foreign keys, partial unique indexes, and search indexes are present.
- **Policies:** `public` and `storage` RLS policies are created.
- **Functions & Triggers:** `updated_at`, `handle_new_user`, `prevent_last_owner_removal`, `protect_orders_integrity`, `adjust_inventory_stock`, `transition_order_status`, `assign_user_role`, `get_my_access`, `get_admin_dashboard_summary`, and `bootstrap_first_owner` exist.
- **Storage Bucket:** `product-media` exists (`public = true`, 5 MB limit, image MIME types).
- **Safe Seeds:**
  - Parent categories = `6` (`Salads`, `Bowls`, `Wraps`, `Soups`, `Smoothies`, `Fresh Juices`)
  - Subcategories = `17`
  - Roles = `7`, Permissions = `22`, Units of measure = `7`
  - `tax_settings.is_tax_enabled = false`
  - `products` = `0`, `orders` = `0` (no fake catalog or order records)

## 4. Dashboard-Only Configuration & Checks

1. **Storage Bucket Fallback (only if Section 18 errored):**
   - Go to **Storage -> New bucket**.
   - Name: `product-media`
   - Public bucket: **ON** (per `DEC-013`, or OFF if you prefer signed URLs)
   - File size limit: `5 MB`
   - Allowed MIME types: `image/jpeg, image/png, image/webp, image/avif`
   - Re-run only the `storage.objects` policy statements from Section 18.
2. **Authentication Settings:**
   - Go to **Authentication -> Providers -> Email** and confirm Email provider is enabled.
   - Because Freshora Admin does **not** allow public self-registration for administrators, disable public signups if only admin users are testing right now (**Authentication -> Providers -> Email / User Signups**), or leave signups enabled if preparing for future customers while relying on RBAC (`user_roles`) to keep unprivileged signups out of Admin.
   - Configure **Site URL** and **Redirect URLs** (e.g., `http://localhost:5173`) under **Authentication -> URL Configuration**.

## 5. First-Owner Account Bootstrap (Mandatory)

SQL cannot securely create a Supabase Auth user with a password, and no fake admin credentials are seeded in `database_setup.sql`. Follow this controlled two-step procedure:

1. In Supabase Dashboard, go to **Authentication -> Users -> Add user -> Create new user**.
2. Enter the owner's email address and a strong password, check **Auto Confirm User**, and create the user.
3. Open **SQL Editor -> New query** and run:
   ```sql
   SELECT public.bootstrap_first_owner('owner@yourdomain.com');
   ```
   *(Replace `owner@yourdomain.com` with the exact email you just created.)*
4. **Expected result:** `Owner role granted to owner@yourdomain.com (<uuid>).`
5. **Security note:** `bootstrap_first_owner` is restricted to SQL Editor (`postgres`) only (`REVOKE ALL` from `anon` and `authenticated`) and automatically aborts if any active `owner` already exists. Once bootstrapped, manage all additional admin/staff accounts through the Admin Panel's **People & Security** module.

## 6. Phase 2 Additive Migration (`phase2_customer_migration.sql`)

After `database_setup.sql` has been executed, apply the additive Phase 2 migration in Supabase SQL Editor:
1. Open **SQL Editor -> New query** in the same Supabase project.
2. Copy the full contents of [`phase2_customer_migration.sql`](../phase2_customer_migration.sql) and click **Run**.
3. Run the commented verification queries in Section 7 of `phase2_customer_migration.sql` to verify `cart_items`, `wishlist_items`, `product_reviews`, `orders` columns, and the customer RPC functions.

## 7. Phase 3 Additive Migration (`phase3_staff_migration.sql`)

After `database_setup.sql` and `phase2_customer_migration.sql`, apply the additive Phase 3 Staff migration in Supabase SQL Editor:
1. Open **SQL Editor -> New query** in the target Supabase project.
2. Copy the full contents of [`phase3_staff_migration.sql`](../phase3_staff_migration.sql) and click **Run**.
3. Run the verification queries in Section 9 of `phase3_staff_migration.sql`.
4. To provision a staff member without exposing a `service_role` key to the browser:
   - Create the staff user in **Authentication -> Users -> Add user** (Auto Confirm User),
   - Then open `/admin/staff` as Owner to set `staff_status = 'active'`, assign role(s), and configure any per-user permission overrides.

## 8. Phase 4 Advanced E-Commerce Expansion (`phase4_ecommerce_expansion_migration.sql`)

After Phases 1–3 migrations are applied, execute [`phase4_ecommerce_expansion_migration.sql`](../phase4_ecommerce_expansion_migration.sql) in the Supabase SQL Editor to enable:
1. Category banners & circular-nesting trigger,
2. Product `inactive` status, badges, prep notes, structured allergen verification (`allergen_verified`, `allergen_note`), and `dietary_labels`,
3. Free selection allowances (`free_selections_count`) and rich option metadata,
4. `product_relations` (Related & Frequently Bought Together), `meal_combos`, and `meal_combo_items` with updated server-side cart/coupon/checkout/kitchen RPCs.

## 9. Local Environment Variables

Once the React + Vite Admin app is scaffolded (Phase 1C):
1. Copy `.env.example` to `.env.local` (or `.env`).
2. Fill in only your **public** Supabase client credentials from **Project Settings -> API**:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
3. **Never** place `SUPABASE_SERVICE_ROLE_KEY` or database passwords in `.env`, `.env.local`, frontend code, or chat.
4. **Never** commit `.env` or `.env.local` to Git.
