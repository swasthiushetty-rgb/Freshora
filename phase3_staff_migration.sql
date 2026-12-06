-- ============================================================================
-- FRESHORA — PHASE 3 ADDITIVE STAFF PANEL & RBAC MIGRATION SCRIPT
-- ============================================================================
-- Purpose:
--   Extends Phase 1 & Phase 2 schemas with:
--     1. Staff account lifecycle (`profiles.staff_status`, `department`).
--     2. Per-user permission overrides (`user_permission_overrides` with
--        explicit DENY precedence over role grants).
--     3. Strict Admin vs Staff workspace separation (`admin.panel.access` vs
--        `staff.panel.access`) and granular operational staff permissions +
--        suggested role templates.
--     4. Order staff assignment & prep notes (`orders.assigned_staff_id`,
--        `assigned_delivery_staff_id`, `staff_prep_notes`).
--     5. Minimal `support_tickets` / `support_ticket_notes` and
--        `delivery_assignments` tables with least-privilege RLS.
--     6. Role-scoped, PII-minimized SECURITY DEFINER RPCs for staff orders,
--        kitchen prep, sold-out toggle, deliveries, support, dashboard, and
--        factual own performance summaries.
--
-- Safety Rules:
--   - Additive and idempotent ONLY. Execute manually in Supabase SQL Editor
--     AFTER `database_setup.sql` and `phase2_customer_migration.sql`.
--   - Never introduces payment gateway logic or weakens owner/customer RLS.
-- ============================================================================

BEGIN;

-- ============================================================================
-- 1. Staff Lifecycle Fields on `profiles` & Direct Permission Overrides
-- ============================================================================
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS staff_status TEXT NOT NULL DEFAULT 'none'
    CHECK (staff_status IN ('none', 'invited', 'active', 'suspended', 'disabled', 'revoked')),
  ADD COLUMN IF NOT EXISTS department TEXT NOT NULL DEFAULT '';

-- Backfill existing active role holders to 'active' staff_status safely
UPDATE public.profiles p
SET staff_status = 'active'
WHERE p.staff_status = 'none'
  AND p.is_active = TRUE
  AND EXISTS (
    SELECT 1 FROM public.user_roles ur
    WHERE ur.user_id = p.id AND ur.is_active = TRUE
  );

CREATE TABLE IF NOT EXISTS public.user_permission_overrides (
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  permission_id UUID NOT NULL REFERENCES public.permissions(id) ON DELETE CASCADE,
  effect TEXT NOT NULL CHECK (effect IN ('allow', 'deny')),
  reason TEXT NOT NULL DEFAULT '',
  updated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, permission_id)
);

-- ============================================================================
-- 2. Order Staff Assignment & Operational Support / Delivery Tables
-- ============================================================================
ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS assigned_staff_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS assigned_delivery_staff_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS staff_prep_notes TEXT;

CREATE INDEX IF NOT EXISTS idx_orders_assigned_staff ON public.orders (assigned_staff_id, status);
CREATE INDEX IF NOT EXISTS idx_orders_assigned_delivery ON public.orders (assigned_delivery_staff_id, status);

CREATE TABLE IF NOT EXISTS public.support_tickets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_number TEXT NOT NULL UNIQUE,
  order_id UUID REFERENCES public.orders(id) ON DELETE SET NULL,
  user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  customer_name TEXT NOT NULL DEFAULT '',
  customer_contact_masked TEXT NOT NULL DEFAULT '',
  subject TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'in_progress', 'waiting', 'resolved')),
  assigned_to UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.support_ticket_notes (
  id BIGSERIAL PRIMARY KEY,
  ticket_id UUID NOT NULL REFERENCES public.support_tickets(id) ON DELETE CASCADE,
  author_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  note TEXT NOT NULL,
  is_internal BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.delivery_assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL UNIQUE REFERENCES public.orders(id) ON DELETE CASCADE,
  assigned_to UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  assigned_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  status TEXT NOT NULL DEFAULT 'assigned' CHECK (status IN ('assigned', 'picked_up', 'delivered', 'failed_attempt')),
  attempt_note TEXT NOT NULL DEFAULT '',
  assigned_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  picked_up_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_support_tickets_assigned ON public.support_tickets (assigned_to, status);
CREATE INDEX IF NOT EXISTS idx_delivery_assignments_staff ON public.delivery_assignments (assigned_to, status);

-- Triggers
DROP TRIGGER IF EXISTS trg_user_perm_overrides_updated_at ON public.user_permission_overrides;
CREATE TRIGGER trg_user_perm_overrides_updated_at
  BEFORE UPDATE ON public.user_permission_overrides
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_support_tickets_updated_at ON public.support_tickets;
CREATE TRIGGER trg_support_tickets_updated_at
  BEFORE UPDATE ON public.support_tickets
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_delivery_assignments_updated_at ON public.delivery_assignments;
CREATE TRIGGER trg_delivery_assignments_updated_at
  BEFORE UPDATE ON public.delivery_assignments
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Prevent staff from self-modifying staff_status / department
CREATE OR REPLACE FUNCTION public.protect_profile_restricted_fields()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND NOT public.has_permission('roles.manage') THEN
    IF NEW.is_active IS DISTINCT FROM OLD.is_active THEN
      RAISE EXCEPTION 'Only an authorized administrator can change account active status.';
    END IF;
    IF NEW.staff_status IS DISTINCT FROM OLD.staff_status OR NEW.department IS DISTINCT FROM OLD.department THEN
      RAISE EXCEPTION 'Only an authorized administrator can change staff lifecycle state or department.';
    END IF;
    IF NEW.admin_notes IS DISTINCT FROM OLD.admin_notes AND NOT public.has_permission('customers.view') THEN
      RAISE EXCEPTION 'Insufficient permission to edit admin_notes.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

-- ============================================================================
-- 3. Seed Granular Phase 3 Permissions & Role Templates (Idempotent)
-- ============================================================================
INSERT INTO public.permissions (code, module, description) VALUES
  ('admin.panel.access', 'access', 'Access the /admin management workspace'),
  ('staff.panel.access', 'access', 'Access the /staff operational workspace'),
  ('staff.dashboard.view', 'staff', 'View role-scoped staff dashboard'),
  ('staff.notifications.view_own', 'staff', 'View and acknowledge own staff notifications'),
  ('orders.view_queue', 'orders', 'View shared operational order queue'),
  ('orders.view_assigned', 'orders', 'View orders assigned to self'),
  ('orders.view_limited_customer_details', 'orders', 'View limited customer name/contact for operational fulfillment'),
  ('orders.accept', 'orders', 'Accept pending orders'),
  ('orders.update_preparation_status', 'orders', 'Move orders to preparing state'),
  ('orders.mark_ready', 'orders', 'Mark orders ready for dispatch'),
  ('orders.assign', 'orders', 'Assign orders and deliveries to staff members'),
  ('orders.cancel', 'orders', 'Cancel or reject orders with mandatory reason'),
  ('orders.add_internal_note', 'orders', 'Add staff preparation notes on orders'),
  ('kitchen.queue.view', 'kitchen', 'View kitchen preparation queue (no customer PII)'),
  ('kitchen.preparation.start', 'kitchen', 'Start preparing accepted orders'),
  ('kitchen.preparation.complete', 'kitchen', 'Mark prepared orders ready'),
  ('products.view_operational', 'products', 'View operational product availability'),
  ('products.update_sold_out', 'products', 'Toggle product sold-out availability with reason'),
  ('inventory.record_waste', 'inventory', 'Record inventory waste movements'),
  ('support.view_assigned', 'support', 'View assigned customer support tickets'),
  ('support.add_internal_note', 'support', 'Add internal notes to support tickets'),
  ('support.update_ticket_status', 'support', 'Update support ticket status'),
  ('delivery.view_assigned', 'delivery', 'View deliveries assigned to self'),
  ('delivery.view_assigned_address', 'delivery', 'View recipient contact & address for assigned deliveries only'),
  ('delivery.update_status', 'delivery', 'Update assigned delivery status'),
  ('activity.view_own', 'activity', 'View own operational activity history'),
  ('reports.view_own_performance', 'reports', 'View own factual performance counts'),
  ('reports.view_team_performance', 'reports', 'View supervisor team summary counts')
ON CONFLICT (code) DO NOTHING;

-- Suggested Staff Role Templates (Admin-configurable in /admin/staff)
INSERT INTO public.roles (code, name, description, is_system) VALUES
  ('kitchen_staff', 'Kitchen Staff', 'Preparation queue, kitchen status updates, and allergen visibility without customer PII.', TRUE),
  ('inventory_staff', 'Inventory Staff', 'Operational stock monitoring, adjustments, waste recording, and sold-out controls.', TRUE),
  ('support_staff', 'Customer Support', 'Assigned support queue, limited order summary, and internal support notes.', TRUE),
  ('delivery_staff', 'Delivery Staff', 'Assigned deliveries, limited recipient delivery details, and delivery completion updates.', TRUE),
  ('store_supervisor', 'Store Supervisor', 'Coordinates order queues, assignments, kitchen/inventory oversight, and team summaries.', TRUE)
ON CONFLICT (code) DO NOTHING;

-- Grant admin.panel.access to Phase 1 admin roles
INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM public.roles r
JOIN public.permissions p ON p.code = 'admin.panel.access'
WHERE r.code IN ('owner', 'store_manager', 'catalog_manager', 'inventory_manager', 'order_manager', 'finance_manager', 'content_manager')
ON CONFLICT DO NOTHING;

-- Grant staff.panel.access + operational defaults to Order Manager & Store Manager
INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM public.roles r
JOIN public.permissions p ON p.code IN (
  'staff.panel.access', 'staff.dashboard.view', 'staff.notifications.view_own',
  'orders.view_queue', 'orders.accept', 'orders.update_preparation_status',
  'orders.mark_ready', 'orders.assign', 'orders.add_internal_note',
  'activity.view_own', 'reports.view_own_performance', 'reports.view_team_performance'
)
WHERE r.code IN ('store_manager', 'store_supervisor')
ON CONFLICT DO NOTHING;

INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM public.roles r
JOIN public.permissions p ON p.code IN (
  'staff.panel.access', 'staff.dashboard.view', 'staff.notifications.view_own',
  'orders.view_queue', 'orders.view_assigned', 'orders.view_limited_customer_details',
  'orders.accept', 'orders.mark_ready', 'orders.add_internal_note',
  'activity.view_own', 'reports.view_own_performance'
)
WHERE r.code = 'order_manager'
ON CONFLICT DO NOTHING;

INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM public.roles r
JOIN public.permissions p ON p.code IN (
  'staff.panel.access', 'staff.dashboard.view', 'staff.notifications.view_own',
  'kitchen.queue.view', 'kitchen.preparation.start', 'kitchen.preparation.complete',
  'orders.add_internal_note', 'products.view_operational',
  'activity.view_own', 'reports.view_own_performance'
)
WHERE r.code = 'kitchen_staff'
ON CONFLICT DO NOTHING;

INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM public.roles r
JOIN public.permissions p ON p.code IN (
  'staff.panel.access', 'staff.dashboard.view', 'staff.notifications.view_own',
  'inventory.view', 'inventory.adjust', 'inventory.record_waste',
  'products.view_operational', 'products.update_sold_out',
  'activity.view_own', 'reports.view_own_performance'
)
WHERE r.code = 'inventory_staff'
ON CONFLICT DO NOTHING;

INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM public.roles r
JOIN public.permissions p ON p.code IN (
  'staff.panel.access', 'staff.dashboard.view', 'staff.notifications.view_own',
  'support.view_assigned', 'support.add_internal_note', 'support.update_ticket_status',
  'orders.view_assigned', 'orders.view_limited_customer_details',
  'activity.view_own', 'reports.view_own_performance'
)
WHERE r.code = 'support_staff'
ON CONFLICT DO NOTHING;

INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM public.roles r
JOIN public.permissions p ON p.code IN (
  'staff.panel.access', 'staff.dashboard.view', 'staff.notifications.view_own',
  'delivery.view_assigned', 'delivery.view_assigned_address', 'delivery.update_status',
  'activity.view_own', 'reports.view_own_performance'
)
WHERE r.code = 'delivery_staff'
ON CONFLICT DO NOTHING;

-- ============================================================================
-- 4. Updated Permission Resolution (Explicit DENY Overrides Role Grants)
-- ============================================================================
CREATE OR REPLACE FUNCTION public.is_active_staff(p_user_id UUID DEFAULT auth.uid())
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles p
    JOIN public.user_roles ur ON ur.user_id = p.id
    JOIN public.roles r ON r.id = ur.role_id
    WHERE p.id = p_user_id
      AND p.is_active = TRUE
      AND p.staff_status IN ('active', 'none')
      AND ur.is_active = TRUE
      AND r.is_active = TRUE
  );
$$;

CREATE OR REPLACE FUNCTION public.has_permission(p_permission_code TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_active BOOLEAN;
  v_staff_status TEXT;
  v_override TEXT;
BEGIN
  IF v_uid IS NULL THEN
    RETURN FALSE;
  END IF;

  SELECT is_active, staff_status INTO v_active, v_staff_status
  FROM public.profiles
  WHERE id = v_uid;

  IF NOT FOUND OR NOT v_active OR v_staff_status IN ('invited', 'suspended', 'disabled', 'revoked') THEN
    RETURN FALSE;
  END IF;

  IF public.is_owner(v_uid) THEN
    RETURN TRUE;
  END IF;

  -- Check direct per-user override first (explicit DENY takes precedence)
  SELECT uo.effect INTO v_override
  FROM public.user_permission_overrides uo
  JOIN public.permissions perm ON perm.id = uo.permission_id
  WHERE uo.user_id = v_uid AND perm.code = p_permission_code;

  IF v_override = 'deny' THEN
    RETURN FALSE;
  ELSIF v_override = 'allow' THEN
    RETURN TRUE;
  END IF;

  RETURN EXISTS (
    SELECT 1
    FROM public.user_roles ur
    JOIN public.roles r ON r.id = ur.role_id
    JOIN public.role_permissions rp ON rp.role_id = r.id
    JOIN public.permissions perm ON perm.id = rp.permission_id
    WHERE ur.user_id = v_uid
      AND ur.is_active = TRUE
      AND r.is_active = TRUE
      AND perm.code = p_permission_code
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.has_any_permission(p_permission_codes TEXT[])
RETURNS BOOLEAN
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_code TEXT;
BEGIN
  IF auth.uid() IS NULL OR p_permission_codes IS NULL THEN
    RETURN FALSE;
  END IF;
  FOREACH v_code IN ARRAY p_permission_codes
  LOOP
    IF public.has_permission(v_code) THEN
      RETURN TRUE;
    END IF;
  END LOOP;
  RETURN FALSE;
END;
$$;

CREATE OR REPLACE FUNCTION public.get_my_access()
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_profile RECORD;
  v_roles TEXT[];
  v_permissions TEXT[];
BEGIN
  IF v_uid IS NULL THEN
    RETURN jsonb_build_object('authenticated', FALSE, 'roles', '[]'::jsonb, 'permissions', '[]'::jsonb);
  END IF;

  SELECT id, email, full_name, phone, is_active, staff_status, department, created_at
  INTO v_profile
  FROM public.profiles
  WHERE id = v_uid;

  IF NOT FOUND OR v_profile.is_active = FALSE OR v_profile.staff_status IN ('invited', 'suspended', 'disabled', 'revoked') THEN
    RETURN jsonb_build_object(
      'authenticated', TRUE,
      'is_active', FALSE,
      'staff_status', COALESCE(v_profile.staff_status, 'disabled'),
      'roles', '[]'::jsonb,
      'permissions', '[]'::jsonb
    );
  END IF;

  SELECT COALESCE(array_agg(DISTINCT r.code), '{}')
  INTO v_roles
  FROM public.user_roles ur
  JOIN public.roles r ON r.id = ur.role_id
  WHERE ur.user_id = v_uid AND ur.is_active = TRUE AND r.is_active = TRUE;

  IF 'owner' = ANY(v_roles) THEN
    SELECT COALESCE(array_agg(perm.code ORDER BY perm.code), '{}')
    INTO v_permissions
    FROM public.permissions perm;
  ELSE
    SELECT COALESCE(array_agg(DISTINCT code ORDER BY code), '{}')
    INTO v_permissions
    FROM (
      SELECT perm.code
      FROM public.user_roles ur
      JOIN public.roles r ON r.id = ur.role_id
      JOIN public.role_permissions rp ON rp.role_id = r.id
      JOIN public.permissions perm ON perm.id = rp.permission_id
      WHERE ur.user_id = v_uid AND ur.is_active = TRUE AND r.is_active = TRUE
      UNION
      SELECT perm.code
      FROM public.user_permission_overrides uo
      JOIN public.permissions perm ON perm.id = uo.permission_id
      WHERE uo.user_id = v_uid AND uo.effect = 'allow'
    ) granted
    WHERE code NOT IN (
      SELECT perm.code
      FROM public.user_permission_overrides uo
      JOIN public.permissions perm ON perm.id = uo.permission_id
      WHERE uo.user_id = v_uid AND uo.effect = 'deny'
    );
  END IF;

  RETURN jsonb_build_object(
    'authenticated', TRUE,
    'is_active', TRUE,
    'staff_status', v_profile.staff_status,
    'profile', jsonb_build_object(
      'id', v_profile.id,
      'email', v_profile.email,
      'full_name', v_profile.full_name,
      'phone', v_profile.phone,
      'department', v_profile.department,
      'staff_status', v_profile.staff_status,
      'created_at', v_profile.created_at
    ),
    'roles', to_jsonb(v_roles),
    'permissions', to_jsonb(v_permissions)
  );
END;
$$;

-- ============================================================================
-- 5. RLS Policies for New & Extended Staff Tables
-- ============================================================================
ALTER TABLE public.user_permission_overrides ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.support_tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.support_ticket_notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.delivery_assignments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS user_perm_overrides_read ON public.user_permission_overrides;
CREATE POLICY user_perm_overrides_read ON public.user_permission_overrides
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.has_permission('roles.manage'));

DROP POLICY IF EXISTS user_perm_overrides_manage ON public.user_permission_overrides;
CREATE POLICY user_perm_overrides_manage ON public.user_permission_overrides
  FOR ALL TO authenticated
  USING (public.has_permission('roles.manage'))
  WITH CHECK (public.has_permission('roles.manage'));

DROP POLICY IF EXISTS support_tickets_staff_read ON public.support_tickets;
CREATE POLICY support_tickets_staff_read ON public.support_tickets
  FOR SELECT TO authenticated
  USING (
    (assigned_to = auth.uid() AND public.has_permission('support.view_assigned'))
    OR public.has_permission('orders.assign')
  );

DROP POLICY IF EXISTS support_tickets_supervisor_manage ON public.support_tickets;
CREATE POLICY support_tickets_supervisor_manage ON public.support_tickets
  FOR ALL TO authenticated
  USING (public.has_permission('orders.assign'))
  WITH CHECK (public.has_permission('orders.assign'));

DROP POLICY IF EXISTS support_notes_staff_read ON public.support_ticket_notes;
CREATE POLICY support_notes_staff_read ON public.support_ticket_notes
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.support_tickets t
      WHERE t.id = ticket_id
        AND ((t.assigned_to = auth.uid() AND public.has_permission('support.view_assigned')) OR public.has_permission('orders.assign'))
    )
  );

DROP POLICY IF EXISTS delivery_assign_staff_read ON public.delivery_assignments;
CREATE POLICY delivery_assign_staff_read ON public.delivery_assignments
  FOR SELECT TO authenticated
  USING (
    (assigned_to = auth.uid() AND public.has_permission('delivery.view_assigned'))
    OR public.has_permission('orders.assign')
  );

-- Allow staff with activity.view_own to read ONLY their own activity logs
DROP POLICY IF EXISTS activity_logs_read_own_staff ON public.activity_logs;
CREATE POLICY activity_logs_read_own_staff ON public.activity_logs
  FOR SELECT TO authenticated
  USING (actor_id = auth.uid() AND public.has_permission('activity.view_own'));

-- Allow staff with staff.notifications.view_own to read/acknowledge ONLY their own notifications
DROP POLICY IF EXISTS notifications_staff_own_read ON public.notifications;
CREATE POLICY notifications_staff_own_read ON public.notifications
  FOR SELECT TO authenticated
  USING (recipient_user_id = auth.uid() AND public.has_permission('staff.notifications.view_own'));

DROP POLICY IF EXISTS notifications_staff_own_update ON public.notifications;
CREATE POLICY notifications_staff_own_update ON public.notifications
  FOR UPDATE TO authenticated
  USING (recipient_user_id = auth.uid() AND public.has_permission('staff.notifications.view_own'))
  WITH CHECK (recipient_user_id = auth.uid() AND public.has_permission('staff.notifications.view_own'));

-- ============================================================================
-- 6. Admin Provisioning RPCs (Owner-Only)
-- ============================================================================
CREATE OR REPLACE FUNCTION public.admin_upsert_role_permissions(
  p_role_code TEXT,
  p_role_name TEXT,
  p_description TEXT,
  p_permission_codes TEXT[]
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_role_id UUID;
  v_actor_email TEXT;
BEGIN
  IF NOT public.has_permission('roles.manage') THEN
    RAISE EXCEPTION 'Permission denied: roles.manage required.';
  END IF;

  IF trim(COALESCE(p_role_code, '')) = '' OR trim(COALESCE(p_role_name, '')) = '' THEN
    RAISE EXCEPTION 'Role code and name are required.';
  END IF;

  IF p_role_code = 'owner' THEN
    RAISE EXCEPTION 'Built-in owner permissions cannot be restricted.';
  END IF;

  INSERT INTO public.roles (code, name, description, is_system, is_active)
  VALUES (lower(trim(p_role_code)), trim(p_role_name), COALESCE(trim(p_description), ''), FALSE, TRUE)
  ON CONFLICT (code) DO UPDATE
    SET name = EXCLUDED.name,
        description = EXCLUDED.description
  RETURNING id INTO v_role_id;

  DELETE FROM public.role_permissions WHERE role_id = v_role_id;

  INSERT INTO public.role_permissions (role_id, permission_id)
  SELECT v_role_id, perm.id
  FROM public.permissions perm
  WHERE perm.code = ANY(COALESCE(p_permission_codes, '{}'));

  SELECT email INTO v_actor_email FROM public.profiles WHERE id = v_uid;
  INSERT INTO public.activity_logs (actor_id, actor_email_snapshot, action, entity_type, entity_id, metadata)
  VALUES (
    v_uid, v_actor_email, 'upsert_role_permissions', 'roles', v_role_id::TEXT,
    jsonb_build_object('role_code', lower(trim(p_role_code)), 'permission_count', COALESCE(array_length(p_permission_codes, 1), 0))
  );

  RETURN jsonb_build_object('role_id', v_role_id, 'code', lower(trim(p_role_code)));
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_set_user_permission_override(
  p_target_user_id UUID,
  p_permission_code TEXT,
  p_effect TEXT,
  p_reason TEXT DEFAULT ''
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_perm_id UUID;
  v_actor_email TEXT;
BEGIN
  IF NOT public.has_permission('roles.manage') THEN
    RAISE EXCEPTION 'Permission denied: roles.manage required.';
  END IF;

  SELECT id INTO v_perm_id FROM public.permissions WHERE code = p_permission_code;
  IF v_perm_id IS NULL THEN
    RAISE EXCEPTION 'Unknown permission code "%".', p_permission_code;
  END IF;

  IF p_effect = 'clear' THEN
    DELETE FROM public.user_permission_overrides
    WHERE user_id = p_target_user_id AND permission_id = v_perm_id;
  ELSIF p_effect IN ('allow', 'deny') THEN
    INSERT INTO public.user_permission_overrides (user_id, permission_id, effect, reason, updated_by)
    VALUES (p_target_user_id, v_perm_id, p_effect, COALESCE(trim(p_reason), ''), v_uid)
    ON CONFLICT (user_id, permission_id) DO UPDATE
      SET effect = EXCLUDED.effect,
          reason = EXCLUDED.reason,
          updated_by = EXCLUDED.updated_by,
          updated_at = NOW();
  ELSE
    RAISE EXCEPTION 'Invalid override effect "%". Use allow, deny, or clear.', p_effect;
  END IF;

  SELECT email INTO v_actor_email FROM public.profiles WHERE id = v_uid;
  INSERT INTO public.activity_logs (actor_id, actor_email_snapshot, action, entity_type, entity_id, metadata)
  VALUES (
    v_uid, v_actor_email, 'set_user_permission_override', 'user_permission_overrides', p_target_user_id::TEXT,
    jsonb_build_object('permission', p_permission_code, 'effect', p_effect)
  );

  RETURN jsonb_build_object('user_id', p_target_user_id, 'permission', p_permission_code, 'effect', p_effect);
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_update_staff_status(
  p_target_user_id UUID,
  p_staff_status TEXT,
  p_department TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_actor_email TEXT;
  v_next_active BOOLEAN;
BEGIN
  IF NOT public.has_permission('roles.manage') THEN
    RAISE EXCEPTION 'Permission denied: roles.manage required.';
  END IF;

  IF p_target_user_id = v_uid AND p_staff_status IN ('suspended', 'disabled', 'revoked') THEN
    RAISE EXCEPTION 'Cannot disable or revoke your own active account.';
  END IF;

  IF p_staff_status NOT IN ('none', 'invited', 'active', 'suspended', 'disabled', 'revoked') THEN
    RAISE EXCEPTION 'Invalid staff_status "%".', p_staff_status;
  END IF;

  v_next_active := p_staff_status IN ('active', 'none', 'invited');

  UPDATE public.profiles
  SET staff_status = p_staff_status,
      is_active = v_next_active,
      department = COALESCE(p_department, department)
  WHERE id = p_target_user_id;

  IF p_staff_status IN ('disabled', 'revoked') THEN
    UPDATE public.user_roles
    SET is_active = FALSE, revoked_at = NOW()
    WHERE user_id = p_target_user_id AND is_active = TRUE;
  END IF;

  SELECT email INTO v_actor_email FROM public.profiles WHERE id = v_uid;
  INSERT INTO public.activity_logs (actor_id, actor_email_snapshot, action, entity_type, entity_id, metadata)
  VALUES (
    v_uid, v_actor_email, 'update_staff_status', 'profiles', p_target_user_id::TEXT,
    jsonb_build_object('staff_status', p_staff_status)
  );

  INSERT INTO public.notifications (recipient_user_id, type, title, body, entity_type, entity_id)
  VALUES (
    p_target_user_id,
    'account_status',
    'Staff account access updated',
    format('Your account status is now: %s.', p_staff_status),
    'profiles',
    p_target_user_id::TEXT
  );

  RETURN jsonb_build_object('user_id', p_target_user_id, 'staff_status', p_staff_status);
END;
$$;

-- ============================================================================
-- 7. Role-Scoped, PII-Minimized Staff Operational RPCs
-- ============================================================================

-- 7.1 Staff Dashboard Summary (no revenue/profit metrics)
CREATE OR REPLACE FUNCTION public.get_staff_dashboard_summary()
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_assigned_orders INTEGER := 0;
  v_queue_pending INTEGER := 0;
  v_kitchen_waiting INTEGER := 0;
  v_kitchen_preparing INTEGER := 0;
  v_low_stock INTEGER := 0;
  v_assigned_deliveries INTEGER := 0;
  v_open_tickets INTEGER := 0;
  v_unread_notifications INTEGER := 0;
BEGIN
  IF NOT public.has_any_permission(ARRAY['staff.panel.access', 'staff.dashboard.view']) THEN
    RAISE EXCEPTION 'Permission denied: staff access required.';
  END IF;

  IF public.has_permission('orders.view_assigned') THEN
    SELECT COUNT(*) INTO v_assigned_orders
    FROM public.orders
    WHERE assigned_staff_id = v_uid AND status NOT IN ('delivered', 'cancelled', 'rejected');
  END IF;

  IF public.has_permission('orders.view_queue') THEN
    SELECT COUNT(*) INTO v_queue_pending FROM public.orders WHERE status = 'pending';
  END IF;

  IF public.has_permission('kitchen.queue.view') THEN
    SELECT
      COUNT(*) FILTER (WHERE status = 'accepted'),
      COUNT(*) FILTER (WHERE status = 'preparing')
    INTO v_kitchen_waiting, v_kitchen_preparing
    FROM public.orders;
  END IF;

  IF public.has_permission('inventory.view') THEN
    SELECT COUNT(*) INTO v_low_stock
    FROM public.inventory_items
    WHERE is_active = TRUE AND quantity <= low_stock_threshold;
  END IF;

  IF public.has_permission('delivery.view_assigned') THEN
    SELECT COUNT(*) INTO v_assigned_deliveries
    FROM public.delivery_assignments
    WHERE assigned_to = v_uid AND status IN ('assigned', 'picked_up');
  END IF;

  IF public.has_permission('support.view_assigned') THEN
    SELECT COUNT(*) INTO v_open_tickets
    FROM public.support_tickets
    WHERE assigned_to = v_uid AND status <> 'resolved';
  END IF;

  SELECT COUNT(*) INTO v_unread_notifications
  FROM public.notifications
  WHERE recipient_user_id = v_uid AND is_read = FALSE;

  RETURN jsonb_build_object(
    'assigned_orders', v_assigned_orders,
    'queue_pending', v_queue_pending,
    'kitchen_waiting', v_kitchen_waiting,
    'kitchen_preparing', v_kitchen_preparing,
    'low_stock_items', v_low_stock,
    'assigned_deliveries', v_assigned_deliveries,
    'open_support_tickets', v_open_tickets,
    'unread_notifications', v_unread_notifications
  );
END;
$$;

-- 7.2 Role-Scoped Staff Orders / Kitchen Queue (PII & Price Minimized)
CREATE OR REPLACE FUNCTION public.get_staff_orders_queue(p_mode TEXT DEFAULT 'orders')
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_can_queue BOOLEAN := public.has_permission('orders.view_queue');
  v_can_assigned BOOLEAN := public.has_permission('orders.view_assigned');
  v_can_kitchen BOOLEAN := public.has_permission('kitchen.queue.view');
  v_can_customer BOOLEAN := public.has_permission('orders.view_limited_customer_details');
BEGIN
  IF p_mode = 'kitchen' THEN
    IF NOT v_can_kitchen THEN
      RAISE EXCEPTION 'Permission denied: kitchen.queue.view required.';
    END IF;
    RETURN COALESCE((
      SELECT jsonb_agg(
        jsonb_build_object(
          'id', o.id,
          'order_number', o.order_number,
          'status', o.status,
          'order_type', o.order_type,
          'scheduled_for', o.scheduled_for,
          'delivery_slot_snapshot', o.delivery_slot_snapshot,
          'staff_prep_notes', o.staff_prep_notes,
          'assigned_staff_id', o.assigned_staff_id,
          'created_at', o.created_at,
          'items', COALESCE((
            SELECT jsonb_agg(jsonb_build_object(
              'id', oi.id,
              'product_id', oi.product_id,
              'product_name_snapshot', oi.product_name_snapshot,
              'dietary_type_snapshot', oi.dietary_type_snapshot,
              'allergens', COALESCE((SELECT pr.allergens FROM public.products pr WHERE pr.id = oi.product_id), '{}'),
              'quantity', oi.quantity,
              'options', COALESCE((
                SELECT jsonb_agg(jsonb_build_object(
                  'group', oio.option_group_name_snapshot,
                  'name', oio.option_name_snapshot
                ))
                FROM public.order_item_options oio WHERE oio.order_item_id = oi.id
              ), '[]'::jsonb)
            ))
            FROM public.order_items oi WHERE oi.order_id = o.id
          ), '[]'::jsonb)
        ) ORDER BY COALESCE(o.scheduled_for, o.created_at) ASC
      )
      FROM public.orders o
      WHERE o.status IN ('accepted', 'preparing', 'ready')
    ), '[]'::jsonb);
  END IF;

  IF NOT (v_can_queue OR v_can_assigned) THEN
    RAISE EXCEPTION 'Permission denied: orders.view_queue or orders.view_assigned required.';
  END IF;

  RETURN COALESCE((
    SELECT jsonb_agg(
      jsonb_build_object(
        'id', o.id,
        'order_number', o.order_number,
        'status', o.status,
        'order_type', o.order_type,
        'scheduled_for', o.scheduled_for,
        'assigned_staff_id', o.assigned_staff_id,
        'assigned_delivery_staff_id', o.assigned_delivery_staff_id,
        'staff_prep_notes', o.staff_prep_notes,
        'customer_name', CASE WHEN v_can_customer THEN o.customer_snapshot ->> 'name' ELSE NULL END,
        'created_at', o.created_at
      ) ORDER BY o.created_at DESC
    )
    FROM public.orders o
    WHERE v_can_queue OR o.assigned_staff_id = v_uid
  ), '[]'::jsonb);
END;
$$;

CREATE OR REPLACE FUNCTION public.get_staff_order_detail(p_order_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_ord RECORD;
  v_can_queue BOOLEAN := public.has_permission('orders.view_queue');
  v_can_assigned BOOLEAN := public.has_permission('orders.view_assigned');
  v_can_kitchen BOOLEAN := public.has_permission('kitchen.queue.view');
  v_can_cust BOOLEAN := public.has_permission('orders.view_limited_customer_details');
  v_items JSONB;
  v_hist JSONB;
BEGIN
  SELECT * INTO v_ord FROM public.orders WHERE id = p_order_id;
  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  IF NOT (
    v_can_queue
    OR (v_can_kitchen AND v_ord.status IN ('accepted', 'preparing', 'ready'))
    OR (v_can_assigned AND v_ord.assigned_staff_id = v_uid)
  ) THEN
    RAISE EXCEPTION 'Permission denied to view this order.';
  END IF;

  SELECT COALESCE(jsonb_agg(
    jsonb_build_object(
      'id', oi.id,
      'product_name_snapshot', oi.product_name_snapshot,
      'dietary_type_snapshot', oi.dietary_type_snapshot,
      'allergens', COALESCE((SELECT pr.allergens FROM public.products pr WHERE pr.id = oi.product_id), '{}'),
      'quantity', oi.quantity,
      'options', COALESCE((
        SELECT jsonb_agg(jsonb_build_object(
          'group', oio.option_group_name_snapshot,
          'name', oio.option_name_snapshot
        ))
        FROM public.order_item_options oio WHERE oio.order_item_id = oi.id
      ), '[]'::jsonb)
    )
  ), '[]'::jsonb)
  INTO v_items
  FROM public.order_items oi WHERE oi.order_id = v_ord.id;

  SELECT COALESCE(jsonb_agg(
    jsonb_build_object(
      'from_status', h.from_status,
      'to_status', h.to_status,
      'note', h.note,
      'created_at', h.created_at
    ) ORDER BY h.created_at DESC
  ), '[]'::jsonb)
  INTO v_hist
  FROM public.order_status_history h WHERE h.order_id = v_ord.id;

  RETURN jsonb_build_object(
    'id', v_ord.id,
    'order_number', v_ord.order_number,
    'status', v_ord.status,
    'order_type', v_ord.order_type,
    'scheduled_for', v_ord.scheduled_for,
    'delivery_slot_snapshot', v_ord.delivery_slot_snapshot,
    'assigned_staff_id', v_ord.assigned_staff_id,
    'assigned_delivery_staff_id', v_ord.assigned_delivery_staff_id,
    'staff_prep_notes', v_ord.staff_prep_notes,
    'customer_name', CASE WHEN v_can_cust THEN v_ord.customer_snapshot ->> 'name' ELSE NULL END,
    'customer_phone_masked', CASE
      WHEN v_can_cust AND COALESCE(v_ord.customer_snapshot ->> 'phone', '') <> ''
      THEN repeat('*', GREATEST(0, length(v_ord.customer_snapshot ->> 'phone') - 4)) || right(v_ord.customer_snapshot ->> 'phone', 4)
      ELSE NULL
    END,
    'created_at', v_ord.created_at,
    'items', v_items,
    'history', v_hist
  );
END;
$$;

-- 7.3 Granular Permission-Checked Staff Order Status Transition
CREATE OR REPLACE FUNCTION public.staff_transition_order_status(
  p_order_id UUID,
  p_to_status TEXT,
  p_note TEXT DEFAULT NULL,
  p_reason TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_order RECORD;
  v_actor_email TEXT;
  v_legal BOOLEAN := FALSE;
  v_allowed_perm BOOLEAN := FALSE;
BEGIN
  SELECT * INTO v_order FROM public.orders WHERE id = p_order_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Order not found.';
  END IF;

  -- Assignment check: if actor does not hold queue/kitchen/manage, must be assigned
  IF NOT public.has_any_permission(ARRAY['orders.view_queue', 'kitchen.queue.view', 'orders.manage']) THEN
    IF NOT (public.has_permission('orders.view_assigned') AND v_order.assigned_staff_id = v_uid) THEN
      RAISE EXCEPTION 'Permission denied: order is not assigned to you.';
    END IF;
  END IF;

  v_legal := CASE v_order.status
    WHEN 'pending' THEN p_to_status IN ('accepted', 'rejected', 'cancelled')
    WHEN 'accepted' THEN p_to_status IN ('preparing', 'cancelled')
    WHEN 'preparing' THEN p_to_status IN ('ready', 'cancelled')
    WHEN 'ready' THEN p_to_status IN ('out_for_delivery', 'delivered', 'cancelled')
    WHEN 'out_for_delivery' THEN p_to_status IN ('delivered', 'cancelled')
    ELSE FALSE
  END;
  IF NOT v_legal THEN
    RAISE EXCEPTION 'Illegal order transition from "%" to "%".', v_order.status, p_to_status;
  END IF;

  v_allowed_perm := CASE p_to_status
    WHEN 'accepted' THEN public.has_any_permission(ARRAY['orders.accept', 'orders.manage'])
    WHEN 'preparing' THEN public.has_any_permission(ARRAY['orders.update_preparation_status', 'kitchen.preparation.start', 'orders.manage'])
    WHEN 'ready' THEN public.has_any_permission(ARRAY['orders.mark_ready', 'kitchen.preparation.complete', 'orders.manage'])
    WHEN 'out_for_delivery' THEN public.has_any_permission(ARRAY['delivery.update_status', 'orders.manage'])
    WHEN 'delivered' THEN public.has_any_permission(ARRAY['delivery.update_status', 'orders.manage'])
    WHEN 'cancelled' THEN public.has_any_permission(ARRAY['orders.cancel', 'orders.manage'])
    WHEN 'rejected' THEN public.has_any_permission(ARRAY['orders.cancel', 'orders.manage'])
    ELSE FALSE
  END;

  IF NOT v_allowed_perm THEN
    RAISE EXCEPTION 'Permission denied to move order to "%".', p_to_status;
  END IF;

  IF p_to_status IN ('cancelled', 'rejected') AND trim(COALESCE(p_reason, '')) = '' THEN
    RAISE EXCEPTION 'A cancellation/rejection reason is required.';
  END IF;

  SELECT email INTO v_actor_email FROM public.profiles WHERE id = v_uid;

  UPDATE public.orders
  SET status = p_to_status,
      cancellation_reason = COALESCE(NULLIF(trim(p_reason), ''), cancellation_reason)
  WHERE id = p_order_id;

  INSERT INTO public.order_status_history (order_id, from_status, to_status, changed_by, note)
  VALUES (p_order_id, v_order.status, p_to_status, v_uid, NULLIF(trim(COALESCE(p_note, p_reason, '')), ''));

  INSERT INTO public.activity_logs (actor_id, actor_email_snapshot, action, entity_type, entity_id, metadata)
  VALUES (
    v_uid, v_actor_email, 'staff_order_transition', 'order', p_order_id::TEXT,
    jsonb_build_object('order_number', v_order.order_number, 'from', v_order.status, 'to', p_to_status)
  );

  RETURN jsonb_build_object('order_id', p_order_id, 'from_status', v_order.status, 'to_status', p_to_status);
END;
$$;

CREATE OR REPLACE FUNCTION public.staff_add_order_prep_note(
  p_order_id UUID,
  p_note TEXT
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_actor_email TEXT;
BEGIN
  IF NOT public.has_any_permission(ARRAY['orders.add_internal_note', 'orders.manage']) THEN
    RAISE EXCEPTION 'Permission denied: orders.add_internal_note required.';
  END IF;

  UPDATE public.orders
  SET staff_prep_notes = trim(COALESCE(p_note, ''))
  WHERE id = p_order_id;

  SELECT email INTO v_actor_email FROM public.profiles WHERE id = v_uid;
  INSERT INTO public.activity_logs (actor_id, actor_email_snapshot, action, entity_type, entity_id, metadata)
  VALUES (v_uid, v_actor_email, 'staff_order_prep_note', 'order', p_order_id::TEXT, '{}'::jsonb);
END;
$$;

-- 7.4 Order / Delivery Assignment RPC (Supervisor / Admin)
CREATE OR REPLACE FUNCTION public.staff_assign_order(
  p_order_id UUID,
  p_staff_user_id UUID DEFAULT NULL,
  p_delivery_user_id UUID DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_actor_email TEXT;
  v_order_num TEXT;
BEGIN
  IF NOT public.has_any_permission(ARRAY['orders.assign', 'roles.manage']) THEN
    RAISE EXCEPTION 'Permission denied: orders.assign required.';
  END IF;

  SELECT order_number INTO v_order_num FROM public.orders WHERE id = p_order_id;
  IF v_order_num IS NULL THEN
    RAISE EXCEPTION 'Order not found.';
  END IF;

  UPDATE public.orders
  SET assigned_staff_id = COALESCE(p_staff_user_id, assigned_staff_id),
      assigned_delivery_staff_id = COALESCE(p_delivery_user_id, assigned_delivery_staff_id)
  WHERE id = p_order_id;

  IF p_staff_user_id IS NOT NULL THEN
    INSERT INTO public.notifications (recipient_user_id, type, title, body, entity_type, entity_id)
    VALUES (p_staff_user_id, 'order_assigned', format('Order %s assigned', v_order_num), 'An order has been assigned to your queue.', 'order', p_order_id::TEXT);
  END IF;

  IF p_delivery_user_id IS NOT NULL THEN
    INSERT INTO public.delivery_assignments (order_id, assigned_to, assigned_by, status)
    VALUES (p_order_id, p_delivery_user_id, v_uid, 'assigned')
    ON CONFLICT (order_id) DO UPDATE
      SET assigned_to = EXCLUDED.assigned_to, assigned_by = EXCLUDED.assigned_by, assigned_at = NOW(), status = 'assigned';

    INSERT INTO public.notifications (recipient_user_id, type, title, body, entity_type, entity_id)
    VALUES (p_delivery_user_id, 'delivery_assigned', format('Delivery %s assigned', v_order_num), 'A delivery has been assigned to you.', 'order', p_order_id::TEXT);
  END IF;

  SELECT email INTO v_actor_email FROM public.profiles WHERE id = v_uid;
  INSERT INTO public.activity_logs (actor_id, actor_email_snapshot, action, entity_type, entity_id, metadata)
  VALUES (
    v_uid, v_actor_email, 'assign_order', 'order', p_order_id::TEXT,
    jsonb_build_object('assigned_staff_id', p_staff_user_id, 'assigned_delivery_staff_id', p_delivery_user_id)
  );

  RETURN jsonb_build_object('order_id', p_order_id, 'order_number', v_order_num);
END;
$$;

-- 7.5 Reason-Audited Product Sold-Out Toggle (NO price/description editing)
CREATE OR REPLACE FUNCTION public.staff_toggle_product_sold_out(
  p_product_id UUID,
  p_is_sold_out BOOLEAN,
  p_reason TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_actor_email TEXT;
  v_prod_name TEXT;
BEGIN
  IF NOT public.has_any_permission(ARRAY['products.update_sold_out', 'products.manage', 'inventory.adjust']) THEN
    RAISE EXCEPTION 'Permission denied: products.update_sold_out required.';
  END IF;

  IF trim(COALESCE(p_reason, '')) = '' THEN
    RAISE EXCEPTION 'Reason is required when changing product availability.';
  END IF;

  UPDATE public.products
  SET is_sold_out = p_is_sold_out
  WHERE id = p_product_id
  RETURNING name INTO v_prod_name;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Product not found.';
  END IF;

  SELECT email INTO v_actor_email FROM public.profiles WHERE id = v_uid;
  INSERT INTO public.activity_logs (actor_id, actor_email_snapshot, action, entity_type, entity_id, metadata)
  VALUES (
    v_uid, v_actor_email,
    CASE WHEN p_is_sold_out THEN 'staff_mark_sold_out' ELSE 'staff_mark_available' END,
    'product', p_product_id::TEXT,
    jsonb_build_object('name', v_prod_name, 'reason', trim(p_reason))
  );

  RETURN jsonb_build_object('product_id', p_product_id, 'is_sold_out', p_is_sold_out);
END;
$$;

-- 7.6 Delivery Staff Assigned Deliveries & Status Update
CREATE OR REPLACE FUNCTION public.get_staff_deliveries()
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_can_all BOOLEAN := public.has_permission('orders.assign');
  v_can_addr BOOLEAN := public.has_permission('delivery.view_assigned_address');
BEGIN
  IF NOT (public.has_permission('delivery.view_assigned') OR v_can_all) THEN
    RAISE EXCEPTION 'Permission denied: delivery.view_assigned required.';
  END IF;

  RETURN COALESCE((
    SELECT jsonb_agg(
      jsonb_build_object(
        'assignment_id', da.id,
        'order_id', o.id,
        'order_number', o.order_number,
        'order_status', o.status,
        'delivery_status', da.status,
        'attempt_note', da.attempt_note,
        'assigned_at', da.assigned_at,
        'picked_up_at', da.picked_up_at,
        'completed_at', da.completed_at,
        'recipient_name', CASE WHEN v_can_addr THEN o.customer_snapshot ->> 'name' ELSE NULL END,
        'recipient_phone', CASE WHEN v_can_addr THEN o.customer_snapshot ->> 'phone' ELSE NULL END,
        'address', CASE WHEN v_can_addr THEN o.delivery_address_snapshot ELSE NULL END
      ) ORDER BY da.assigned_at DESC
    )
    FROM public.delivery_assignments da
    JOIN public.orders o ON o.id = da.order_id
    WHERE v_can_all OR da.assigned_to = v_uid
  ), '[]'::jsonb);
END;
$$;

CREATE OR REPLACE FUNCTION public.staff_update_delivery_status(
  p_assignment_id UUID,
  p_status TEXT,
  p_note TEXT DEFAULT ''
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_assign RECORD;
  v_actor_email TEXT;
BEGIN
  IF NOT public.has_permission('delivery.update_status') THEN
    RAISE EXCEPTION 'Permission denied: delivery.update_status required.';
  END IF;

  SELECT da.*, o.status AS order_status, o.order_number
  INTO v_assign
  FROM public.delivery_assignments da
  JOIN public.orders o ON o.id = da.order_id
  WHERE da.id = p_assignment_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Delivery assignment not found.';
  END IF;

  IF v_assign.assigned_to <> v_uid AND NOT public.has_permission('orders.assign') THEN
    RAISE EXCEPTION 'Permission denied: delivery is not assigned to you.';
  END IF;

  IF p_status NOT IN ('picked_up', 'delivered', 'failed_attempt') THEN
    RAISE EXCEPTION 'Invalid delivery status "%".', p_status;
  END IF;

  IF p_status = 'failed_attempt' AND trim(COALESCE(p_note, '')) = '' THEN
    RAISE EXCEPTION 'A reason note is required for a failed delivery attempt.';
  END IF;

  UPDATE public.delivery_assignments
  SET status = p_status,
      attempt_note = COALESCE(NULLIF(trim(p_note), ''), attempt_note),
      picked_up_at = CASE WHEN p_status = 'picked_up' THEN COALESCE(picked_up_at, NOW()) ELSE picked_up_at END,
      completed_at = CASE WHEN p_status = 'delivered' THEN NOW() ELSE completed_at END
  WHERE id = p_assignment_id;

  IF p_status = 'picked_up' AND v_assign.order_status IN ('ready', 'accepted', 'preparing') THEN
    UPDATE public.orders SET status = 'out_for_delivery' WHERE id = v_assign.order_id;
    INSERT INTO public.order_status_history (order_id, from_status, to_status, changed_by, note)
    VALUES (v_assign.order_id, v_assign.order_status, 'out_for_delivery', v_uid, NULLIF(trim(p_note), ''));
  ELSIF p_status = 'delivered' AND v_assign.order_status IN ('out_for_delivery', 'ready') THEN
    UPDATE public.orders SET status = 'delivered' WHERE id = v_assign.order_id;
    INSERT INTO public.order_status_history (order_id, from_status, to_status, changed_by, note)
    VALUES (v_assign.order_id, v_assign.order_status, 'delivered', v_uid, NULLIF(trim(p_note), ''));
  END IF;

  SELECT email INTO v_actor_email FROM public.profiles WHERE id = v_uid;
  INSERT INTO public.activity_logs (actor_id, actor_email_snapshot, action, entity_type, entity_id, metadata)
  VALUES (
    v_uid, v_actor_email, 'staff_delivery_update', 'delivery_assignments', p_assignment_id::TEXT,
    jsonb_build_object('order_number', v_assign.order_number, 'status', p_status)
  );

  RETURN jsonb_build_object('assignment_id', p_assignment_id, 'status', p_status);
END;
$$;

-- 7.7 Support Status & Note RPC
CREATE OR REPLACE FUNCTION public.staff_update_support_ticket(
  p_ticket_id UUID,
  p_status TEXT,
  p_note TEXT DEFAULT ''
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_ticket RECORD;
  v_actor_email TEXT;
BEGIN
  IF NOT public.has_any_permission(ARRAY['support.update_ticket_status', 'support.add_internal_note']) THEN
    RAISE EXCEPTION 'Permission denied: support permissions required.';
  END IF;

  SELECT * INTO v_ticket FROM public.support_tickets WHERE id = p_ticket_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Support ticket not found.';
  END IF;

  IF v_ticket.assigned_to <> v_uid AND NOT public.has_permission('orders.assign') THEN
    RAISE EXCEPTION 'Permission denied: ticket is not assigned to you.';
  END IF;

  IF p_status IS NOT NULL AND p_status <> v_ticket.status THEN
    IF NOT public.has_permission('support.update_ticket_status') THEN
      RAISE EXCEPTION 'Permission denied: support.update_ticket_status required.';
    END IF;
    UPDATE public.support_tickets SET status = p_status WHERE id = p_ticket_id;
  END IF;

  IF trim(COALESCE(p_note, '')) <> '' THEN
    IF NOT public.has_permission('support.add_internal_note') THEN
      RAISE EXCEPTION 'Permission denied: support.add_internal_note required.';
    END IF;
    INSERT INTO public.support_ticket_notes (ticket_id, author_id, note, is_internal)
    VALUES (p_ticket_id, v_uid, trim(p_note), TRUE);
  END IF;

  SELECT email INTO v_actor_email FROM public.profiles WHERE id = v_uid;
  INSERT INTO public.activity_logs (actor_id, actor_email_snapshot, action, entity_type, entity_id, metadata)
  VALUES (v_uid, v_actor_email, 'staff_support_update', 'support_tickets', p_ticket_id::TEXT, jsonb_build_object('status', COALESCE(p_status, v_ticket.status)));

  RETURN jsonb_build_object('ticket_id', p_ticket_id, 'status', COALESCE(p_status, v_ticket.status));
END;
$$;

-- 7.8 Factual Own Performance Summary (No revenue, no employee ranking)
CREATE OR REPLACE FUNCTION public.get_staff_own_performance(p_days INTEGER DEFAULT 30)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_since TIMESTAMPTZ := NOW() - (GREATEST(1, LEAST(365, COALESCE(p_days, 30))) || ' days')::INTERVAL;
  v_orders_processed INTEGER := 0;
  v_prep_completed INTEGER := 0;
  v_stock_adjustments INTEGER := 0;
  v_deliveries_completed INTEGER := 0;
  v_tickets_resolved INTEGER := 0;
  v_team_orders INTEGER := NULL;
BEGIN
  IF NOT public.has_permission('reports.view_own_performance') THEN
    RAISE EXCEPTION 'Permission denied: reports.view_own_performance required.';
  END IF;

  SELECT
    COUNT(DISTINCT order_id),
    COUNT(*) FILTER (WHERE to_status = 'ready')
  INTO v_orders_processed, v_prep_completed
  FROM public.order_status_history
  WHERE changed_by = v_uid AND created_at >= v_since;

  SELECT COUNT(*) INTO v_stock_adjustments
  FROM public.stock_movements
  WHERE actor_id = v_uid AND created_at >= v_since;

  SELECT COUNT(*) INTO v_deliveries_completed
  FROM public.delivery_assignments
  WHERE assigned_to = v_uid AND status = 'delivered' AND completed_at >= v_since;

  SELECT COUNT(*) INTO v_tickets_resolved
  FROM public.support_tickets
  WHERE assigned_to = v_uid AND status = 'resolved' AND updated_at >= v_since;

  IF public.has_permission('reports.view_team_performance') THEN
    SELECT COUNT(*) INTO v_team_orders
    FROM public.orders
    WHERE created_at >= v_since;
  END IF;

  RETURN jsonb_build_object(
    'window_days', GREATEST(1, LEAST(365, COALESCE(p_days, 30))),
    'orders_processed', v_orders_processed,
    'prep_marked_ready', v_prep_completed,
    'stock_adjustments', v_stock_adjustments,
    'deliveries_completed', v_deliveries_completed,
    'tickets_resolved', v_tickets_resolved,
    'team_total_orders', v_team_orders
  );
END;
$$;

-- Also update adjust_inventory_stock to recognize Phase 3 granular inventory.record_waste
CREATE OR REPLACE FUNCTION public.adjust_inventory_stock(
  p_inventory_item_id UUID,
  p_movement_type TEXT,
  p_quantity_delta NUMERIC,
  p_reason TEXT,
  p_supplier_id UUID DEFAULT NULL,
  p_reference_type TEXT DEFAULT NULL,
  p_reference_id UUID DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_item RECORD;
  v_new_balance NUMERIC(12, 3);
  v_supplier_name TEXT;
  v_actor_email TEXT;
BEGIN
  IF p_movement_type = 'waste' THEN
    IF NOT public.has_any_permission(ARRAY['inventory.adjust', 'inventory.record_waste']) THEN
      RAISE EXCEPTION 'Permission denied: inventory.adjust or inventory.record_waste required.';
    END IF;
  ELSE
    IF NOT public.has_permission('inventory.adjust') THEN
      RAISE EXCEPTION 'Permission denied: inventory.adjust required.';
    END IF;
  END IF;

  IF p_quantity_delta = 0 OR p_quantity_delta IS NULL THEN
    RAISE EXCEPTION 'Quantity delta must be non-zero.';
  END IF;

  IF trim(COALESCE(p_reason, '')) = '' THEN
    RAISE EXCEPTION 'Adjustment reason is required.';
  END IF;

  SELECT * INTO v_item
  FROM public.inventory_items
  WHERE id = p_inventory_item_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Inventory item not found.';
  END IF;

  v_new_balance := v_item.quantity + p_quantity_delta;
  IF v_new_balance < 0 THEN
    RAISE EXCEPTION 'Insufficient stock: current %, delta % would go negative.', v_item.quantity, p_quantity_delta;
  END IF;

  IF p_supplier_id IS NOT NULL THEN
    SELECT name INTO v_supplier_name FROM public.suppliers WHERE id = p_supplier_id;
  END IF;

  SELECT email INTO v_actor_email FROM public.profiles WHERE id = v_uid;

  UPDATE public.inventory_items
  SET quantity = v_new_balance
  WHERE id = p_inventory_item_id;

  INSERT INTO public.stock_movements (
    inventory_item_id, movement_type, quantity_delta, balance_after,
    supplier_id, supplier_name_snapshot, reference_type, reference_id, reason, actor_id
  )
  VALUES (
    p_inventory_item_id, p_movement_type, p_quantity_delta, v_new_balance,
    p_supplier_id, v_supplier_name, p_reference_type, p_reference_id, trim(p_reason), v_uid
  );

  IF v_new_balance <= v_item.low_stock_threshold THEN
    INSERT INTO public.notifications (permission_scope, type, title, body, entity_type, entity_id)
    VALUES (
      'inventory.view',
      'low_stock',
      format('Low stock alert: %s', v_item.name),
      format('Remaining balance is %s (threshold: %s).', v_new_balance, v_item.low_stock_threshold),
      'inventory_item',
      p_inventory_item_id::TEXT
    );
  END IF;

  INSERT INTO public.activity_logs (actor_id, actor_email_snapshot, action, entity_type, entity_id, metadata)
  VALUES (
    v_uid, v_actor_email, 'stock_adjustment', 'inventory_item', p_inventory_item_id::TEXT,
    jsonb_build_object(
      'movement_type', p_movement_type,
      'delta', p_quantity_delta,
      'balance_after', v_new_balance,
      'reason', trim(p_reason)
    )
  );

  RETURN jsonb_build_object('inventory_item_id', p_inventory_item_id, 'balance_after', v_new_balance);
END;
$$;

-- ============================================================================
-- 8. Function Execute Grants (Least Privilege)
-- ============================================================================
REVOKE ALL ON FUNCTION public.admin_upsert_role_permissions(TEXT, TEXT, TEXT, TEXT[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_upsert_role_permissions(TEXT, TEXT, TEXT, TEXT[]) TO authenticated;

REVOKE ALL ON FUNCTION public.admin_set_user_permission_override(UUID, TEXT, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_set_user_permission_override(UUID, TEXT, TEXT, TEXT) TO authenticated;

REVOKE ALL ON FUNCTION public.admin_update_staff_status(UUID, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_update_staff_status(UUID, TEXT, TEXT) TO authenticated;

REVOKE ALL ON FUNCTION public.get_staff_dashboard_summary() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_staff_dashboard_summary() TO authenticated;

REVOKE ALL ON FUNCTION public.get_staff_orders_queue(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_staff_orders_queue(TEXT) TO authenticated;

REVOKE ALL ON FUNCTION public.get_staff_order_detail(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_staff_order_detail(UUID) TO authenticated;

REVOKE ALL ON FUNCTION public.staff_transition_order_status(UUID, TEXT, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.staff_transition_order_status(UUID, TEXT, TEXT, TEXT) TO authenticated;

REVOKE ALL ON FUNCTION public.staff_add_order_prep_note(UUID, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.staff_add_order_prep_note(UUID, TEXT) TO authenticated;

REVOKE ALL ON FUNCTION public.staff_assign_order(UUID, UUID, UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.staff_assign_order(UUID, UUID, UUID) TO authenticated;

REVOKE ALL ON FUNCTION public.staff_toggle_product_sold_out(UUID, BOOLEAN, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.staff_toggle_product_sold_out(UUID, BOOLEAN, TEXT) TO authenticated;

REVOKE ALL ON FUNCTION public.get_staff_deliveries() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_staff_deliveries() TO authenticated;

REVOKE ALL ON FUNCTION public.staff_update_delivery_status(UUID, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.staff_update_delivery_status(UUID, TEXT, TEXT) TO authenticated;

REVOKE ALL ON FUNCTION public.staff_update_support_ticket(UUID, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.staff_update_support_ticket(UUID, TEXT, TEXT) TO authenticated;

REVOKE ALL ON FUNCTION public.get_staff_own_performance(INTEGER) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_staff_own_performance(INTEGER) TO authenticated;

COMMIT;

-- ============================================================================
-- 9. Phase 3 Verification Queries (Run manually after execution)
-- ============================================================================
-- SELECT tablename, rowsecurity FROM pg_tables
-- WHERE schemaname = 'public' AND tablename IN ('user_permission_overrides', 'support_tickets', 'support_ticket_notes', 'delivery_assignments');
-- SELECT code, name FROM public.roles ORDER BY code;
-- SELECT proname FROM pg_proc WHERE pronamespace = 'public'::regnamespace AND proname LIKE '%staff%';
