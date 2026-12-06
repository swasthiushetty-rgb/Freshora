# TASKS.md

> Phase 1–3 task register.

| ID | Phase | Task | Priority | Status | Files / Deliverables | Evidence |
| --- | --- | --- | --- | --- | --- | --- |
| **T-1E-02** | 1E | Run `lint`, `test`, `build` | P0 | **Done** | `package-lock.json`, `dist/` | Verified via `npm.cmd` |
| **T-2B-01..2F-01** | 2 | Author `phase2_customer_migration.sql` & Customer Storefront (`/`) | P0 | **Done (SQL Pending Owner Run)** | `phase2_customer_migration.sql`, `src/features/*` | `eslint` 0 errors, `vitest` 10/10 pass, `vite build` pass |
| **T-3A-01** | 3A | Inspect `StaffRolesPage`, `AuthContext`, `permissions.js`, SQL & `.ai/` for Phase 3 readiness | P0 | **Done** | `.ai/*` | Read files + ran `npm.cmd run lint` & `npm.cmd test` on 2026-12-04 |
| **T-3A-02** | 3A | Document `/staff/*` route map, role/permission matrix & `phase3_staff_migration.sql` proposal | P0 | **Done** | `.ai/ARCHITECTURE.md`, `.ai/DATABASE_SCHEMA.md`, `.ai/DECISIONS.md` | Documented for owner review |
| **T-3A-03** | 3A | Owner approval of `DEC-P3-001`–`DEC-P3-007` & minimal migration scope | P0 | **Done** | `.ai/DECISIONS.md` | Confirmed by owner on 2026-12-04 (`confirm`) |
| **T-3B-01** | 3B | Author `phase3_staff_migration.sql` + extend Admin `/admin/staff` (custom roles, overrides, lifecycle status) | P0 | **Done (SQL Pending Owner Run)** | `phase3_staff_migration.sql`, `src/features/staff-management/StaffRolesPage.jsx`, `docs/SUPABASE_MANUAL_SETUP.md` | Static SQL review + React build |
| **T-3B-02** | 3B | Isolate `admin.panel.access` vs `staff.panel.access` & build `/staff/login`, `StaffShell`, `StaffProtectedRoute`, `/staff/profile` | P0 | **Done** | `src/App.jsx`, `src/features/auth/AuthContext.jsx`, `src/features/staff-auth/*`, `src/components/staff/*`, `src/routes/StaffProtectedRoute.jsx`, `src/features/staff-profile/*` | Verified by `lint`, `test`, `build` |
| **T-3C-01** | 3C | Build role-scoped Staff Dashboard & own Notifications | P0 | **Done** | `src/features/staff-dashboard/*`, `src/features/staff-notifications/*` | Verified by `lint`, `test`, `build` |
| **T-3D-01** | 3D | Build Staff Orders, Kitchen Queue, Product Sold-Out & Inventory ops, Support & Delivery queues | P0 | **Done** | `src/features/staff-orders/*`, `src/features/kitchen-operations/*`, `src/features/staff-inventory/*`, `src/features/staff-support/*`, `src/features/staff-deliveries/*` | Verified by `lint`, `test`, `build` |
| **T-3E-01** | 3E | Build Staff Own Activity History & Factual Performance Summary | P0 | **Done** | `src/features/staff-activity/*`, `src/features/staff-performance/*` | Verified by `lint`, `test`, `build` |
| **T-3F-01** | 3F | Run unit tests, `lint`/`test`/`build` & update `.ai/`; document manual live SQL/RLS QA | P0 | **Done (Live SQL/Browser QA Pending Owner)** | `src/lib/__tests__/staffPermissions.test.js`, `.ai/*` | `eslint` 0 errors, `vitest` 14/14 pass, `vite build` pass |
| **T-4-01** | 4 | Author `phase4_ecommerce_expansion_migration.sql` (combos, relations, allergen verification, category banner/cycle, free option allowance) | P0 | **Done (SQL Pending Owner Run)** | `phase4_ecommerce_expansion_migration.sql`, `docs/SUPABASE_MANUAL_SETUP.md` | Static SQL review + RPC integration |
| **T-4-02** | 4 | Extend Admin Catalog, Categories, Product Options, Coupons & Meal Combos UI | P0 | **Done** | `ProductsPage.jsx`, `MealCombosPanel.jsx`, `CategoriesPage.jsx`, `ProductOptionsPage.jsx`, `CouponsPage.jsx` | Verified by `lint` + `build` |
| **T-4-03** | 4 | Build Customer Quick View, Compare, Recently Viewed, FBT/Related, Combos, Editorial Homepage & Kitchen allergen/combo sync | P0 | **Done** | `StorefrontWidgets.jsx`, `storefrontState.js`, `HomePage.jsx`, `MenuPage.jsx`, `ProductDetailPage.jsx`, `CartContext.jsx`, `KitchenQueuePage.jsx` | Verified by `lint`, `test` (16/16), `build` (`18.08s`) |
