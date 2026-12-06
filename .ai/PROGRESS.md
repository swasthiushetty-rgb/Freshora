# PROGRESS.md

> Phase 1, Phase 2 & Phase 3 status with verified evidence.

---

| Phase / Sub-Phase | Name | Status | Summary / Evidence |
| --- | --- | --- | --- |
| **Phase 1A–1E** | Admin Panel & `database_setup.sql` | **Code & Build Verified** | Preserved under `/admin/*`. Live Supabase Admin QA pending owner verification. |
| **Phase 2A–2F** | Customer Website & `phase2_customer_migration.sql` | **Code Verified (SQL Pending Owner Run)** | Storefront at `/`; `10/10` unit tests, `0` lint errors, `vite build` pass. `phase2_customer_migration.sql` awaiting manual execution. |
| **Phase 3A** | Staff Panel Discovery & Readiness Assessment | **Completed (Awaiting Owner Approval)** | Audited `StaffRolesPage`, `AuthContext`, `database_setup.sql`, `phase2_customer_migration.sql`; mapped routes (`/staff/*`), role templates, permission matrix, PII boundaries, and minimal migration gaps. |
| **Phase 3B** | Staff Auth, Route Guard, Migration & Admin Role/Override Controls | **Code Verified (SQL Pending Owner Run)** | `phase3_staff_migration.sql`, `StaffRolesPage.jsx` extended, `admin.panel.access`/`staff.panel.access` isolated, `/staff/login`, `StaffShell`, `StaffProtectedRoute`, `/staff/profile`. |
| **Phase 3C** | Role-Based Staff Dashboard & Own Notifications | **Code & Build Verified** | `StaffDashboardPage.jsx` (`get_staff_dashboard_summary`), `StaffNotificationsPage.jsx` (`recipient_user_id = auth.uid()`). |
| **Phase 3D** | Operational Workflows (Orders, Kitchen, Inventory/Sold-Out, Support, Delivery) | **Code & Build Verified** | `StaffOrdersPages.jsx`, `KitchenQueuePage.jsx`, `StaffInventoryPage.jsx`, `StaffDeliveriesPage.jsx`, `StaffSupportPage.jsx`. |
| **Phase 3E** | Staff Activity History & Factual Performance Summaries | **Code & Build Verified** | `StaffActivityPage.jsx`, `StaffPerformancePage.jsx` (`get_staff_own_performance`, no revenue or rankings). |
| **Phase 3F** | Security/RBAC Tests, Build Regression & Handoff | **Automated Verified (Live RLS/UI QA Pending Owner)** | `eslint` (0 errors), `vitest` (14/14 -> 16/16 pass), `vite build` pass; live DB/browser checks documented in `TESTING.md`. |
| **Phase 4** | Advanced E-Commerce Features & Premium UI Expansion | **Code & Build Verified (SQL Pending Owner Run)** | `phase4_ecommerce_expansion_migration.sql`, Admin duplicate/allergens/macros/combos/category-banner/coupon-eligibility, Customer Quick View/Compare/Recently Viewed/FBT/Combos, Staff Kitchen allergen/combo sync; `16/16` unit tests & `18.08s` build pass. |
