
-- ============================================================================
-- FRESHORA — PHASE 3: STAFF ROLES, PERMISSIONS & WORKSPACE MIGRATION
-- ============================================================================

-- 1. Extend profiles with staff metadata columns
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS staff_status TEXT NOT NULL DEFAULT 'active',
  ADD COLUMN IF NOT EXISTS department TEXT,
  ADD COLUMN IF NOT EXISTS designation TEXT,
  ADD COLUMN IF NOT EXISTS joining_date DATE;

-- 2. Seed core staff roles (idempotent)
INSERT INTO public.roles (name, code, description, is_active)
VALUES
  ('Order Manager', 'order_manager', 'View assigned orders, update order status, and manage order processing.', TRUE),
  ('Kitchen Staff', 'kitchen_staff', 'View food preparation orders, update preparation status, and mark orders ready.', TRUE),
  ('Delivery Staff', 'delivery_staff', 'View assigned deliveries, update delivery status, and view delivery routes.', TRUE),
  ('Customer Support', 'customer_support', 'View customer queries and manage customer support requests.', TRUE),
  ('Inventory Manager', 'inventory_manager', 'View inventory, update stock levels, and manage low-stock alerts.', TRUE)
ON CONFLICT (code) DO NOTHING;

-- 3. Ensure panel access permissions exist
-- The module column is mandatory in this database.
INSERT INTO public.permissions (code, module, description)
VALUES
  ('staff.panel.access', 'access', 'Access the Freshora Staff Operations workspace'),
  ('admin.panel.access', 'access', 'Access the Freshora Admin Dashboard')
ON CONFLICT (code) DO NOTHING;

-- 4. Reload Supabase API schema
NOTIFY pgrst, 'reload schema';
