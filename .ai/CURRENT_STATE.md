# CURRENT_STATE.md

> **Authoritative Handoff File** — Updated at the end of every work session.

---

- **Last Updated:** 2026-12-04
- **Current Project Phase:** **Phase 4 — Advanced E-Commerce Features & Premium UI Expansion (Code & Migration Complete; Manual Supabase Execution & Browser/RLS QA Pending Owner)**
- **Last Completed Milestone:** Authored [`phase4_ecommerce_expansion_migration.sql`](../phase4_ecommerce_expansion_migration.sql) and Section 8 of [`docs/SUPABASE_MANUAL_SETUP.md`](../docs/SUPABASE_MANUAL_SETUP.md); extended Admin `ProductsPage` (`MealCombosPanel`, Duplicate/Restore/`inactive`, structured Allergen Verification, 5-macro nutrition, image reorder & media reuse, Related/FBT relations), `CategoriesPage` (banner upload + cycle guard), `ProductOptionsPage` (`free_selections_count`, option images/`is_default`), and `CouponsPage` (product/category eligibility pickers); expanded Customer storefront (`QuickViewModal`, `CompareModal`, `ComboCard`, Recently Viewed, FBT/Related products, 5-macro `NutritionSummary`, `AllergenNotice` verification gating, editorial `HomePage`, removed external Unsplash placeholders in `MenuPage`); updated Staff `KitchenQueuePage` & `StaffOrderDetailPage` for allergen notes & combo breakdown; all `16/16` Vitest unit tests, ESLint (`0` errors), and Vite build (`18.08s`) pass.
- **Phase 1 SQL (`database_setup.sql`):** Consolidated baseline.
- **Phase 2–4 Additive SQL (`phase2_customer_migration.sql`, `phase3_staff_migration.sql`, `phase4_ecommerce_expansion_migration.sql`):** Authored & statically reviewed; **pending manual owner execution in Supabase SQL Editor** in order (`database_setup.sql` -> Phase 2 -> Phase 3 -> Phase 4).

## 1. Verified Implementation Summary

- **Automated Verification:** `npm.cmd run lint` passed (`0` errors, `7` `react-refresh/only-export-components` context warnings), `npm.cmd test` passed (`16/16` tests across 3 test files), and `npm.cmd run build` succeeded (`vite v7.3.8`, `1706` modules transformed, built in `18.08s`, main bundle `449.84 kB`).
- **Security Boundaries Enforced in Schema + Code:**
  1. **Workspace Isolation:** `admin.panel.access` gates `/admin/*` (`AuthContext.jsx`); `staff.panel.access` gates `/staff/*` (`StaffAuthContext.jsx` + `StaffProtectedRoute.jsx`).
  2. **Allow / Deny Precedence:** `has_permission()`, `has_any_permission()`, and `get_my_access()` evaluate explicit `deny` rows in `user_permission_overrides` above role permissions and `allow` overrides.
  3. **Profile Field Protection:** `protect_profile_restricted_fields()` prevents non-privileged users from self-escalating `is_active`, `staff_status`, or `department` while still permitting `/staff/profile` name/phone updates.
  4. **PII Minimization:** `get_staff_orders_queue`, `get_staff_order_detail`, `get_staff_deliveries`, and `support_tickets` omit/mask customer contact details and omit payment/revenue totals for non-authorized roles.

## 2. Exact Next Action

**Next Action (Owner Manual Step):**
1. Execute [`phase2_customer_migration.sql`](../phase2_customer_migration.sql) (if not yet executed) and [`phase3_staff_migration.sql`](../phase3_staff_migration.sql) manually in the Supabase SQL Editor, then run Section 9 verification queries per [`docs/SUPABASE_MANUAL_SETUP.md`](../docs/SUPABASE_MANUAL_SETUP.md).
2. Provision staff test accounts via **Authentication -> Users -> Add user**, activate & assign roles/overrides in `/admin/staff`, and run the manual RLS & responsive browser QA checklist in [`TESTING.md`](./TESTING.md).
