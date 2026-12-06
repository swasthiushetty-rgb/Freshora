# Freshora Admin Panel — User & Operations Guide

## 1. Signing In
- Visit the Admin URL (locally `http://localhost:5173/admin/login`).
- Public admin registration does not exist. Use the email/password account created in Supabase Auth and assigned a role by the Owner.
- If you see *"Administrator access not granted"*, confirm you ran `bootstrap_first_owner` (for the first owner) or ask the Owner to assign your role under **People & Security -> Staff & Roles**.

## 2. Daily Operations Overview
- **Dashboard:** Displays verified paid sales (excluding unpaid/failed/cancelled orders), AOV (only when paid orders exist), order status counts, low-stock alerts, and recent audit activity.
- **Products & Categories:** Manage draft/active/archived products, INR prices (stored in integer paise), multiple images (`product-media`), dietary/verified allergen tags, sold-out quick toggles, and food option groups (Build Your Own Bowl bases/proteins/toppings/dressings/portions).
- **Suppliers & Inventory:** Manage ingredient/packaging suppliers and record stock changes (`Received`, `Waste`, `Consumption`, `Adjustment`) using **Adjust Stock** — balances and `stock_movements` update atomically.
- **Orders & Customers:** View immutable order item/option/tax snapshots, apply legal order status transitions, and view customer history (contact & address PII requires `customers.view_pii`).
- **Delivery & Order Pause:** Use **Pause All New Orders** with a custom notice whenever the kitchen is closed or overloaded. Keep delivery zones inactive until the final kitchen address and 5 km rules are approved.
- **Finance (Tax & Invoices):** GST remains disabled until rates and registration status are verified with an Indian tax advisor.
- **Activity Logs & Notifications:** Review automated low-stock alerts and append-only audit trails.
