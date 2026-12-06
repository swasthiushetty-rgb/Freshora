-- ============================================================================
-- FRESHORA — CONSOLIDATED SUPABASE / POSTGRESQL DATABASE SETUP SCRIPT
-- ============================================================================
-- Section 1: File Purpose, Scope, Prerequisites & Safety Notes
-- ----------------------------------------------------------------------------
-- Purpose:
--   Authoritative initial PostgreSQL schema, functions, triggers, RLS
--   policies, storage bucket policies, safe reference seeds, and verification
--   queries for Freshora (Phase 1: Admin Panel & Database Foundation).
--
-- Scope:
--   - Supports the Freshora Admin Panel and establishes normalized groundwork
--     for future customer, delivery, coupon, order, notification, and tax
--     workflows.
--   - Does NOT activate GST tax calculation, live payment gateways, automated
--     WhatsApp messaging, or fake catalog/order/customer data.
--
-- Prerequisites:
--   - A Supabase project (PostgreSQL 15+ with `auth` and `storage` schemas).
--   - Execution via Supabase Dashboard -> SQL Editor by the project owner.
--
-- Safety Notes:
--   1. Confirm you are in the intended Supabase environment (Dev/Staging vs Prod)
--      before executing this script.
--   2. Written to be idempotent where PostgreSQL permits, without destructive
--      DROP TABLE, TRUNCATE, or CASCADE resets.
--   3. All monetary fields use integer paise (BIGINT, 1 INR = 100 paise).
--   4. All timestamps are stored in UTC (TIMESTAMPTZ) and displayed in
--      Asia/Kolkata by the application.
--   5. No admin users or passwords are seeded. Create the first Auth user in
--      Supabase Dashboard and run `public.bootstrap_first_owner('<email>')`
--      from the SQL Editor (see Section 20 and docs/SUPABASE_MANUAL_SETUP.md).
-- ============================================================================

BEGIN;

-- ============================================================================
-- Section 2: Required Extension Setup
-- ============================================================================
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ============================================================================
-- Section 3: Lookup Structures & Documented Domain State Machines
-- ============================================================================
-- Note: Status columns use TEXT + explicit CHECK constraints rather than rigid
-- PostgreSQL ENUM types so future state additions remain non-blocking.
--
-- Documented Order Status Machine (orders.status):
--   pending -> accepted | rejected | cancelled
--   accepted -> preparing | cancelled
--   preparing -> ready | cancelled
--   ready -> out_for_delivery | delivered | cancelled
--   out_for_delivery -> delivered | cancelled
--   Terminal states: delivered, cancelled, rejected
--
-- Documented Payment Status Values (orders.payment_status / payments.status):
--   unpaid | pending | paid | failed | refunded | partially_refunded |
--   cod_pending | cod_collected

CREATE TABLE IF NOT EXISTS public.units_of_measure (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- Section 4: Timestamp & Utility Trigger Functions
-- ============================================================================
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

-- ============================================================================
-- Section 5: Identity / Profiles, Roles & Permissions (RBAC)
-- ============================================================================
-- Security note: Profiles NEVER store a user-editable `role` column.
-- Authorization resolves strictly through `user_roles` -> `roles` ->
-- `role_permissions` -> `permissions`.

CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT,
  full_name TEXT NOT NULL DEFAULT '',
  phone TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  whatsapp_opt_in BOOLEAN NOT NULL DEFAULT FALSE,
  admin_notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  is_system BOOLEAN NOT NULL DEFAULT TRUE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.permissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,
  module TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.role_permissions (
  role_id UUID NOT NULL REFERENCES public.roles(id) ON DELETE CASCADE,
  permission_id UUID NOT NULL REFERENCES public.permissions(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (role_id, permission_id)
);

CREATE TABLE IF NOT EXISTS public.user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  role_id UUID NOT NULL REFERENCES public.roles(id) ON DELETE RESTRICT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  assigned_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  assigned_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  revoked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, role_id)
);

-- ============================================================================
-- Section 6: Catalog — Categories, Products, Images & Food Options
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  parent_id UUID REFERENCES public.categories(id) ON DELETE RESTRICT,
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  description TEXT NOT NULL DEFAULT '',
  image_url TEXT,
  storage_path TEXT,
  display_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  show_on_home BOOLEAN NOT NULL DEFAULT TRUE,
  is_paused BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_categories_no_self_parent CHECK (parent_id IS NULL OR parent_id <> id)
);

CREATE TABLE IF NOT EXISTS public.products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id UUID NOT NULL REFERENCES public.categories(id) ON DELETE RESTRICT,
  subcategory_id UUID REFERENCES public.categories(id) ON DELETE RESTRICT,
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  sku TEXT UNIQUE,
  short_description TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'active', 'archived')),
  is_sold_out BOOLEAN NOT NULL DEFAULT FALSE,
  is_customizable BOOLEAN NOT NULL DEFAULT FALSE,
  dietary_type TEXT CHECK (dietary_type IN ('veg', 'non_veg', 'vegan', 'egg')),
  ingredients TEXT[] NOT NULL DEFAULT '{}',
  allergens TEXT[] NOT NULL DEFAULT '{}',
  nutrition_verified BOOLEAN NOT NULL DEFAULT FALSE,
  nutrition_info JSONB,
  portion_size TEXT,
  price_paise BIGINT NOT NULL CHECK (price_paise >= 0),
  mrp_paise BIGINT CHECK (mrp_paise IS NULL OR mrp_paise >= price_paise),
  promo_price_paise BIGINT CHECK (promo_price_paise IS NULL OR promo_price_paise >= 0),
  promo_starts_at TIMESTAMPTZ,
  promo_ends_at TIMESTAMPTZ,
  is_featured BOOLEAN NOT NULL DEFAULT FALSE,
  is_bestseller BOOLEAN NOT NULL DEFAULT FALSE,
  display_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_products_promo_window CHECK (
    promo_starts_at IS NULL OR promo_ends_at IS NULL OR promo_ends_at > promo_starts_at
  ),
  CONSTRAINT chk_products_promo_price CHECK (
    promo_price_paise IS NULL OR promo_price_paise <= price_paise
  )
);

CREATE TABLE IF NOT EXISTS public.product_images (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE RESTRICT,
  storage_path TEXT NOT NULL,
  public_url TEXT NOT NULL,
  alt_text TEXT NOT NULL DEFAULT '',
  is_primary BOOLEAN NOT NULL DEFAULT FALSE,
  display_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.product_option_groups (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  code TEXT NOT NULL UNIQUE,
  description TEXT NOT NULL DEFAULT '',
  selection_type TEXT NOT NULL DEFAULT 'single' CHECK (selection_type IN ('single', 'multiple')),
  is_required BOOLEAN NOT NULL DEFAULT FALSE,
  min_selections INTEGER NOT NULL DEFAULT 0 CHECK (min_selections >= 0),
  max_selections INTEGER NOT NULL DEFAULT 1 CHECK (max_selections >= 1),
  display_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_option_groups_bounds CHECK (max_selections >= min_selections)
);

CREATE TABLE IF NOT EXISTS public.product_options (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id UUID NOT NULL REFERENCES public.product_option_groups(id) ON DELETE RESTRICT,
  name TEXT NOT NULL,
  price_delta_paise BIGINT NOT NULL DEFAULT 0 CHECK (price_delta_paise >= 0),
  dietary_type TEXT CHECK (dietary_type IN ('veg', 'non_veg', 'vegan', 'egg')),
  allergens TEXT[] NOT NULL DEFAULT '{}',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  is_sold_out BOOLEAN NOT NULL DEFAULT FALSE,
  display_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.product_option_group_links (
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE RESTRICT,
  group_id UUID NOT NULL REFERENCES public.product_option_groups(id) ON DELETE RESTRICT,
  display_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (product_id, group_id)
);

-- ============================================================================
-- Section 7: Suppliers & Inventory
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.suppliers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  contact_person TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  address TEXT NOT NULL DEFAULT '',
  supplier_type TEXT NOT NULL DEFAULT 'ingredients' CHECK (
    supplier_type IN ('ingredients', 'packaging', 'beverages', 'produce', 'general')
  ),
  notes TEXT NOT NULL DEFAULT '',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.inventory_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sku TEXT UNIQUE,
  name TEXT NOT NULL,
  product_id UUID REFERENCES public.products(id) ON DELETE RESTRICT,
  unit_id UUID NOT NULL REFERENCES public.units_of_measure(id) ON DELETE RESTRICT,
  preferred_supplier_id UUID REFERENCES public.suppliers(id) ON DELETE SET NULL,
  quantity NUMERIC(12, 3) NOT NULL DEFAULT 0 CHECK (quantity >= 0),
  low_stock_threshold NUMERIC(12, 3) NOT NULL DEFAULT 5 CHECK (low_stock_threshold >= 0),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.stock_movements (
  id BIGSERIAL PRIMARY KEY,
  inventory_item_id UUID NOT NULL REFERENCES public.inventory_items(id) ON DELETE RESTRICT,
  movement_type TEXT NOT NULL CHECK (
    movement_type IN ('received', 'adjustment', 'waste', 'consumption', 'order_reserve', 'order_release')
  ),
  quantity_delta NUMERIC(12, 3) NOT NULL CHECK (quantity_delta <> 0),
  balance_after NUMERIC(12, 3) NOT NULL CHECK (balance_after >= 0),
  supplier_id UUID REFERENCES public.suppliers(id) ON DELETE SET NULL,
  supplier_name_snapshot TEXT,
  reference_type TEXT,
  reference_id UUID,
  reason TEXT NOT NULL,
  actor_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- Section 8: Coupons & Promotions
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.coupons (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,
  description TEXT NOT NULL DEFAULT '',
  discount_type TEXT NOT NULL CHECK (discount_type IN ('fixed_paise', 'percentage')),
  discount_value BIGINT NOT NULL CHECK (discount_value > 0),
  max_discount_paise BIGINT CHECK (max_discount_paise IS NULL OR max_discount_paise >= 0),
  min_order_paise BIGINT NOT NULL DEFAULT 0 CHECK (min_order_paise >= 0),
  usage_limit_total INTEGER CHECK (usage_limit_total IS NULL OR usage_limit_total >= 1),
  usage_limit_per_customer INTEGER NOT NULL DEFAULT 1 CHECK (usage_limit_per_customer >= 1),
  applies_to_all BOOLEAN NOT NULL DEFAULT TRUE,
  starts_at TIMESTAMPTZ,
  ends_at TIMESTAMPTZ,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_coupons_percentage_bounds CHECK (
    discount_type <> 'percentage' OR (discount_value >= 1 AND discount_value <= 100)
  ),
  CONSTRAINT chk_coupons_date_window CHECK (
    starts_at IS NULL OR ends_at IS NULL OR ends_at > starts_at
  )
);

CREATE TABLE IF NOT EXISTS public.coupon_product_eligibility (
  coupon_id UUID NOT NULL REFERENCES public.coupons(id) ON DELETE CASCADE,
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE RESTRICT,
  PRIMARY KEY (coupon_id, product_id)
);

CREATE TABLE IF NOT EXISTS public.coupon_category_eligibility (
  coupon_id UUID NOT NULL REFERENCES public.coupons(id) ON DELETE CASCADE,
  category_id UUID NOT NULL REFERENCES public.categories(id) ON DELETE RESTRICT,
  PRIMARY KEY (coupon_id, category_id)
);

-- ============================================================================
-- Section 9: Customer Addresses, Orders, Items & Status History Foundations
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.addresses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  label TEXT NOT NULL DEFAULT 'Home',
  recipient_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  line1 TEXT NOT NULL,
  line2 TEXT NOT NULL DEFAULT '',
  landmark TEXT NOT NULL DEFAULT '',
  area TEXT NOT NULL DEFAULT '',
  city TEXT NOT NULL DEFAULT 'Mangaluru',
  state TEXT NOT NULL DEFAULT 'Karnataka',
  pincode TEXT NOT NULL DEFAULT '',
  latitude NUMERIC(9, 6),
  longitude NUMERIC(9, 6),
  is_default BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number TEXT NOT NULL UNIQUE,
  user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  customer_snapshot JSONB NOT NULL DEFAULT '{}'::jsonb,
  delivery_address_snapshot JSONB NOT NULL DEFAULT '{}'::jsonb,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (
    status IN ('pending', 'accepted', 'preparing', 'ready', 'out_for_delivery', 'delivered', 'cancelled', 'rejected')
  ),
  payment_status TEXT NOT NULL DEFAULT 'unpaid' CHECK (
    payment_status IN ('unpaid', 'pending', 'paid', 'failed', 'refunded', 'partially_refunded', 'cod_pending', 'cod_collected')
  ),
  payment_method TEXT CHECK (payment_method IN ('online', 'cod')),
  order_type TEXT NOT NULL DEFAULT 'immediate' CHECK (order_type IN ('immediate', 'scheduled')),
  scheduled_for TIMESTAMPTZ,
  delivery_slot_id UUID,
  delivery_slot_snapshot JSONB,
  delivery_zone_id UUID,
  delivery_status TEXT NOT NULL DEFAULT 'unassigned',
  subtotal_paise BIGINT NOT NULL DEFAULT 0 CHECK (subtotal_paise >= 0),
  discount_paise BIGINT NOT NULL DEFAULT 0 CHECK (discount_paise >= 0),
  delivery_fee_paise BIGINT NOT NULL DEFAULT 0 CHECK (delivery_fee_paise >= 0),
  tax_paise BIGINT NOT NULL DEFAULT 0 CHECK (tax_paise >= 0),
  total_paise BIGINT NOT NULL DEFAULT 0 CHECK (total_paise >= 0),
  tax_snapshot JSONB,
  coupon_id UUID,
  coupon_code_snapshot TEXT,
  cancellation_reason TEXT,
  admin_notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.order_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE RESTRICT,
  product_id UUID REFERENCES public.products(id) ON DELETE SET NULL,
  product_name_snapshot TEXT NOT NULL,
  sku_snapshot TEXT,
  dietary_type_snapshot TEXT,
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  unit_price_paise BIGINT NOT NULL CHECK (unit_price_paise >= 0),
  options_price_paise BIGINT NOT NULL DEFAULT 0 CHECK (options_price_paise >= 0),
  line_total_paise BIGINT NOT NULL CHECK (line_total_paise >= 0),
  tax_snapshot JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.order_item_options (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_item_id UUID NOT NULL REFERENCES public.order_items(id) ON DELETE RESTRICT,
  option_group_name_snapshot TEXT NOT NULL,
  option_name_snapshot TEXT NOT NULL,
  price_delta_paise BIGINT NOT NULL DEFAULT 0 CHECK (price_delta_paise >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.order_status_history (
  id BIGSERIAL PRIMARY KEY,
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE RESTRICT,
  from_status TEXT,
  to_status TEXT NOT NULL CHECK (
    to_status IN ('pending', 'accepted', 'preparing', 'ready', 'out_for_delivery', 'delivered', 'cancelled', 'rejected')
  ),
  changed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.coupon_redemptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  coupon_id UUID NOT NULL REFERENCES public.coupons(id) ON DELETE RESTRICT,
  order_id UUID NOT NULL UNIQUE REFERENCES public.orders(id) ON DELETE RESTRICT,
  user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  discount_paise BIGINT NOT NULL CHECK (discount_paise >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- Section 10: Future Payment & Refund Status Foundation (No Gateway Secrets)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE RESTRICT,
  method TEXT NOT NULL DEFAULT 'online' CHECK (method IN ('online', 'cod')),
  gateway TEXT,
  gateway_order_id TEXT UNIQUE,
  gateway_payment_id TEXT UNIQUE,
  amount_paise BIGINT NOT NULL CHECK (amount_paise >= 0),
  currency TEXT NOT NULL DEFAULT 'INR',
  status TEXT NOT NULL DEFAULT 'pending' CHECK (
    status IN ('created', 'pending', 'authorized', 'paid', 'failed', 'cancelled', 'refunded', 'partially_refunded', 'cod_pending', 'cod_collected')
  ),
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.refunds (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE RESTRICT,
  payment_id UUID REFERENCES public.payments(id) ON DELETE RESTRICT,
  amount_paise BIGINT NOT NULL CHECK (amount_paise > 0),
  reason TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'requested' CHECK (
    status IN ('requested', 'approved', 'processed', 'rejected', 'failed')
  ),
  gateway_refund_id TEXT UNIQUE,
  requested_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  approved_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- Section 11: Delivery Zones, Pre-Order Slots & Business Settings
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.delivery_zones (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  zone_type TEXT NOT NULL DEFAULT 'locality' CHECK (zone_type IN ('radius', 'locality', 'pincode')),
  rules JSONB NOT NULL DEFAULT '{}'::jsonb,
  delivery_fee_paise BIGINT NOT NULL DEFAULT 0 CHECK (delivery_fee_paise >= 0),
  min_order_paise BIGINT NOT NULL DEFAULT 0 CHECK (min_order_paise >= 0),
  free_delivery_above_paise BIGINT CHECK (free_delivery_above_paise IS NULL OR free_delivery_above_paise >= 0),
  estimated_minutes_text TEXT NOT NULL DEFAULT '',
  is_active BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.delivery_slots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  label TEXT NOT NULL,
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  cutoff_minutes_before INTEGER NOT NULL DEFAULT 60 CHECK (cutoff_minutes_before >= 0),
  max_capacity INTEGER CHECK (max_capacity IS NULL OR max_capacity >= 1),
  is_active BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_delivery_slots_time CHECK (end_time > start_time)
);

CREATE TABLE IF NOT EXISTS public.business_settings (
  key TEXT PRIMARY KEY,
  value JSONB NOT NULL DEFAULT '{}'::jsonb,
  description TEXT NOT NULL DEFAULT '',
  updated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- Section 12: Tax & Invoice Configuration / Snapshot Groundwork (Disabled)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.tax_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  is_tax_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  gst_registered BOOLEAN,
  gstin TEXT,
  legal_name TEXT,
  pricing_mode TEXT NOT NULL DEFAULT 'exclusive' CHECK (pricing_mode IN ('exclusive', 'inclusive')),
  notes TEXT NOT NULL DEFAULT 'GST setup unconfigured and disabled pending owner and tax-advisor confirmation.',
  updated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.tax_components (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL CHECK (code IN ('CGST', 'SGST', 'IGST')),
  name TEXT NOT NULL,
  rate_bps INTEGER NOT NULL DEFAULT 0 CHECK (rate_bps >= 0 AND rate_bps <= 10000),
  scope TEXT NOT NULL DEFAULT 'all',
  effective_from DATE NOT NULL DEFAULT CURRENT_DATE,
  effective_to DATE,
  is_active BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_tax_components_dates CHECK (effective_to IS NULL OR effective_to >= effective_from)
);

CREATE TABLE IF NOT EXISTS public.invoice_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  is_invoicing_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  prefix TEXT NOT NULL DEFAULT 'FRS',
  next_sequence BIGINT NOT NULL DEFAULT 1 CHECK (next_sequence >= 1),
  legal_entity_name TEXT,
  registered_address TEXT,
  footer_note TEXT,
  updated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.invoices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL UNIQUE REFERENCES public.orders(id) ON DELETE RESTRICT,
  invoice_number TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'issued', 'void')),
  seller_snapshot JSONB NOT NULL DEFAULT '{}'::jsonb,
  buyer_snapshot JSONB NOT NULL DEFAULT '{}'::jsonb,
  tax_breakdown_snapshot JSONB NOT NULL DEFAULT '{}'::jsonb,
  subtotal_paise BIGINT NOT NULL DEFAULT 0 CHECK (subtotal_paise >= 0),
  discount_paise BIGINT NOT NULL DEFAULT 0 CHECK (discount_paise >= 0),
  tax_paise BIGINT NOT NULL DEFAULT 0 CHECK (tax_paise >= 0),
  total_paise BIGINT NOT NULL DEFAULT 0 CHECK (total_paise >= 0),
  issued_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- Section 13: Banners & Homepage Content
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.banners (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  subtitle TEXT NOT NULL DEFAULT '',
  image_url TEXT,
  storage_path TEXT,
  alt_text TEXT NOT NULL DEFAULT '',
  cta_label TEXT NOT NULL DEFAULT '',
  cta_link TEXT NOT NULL DEFAULT '',
  placement TEXT NOT NULL DEFAULT 'home_hero' CHECK (
    placement IN ('home_hero', 'home_promo', 'category_strip', 'announcement')
  ),
  display_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT FALSE,
  starts_at TIMESTAMPTZ,
  ends_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_banners_window CHECK (starts_at IS NULL OR ends_at IS NULL OR ends_at > starts_at)
);

-- ============================================================================
-- Section 14: Notifications & Activity Logs
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  recipient_user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  permission_scope TEXT,
  type TEXT NOT NULL DEFAULT 'system',
  title TEXT NOT NULL,
  body TEXT NOT NULL DEFAULT '',
  entity_type TEXT,
  entity_id TEXT,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  read_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.activity_logs (
  id BIGSERIAL PRIMARY KEY,
  actor_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  actor_email_snapshot TEXT,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- Section 15: Deferred Foreign Keys, Unique Constraints & Indexes
-- ============================================================================
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_orders_delivery_slot') THEN
    ALTER TABLE public.orders
      ADD CONSTRAINT fk_orders_delivery_slot
      FOREIGN KEY (delivery_slot_id) REFERENCES public.delivery_slots(id) ON DELETE SET NULL;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_orders_delivery_zone') THEN
    ALTER TABLE public.orders
      ADD CONSTRAINT fk_orders_delivery_zone
      FOREIGN KEY (delivery_zone_id) REFERENCES public.delivery_zones(id) ON DELETE SET NULL;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_orders_coupon') THEN
    ALTER TABLE public.orders
      ADD CONSTRAINT fk_orders_coupon
      FOREIGN KEY (coupon_id) REFERENCES public.coupons(id) ON DELETE SET NULL;
  END IF;
END $$;

-- Partial unique indexes
CREATE UNIQUE INDEX IF NOT EXISTS idx_product_images_one_primary
  ON public.product_images (product_id) WHERE is_primary = TRUE;

CREATE UNIQUE INDEX IF NOT EXISTS idx_addresses_one_default
  ON public.addresses (user_id) WHERE is_default = TRUE;

CREATE UNIQUE INDEX IF NOT EXISTS idx_inventory_items_product_unique
  ON public.inventory_items (product_id) WHERE product_id IS NOT NULL;

-- Search, filter & foreign-key indexes
CREATE INDEX IF NOT EXISTS idx_user_roles_user_active ON public.user_roles (user_id, is_active);
CREATE INDEX IF NOT EXISTS idx_user_roles_role_active ON public.user_roles (role_id, is_active);
CREATE INDEX IF NOT EXISTS idx_categories_parent ON public.categories (parent_id, display_order);
CREATE INDEX IF NOT EXISTS idx_products_category ON public.products (category_id, subcategory_id);
CREATE INDEX IF NOT EXISTS idx_products_status_soldout ON public.products (status, is_sold_out, display_order);
CREATE INDEX IF NOT EXISTS idx_product_images_product ON public.product_images (product_id, display_order);
CREATE INDEX IF NOT EXISTS idx_product_options_group ON public.product_options (group_id, display_order);
CREATE INDEX IF NOT EXISTS idx_inventory_items_supplier ON public.inventory_items (preferred_supplier_id);
CREATE INDEX IF NOT EXISTS idx_stock_movements_item_created ON public.stock_movements (inventory_item_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_coupons_active_dates ON public.coupons (is_active, starts_at, ends_at);
CREATE INDEX IF NOT EXISTS idx_orders_status_created ON public.orders (status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_orders_user_created ON public.orders (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_orders_payment_status ON public.orders (payment_status);
CREATE INDEX IF NOT EXISTS idx_order_items_order ON public.order_items (order_id);
CREATE INDEX IF NOT EXISTS idx_order_status_history_order ON public.order_status_history (order_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_notifications_scope_read ON public.notifications (permission_scope, is_read, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_activity_logs_entity_created ON public.activity_logs (entity_type, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_activity_logs_actor_created ON public.activity_logs (actor_id, created_at DESC);

-- ============================================================================
-- Section 16: Triggers, Security Helpers & Transactional RPC Functions
-- ============================================================================

-- 16.1 Attach updated_at triggers idempotently
DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'profiles', 'roles', 'user_roles', 'categories', 'products',
    'product_option_groups', 'product_options', 'suppliers', 'inventory_items',
    'coupons', 'addresses', 'orders', 'payments', 'refunds',
    'delivery_zones', 'delivery_slots', 'business_settings',
    'tax_settings', 'tax_components', 'invoice_settings', 'banners'
  ]
  LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS trg_%I_updated_at ON public.%I;', tbl, tbl);
    EXECUTE format(
      'CREATE TRIGGER trg_%I_updated_at BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();',
      tbl, tbl
    );
  END LOOP;
END $$;

-- 16.2 Auth user -> profile sync (NEVER assigns any admin/staff role)
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name, is_active)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data ->> 'full_name', ''),
    TRUE
  )
  ON CONFLICT (id) DO UPDATE
    SET email = EXCLUDED.email;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- 16.3 Security & RBAC lookup helpers (SECURITY DEFINER with fixed search_path)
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
      AND ur.is_active = TRUE
      AND r.is_active = TRUE
  );
$$;

CREATE OR REPLACE FUNCTION public.is_owner(p_user_id UUID DEFAULT auth.uid())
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
      AND ur.is_active = TRUE
      AND r.is_active = TRUE
      AND r.code = 'owner'
  );
$$;

CREATE OR REPLACE FUNCTION public.has_permission(p_permission_code TEXT)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT CASE
    WHEN auth.uid() IS NULL THEN FALSE
    WHEN public.is_owner(auth.uid()) THEN TRUE
    ELSE EXISTS (
      SELECT 1
      FROM public.profiles p
      JOIN public.user_roles ur ON ur.user_id = p.id
      JOIN public.roles r ON r.id = ur.role_id
      JOIN public.role_permissions rp ON rp.role_id = r.id
      JOIN public.permissions perm ON perm.id = rp.permission_id
      WHERE p.id = auth.uid()
        AND p.is_active = TRUE
        AND ur.is_active = TRUE
        AND r.is_active = TRUE
        AND perm.code = p_permission_code
    )
  END;
$$;

CREATE OR REPLACE FUNCTION public.has_any_permission(p_permission_codes TEXT[])
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT CASE
    WHEN auth.uid() IS NULL THEN FALSE
    WHEN public.is_owner(auth.uid()) THEN TRUE
    ELSE EXISTS (
      SELECT 1
      FROM public.profiles p
      JOIN public.user_roles ur ON ur.user_id = p.id
      JOIN public.roles r ON r.id = ur.role_id
      JOIN public.role_permissions rp ON rp.role_id = r.id
      JOIN public.permissions perm ON perm.id = rp.permission_id
      WHERE p.id = auth.uid()
        AND p.is_active = TRUE
        AND ur.is_active = TRUE
        AND r.is_active = TRUE
        AND perm.code = ANY(p_permission_codes)
    )
  END;
$$;

-- 16.4 Returns authenticated caller's profile, roles & permissions for UI gating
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

  SELECT id, email, full_name, is_active INTO v_profile
  FROM public.profiles
  WHERE id = v_uid;

  IF NOT FOUND OR v_profile.is_active = FALSE THEN
    RETURN jsonb_build_object(
      'authenticated', TRUE,
      'is_active', FALSE,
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
    SELECT COALESCE(array_agg(DISTINCT perm.code ORDER BY perm.code), '{}')
    INTO v_permissions
    FROM public.user_roles ur
    JOIN public.roles r ON r.id = ur.role_id
    JOIN public.role_permissions rp ON rp.role_id = r.id
    JOIN public.permissions perm ON perm.id = rp.permission_id
    WHERE ur.user_id = v_uid AND ur.is_active = TRUE AND r.is_active = TRUE;
  END IF;

  RETURN jsonb_build_object(
    'authenticated', TRUE,
    'is_active', TRUE,
    'profile', jsonb_build_object('id', v_profile.id, 'email', v_profile.email, 'full_name', v_profile.full_name),
    'roles', to_jsonb(v_roles),
    'permissions', to_jsonb(v_permissions)
  );
END;
$$;

-- 16.5 Prevent removing/deactivating the last active owner
CREATE OR REPLACE FUNCTION public.prevent_last_owner_removal()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
  v_owner_role_id UUID;
  v_remaining_owners INTEGER;
BEGIN
  SELECT id INTO v_owner_role_id FROM public.roles WHERE code = 'owner';

  IF OLD.role_id = v_owner_role_id AND OLD.is_active = TRUE THEN
    IF TG_OP = 'DELETE' OR (TG_OP = 'UPDATE' AND (NEW.is_active = FALSE OR NEW.role_id <> v_owner_role_id)) THEN
      SELECT COUNT(*) INTO v_remaining_owners
      FROM public.user_roles ur
      JOIN public.profiles p ON p.id = ur.user_id
      WHERE ur.role_id = v_owner_role_id
        AND ur.is_active = TRUE
        AND p.is_active = TRUE
        AND ur.id <> OLD.id;

      IF v_remaining_owners = 0 THEN
        RAISE EXCEPTION 'Cannot revoke or delete the last active owner account.';
      END IF;
    END IF;
  END IF;

  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_prevent_last_owner_removal ON public.user_roles;
CREATE TRIGGER trg_prevent_last_owner_removal
  BEFORE UPDATE OR DELETE ON public.user_roles
  FOR EACH ROW EXECUTE FUNCTION public.prevent_last_owner_removal();

-- 16.6 Protect restricted profile columns from self-escalation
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
    IF NEW.admin_notes IS DISTINCT FROM OLD.admin_notes AND NOT public.has_permission('customers.view') THEN
      RAISE EXCEPTION 'Insufficient permission to edit admin_notes.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_protect_profile_restricted_fields ON public.profiles;
CREATE TRIGGER trg_protect_profile_restricted_fields
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.protect_profile_restricted_fields();

-- 16.7 Immutability guard for audit logs, stock movements & order history
CREATE OR REPLACE FUNCTION public.block_immutable_record_mutation()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  RAISE EXCEPTION 'Table % is append-only; UPDATE and DELETE are prohibited.', TG_TABLE_NAME;
END;
$$;

DROP TRIGGER IF EXISTS trg_activity_logs_immutable ON public.activity_logs;
CREATE TRIGGER trg_activity_logs_immutable
  BEFORE UPDATE OR DELETE ON public.activity_logs
  FOR EACH ROW EXECUTE FUNCTION public.block_immutable_record_mutation();

DROP TRIGGER IF EXISTS trg_stock_movements_immutable ON public.stock_movements;
CREATE TRIGGER trg_stock_movements_immutable
  BEFORE UPDATE OR DELETE ON public.stock_movements
  FOR EACH ROW EXECUTE FUNCTION public.block_immutable_record_mutation();

DROP TRIGGER IF EXISTS trg_order_status_history_immutable ON public.order_status_history;
CREATE TRIGGER trg_order_status_history_immutable
  BEFORE UPDATE OR DELETE ON public.order_status_history
  FOR EACH ROW EXECUTE FUNCTION public.block_immutable_record_mutation();

DROP TRIGGER IF EXISTS trg_order_items_immutable ON public.order_items;
CREATE TRIGGER trg_order_items_immutable
  BEFORE UPDATE OR DELETE ON public.order_items
  FOR EACH ROW EXECUTE FUNCTION public.block_immutable_record_mutation();

DROP TRIGGER IF EXISTS trg_order_item_options_immutable ON public.order_item_options;
CREATE TRIGGER trg_order_item_options_immutable
  BEFORE UPDATE OR DELETE ON public.order_item_options
  FOR EACH ROW EXECUTE FUNCTION public.block_immutable_record_mutation();

-- 16.7b Protect order historical snapshots & enforce legal state machine even on direct updates
CREATE OR REPLACE FUNCTION public.protect_orders_integrity()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
  v_legal BOOLEAN := FALSE;
BEGIN
  IF NEW.order_number IS DISTINCT FROM OLD.order_number
     OR NEW.customer_snapshot IS DISTINCT FROM OLD.customer_snapshot
     OR NEW.delivery_address_snapshot IS DISTINCT FROM OLD.delivery_address_snapshot
     OR NEW.subtotal_paise IS DISTINCT FROM OLD.subtotal_paise
     OR NEW.discount_paise IS DISTINCT FROM OLD.discount_paise
     OR NEW.delivery_fee_paise IS DISTINCT FROM OLD.delivery_fee_paise
     OR NEW.tax_paise IS DISTINCT FROM OLD.tax_paise
     OR NEW.total_paise IS DISTINCT FROM OLD.total_paise
     OR NEW.tax_snapshot IS DISTINCT FROM OLD.tax_snapshot THEN
    RAISE EXCEPTION 'Order snapshots and monetary totals are immutable once recorded.';
  END IF;

  IF NEW.status IS DISTINCT FROM OLD.status THEN
    v_legal := CASE OLD.status
      WHEN 'pending' THEN NEW.status IN ('accepted', 'rejected', 'cancelled')
      WHEN 'accepted' THEN NEW.status IN ('preparing', 'cancelled')
      WHEN 'preparing' THEN NEW.status IN ('ready', 'cancelled')
      WHEN 'ready' THEN NEW.status IN ('out_for_delivery', 'delivered', 'cancelled')
      WHEN 'out_for_delivery' THEN NEW.status IN ('delivered', 'cancelled')
      ELSE FALSE
    END;

    IF NOT v_legal THEN
      RAISE EXCEPTION 'Illegal order status transition from "%" to "%".', OLD.status, NEW.status;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_protect_orders_integrity ON public.orders;
CREATE TRIGGER trg_protect_orders_integrity
  BEFORE UPDATE ON public.orders
  FOR EACH ROW EXECUTE FUNCTION public.protect_orders_integrity();

-- 16.8 First-owner manual bootstrap (ONLY runnable from SQL Editor / postgres; NEVER exposed to API)
CREATE OR REPLACE FUNCTION public.bootstrap_first_owner(p_email TEXT)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
DECLARE
  v_user_id UUID;
  v_owner_role_id UUID;
  v_existing_owners INTEGER;
BEGIN
  SELECT id INTO v_owner_role_id FROM public.roles WHERE code = 'owner';
  IF v_owner_role_id IS NULL THEN
    RAISE EXCEPTION 'Owner role not found. Ensure seed section ran first.';
  END IF;

  SELECT COUNT(*) INTO v_existing_owners
  FROM public.user_roles
  WHERE role_id = v_owner_role_id AND is_active = TRUE;

  IF v_existing_owners > 0 THEN
    RAISE EXCEPTION 'Bootstrap aborted: an active owner already exists.';
  END IF;

  SELECT id INTO v_user_id
  FROM auth.users
  WHERE lower(email) = lower(trim(p_email))
  LIMIT 1;

  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Auth user with email "%" not found. Create the user in Supabase Authentication first.', p_email;
  END IF;

  INSERT INTO public.profiles (id, email, full_name, is_active)
  VALUES (v_user_id, lower(trim(p_email)), 'Owner', TRUE)
  ON CONFLICT (id) DO UPDATE SET is_active = TRUE, email = EXCLUDED.email;

  INSERT INTO public.user_roles (user_id, role_id, is_active, assigned_by)
  VALUES (v_user_id, v_owner_role_id, TRUE, v_user_id)
  ON CONFLICT (user_id, role_id) DO UPDATE SET is_active = TRUE, revoked_at = NULL;

  INSERT INTO public.activity_logs (actor_id, actor_email_snapshot, action, entity_type, entity_id, metadata)
  VALUES (v_user_id, lower(trim(p_email)), 'bootstrap_first_owner', 'user_roles', v_user_id::TEXT, '{"role":"owner"}'::jsonb);

  RETURN format('Owner role granted to %s (%s).', p_email, v_user_id);
END;
$$;

-- 16.9 Atomic stock adjustment RPC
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
  IF NOT public.has_permission('inventory.adjust') THEN
    RAISE EXCEPTION 'Permission denied: inventory.adjust required.';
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

-- 16.10 Controlled order status transition RPC
CREATE OR REPLACE FUNCTION public.transition_order_status(
  p_order_id UUID,
  p_to_status TEXT,
  p_note TEXT DEFAULT NULL,
  p_cancellation_reason TEXT DEFAULT NULL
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
BEGIN
  IF NOT public.has_permission('orders.manage') THEN
    RAISE EXCEPTION 'Permission denied: orders.manage required.';
  END IF;

  SELECT * INTO v_order FROM public.orders WHERE id = p_order_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Order not found.';
  END IF;

  IF v_order.status = p_to_status THEN
    RAISE EXCEPTION 'Order is already in status "%".', p_to_status;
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
    RAISE EXCEPTION 'Illegal order status transition from "%" to "%".', v_order.status, p_to_status;
  END IF;

  IF p_to_status IN ('cancelled', 'rejected') AND trim(COALESCE(p_cancellation_reason, '')) = '' THEN
    RAISE EXCEPTION 'A reason is required when cancelling or rejecting an order.';
  END IF;

  SELECT email INTO v_actor_email FROM public.profiles WHERE id = v_uid;

  UPDATE public.orders
  SET
    status = p_to_status,
    cancellation_reason = COALESCE(NULLIF(trim(p_cancellation_reason), ''), cancellation_reason)
  WHERE id = p_order_id;

  INSERT INTO public.order_status_history (order_id, from_status, to_status, changed_by, note)
  VALUES (p_order_id, v_order.status, p_to_status, v_uid, NULLIF(trim(COALESCE(p_note, p_cancellation_reason, '')), ''));

  INSERT INTO public.activity_logs (actor_id, actor_email_snapshot, action, entity_type, entity_id, metadata)
  VALUES (
    v_uid, v_actor_email, 'order_status_transition', 'order', p_order_id::TEXT,
    jsonb_build_object('order_number', v_order.order_number, 'from', v_order.status, 'to', p_to_status)
  );

  RETURN jsonb_build_object('order_id', p_order_id, 'from_status', v_order.status, 'to_status', p_to_status);
END;
$$;

-- 16.11 Owner-only role assignment RPC
CREATE OR REPLACE FUNCTION public.assign_user_role(
  p_target_user_id UUID,
  p_role_code TEXT,
  p_is_active BOOLEAN DEFAULT TRUE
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

  SELECT id INTO v_role_id FROM public.roles WHERE code = p_role_code AND is_active = TRUE;
  IF v_role_id IS NULL THEN
    RAISE EXCEPTION 'Role "%" not found or inactive.', p_role_code;
  END IF;

  IF p_target_user_id = v_uid AND p_role_code = 'owner' AND p_is_active = FALSE THEN
    RAISE EXCEPTION 'Owners cannot deactivate their own owner role directly.';
  END IF;

  INSERT INTO public.user_roles (user_id, role_id, is_active, assigned_by, revoked_at)
  VALUES (
    p_target_user_id, v_role_id, p_is_active, v_uid,
    CASE WHEN p_is_active THEN NULL ELSE NOW() END
  )
  ON CONFLICT (user_id, role_id) DO UPDATE
    SET is_active = EXCLUDED.is_active,
        assigned_by = EXCLUDED.assigned_by,
        assigned_at = CASE WHEN EXCLUDED.is_active THEN NOW() ELSE user_roles.assigned_at END,
        revoked_at = CASE WHEN EXCLUDED.is_active THEN NULL ELSE NOW() END;

  SELECT email INTO v_actor_email FROM public.profiles WHERE id = v_uid;

  INSERT INTO public.activity_logs (actor_id, actor_email_snapshot, action, entity_type, entity_id, metadata)
  VALUES (
    v_uid, v_actor_email, 'assign_user_role', 'user_roles', p_target_user_id::TEXT,
    jsonb_build_object('role_code', p_role_code, 'is_active', p_is_active)
  );

  RETURN jsonb_build_object('user_id', p_target_user_id, 'role_code', p_role_code, 'is_active', p_is_active);
END;
$$;

-- 16.12 Single primary product image helper
CREATE OR REPLACE FUNCTION public.set_product_primary_image(
  p_product_id UUID,
  p_image_id UUID
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NOT public.has_permission('products.manage') THEN
    RAISE EXCEPTION 'Permission denied: products.manage required.';
  END IF;

  PERFORM 1
  FROM public.product_images
  WHERE id = p_image_id AND product_id = p_product_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Product image not found for this product.';
  END IF;

  UPDATE public.product_images
  SET is_primary = FALSE
  WHERE product_id = p_product_id AND is_primary = TRUE;

  UPDATE public.product_images
  SET is_primary = TRUE
  WHERE id = p_image_id AND product_id = p_product_id;
END;
$$;

-- 16.13 Honest DB-backed Dashboard KPIs RPC
CREATE OR REPLACE FUNCTION public.get_admin_dashboard_summary(
  p_start_at TIMESTAMPTZ DEFAULT (NOW() - INTERVAL '30 days'),
  p_end_at TIMESTAMPTZ DEFAULT NOW()
)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_paid_sales_paise BIGINT := 0;
  v_paid_orders_count INTEGER := 0;
  v_awaiting_action INTEGER := 0;
  v_preparing INTEGER := 0;
  v_completed INTEGER := 0;
  v_cancelled INTEGER := 0;
  v_low_stock_count INTEGER := 0;
  v_sold_out_products INTEGER := 0;
  v_active_products INTEGER := 0;
  v_aov_paise BIGINT := NULL;
BEGIN
  IF NOT public.has_permission('dashboard.view') THEN
    RAISE EXCEPTION 'Permission denied: dashboard.view required.';
  END IF;

  SELECT
    COALESCE(SUM(total_paise) FILTER (
      WHERE payment_status IN ('paid', 'cod_collected')
        AND status NOT IN ('cancelled', 'rejected')
    ), 0),
    COUNT(*) FILTER (
      WHERE payment_status IN ('paid', 'cod_collected')
        AND status NOT IN ('cancelled', 'rejected')
    ),
    COUNT(*) FILTER (WHERE status = 'pending'),
    COUNT(*) FILTER (WHERE status IN ('accepted', 'preparing', 'ready', 'out_for_delivery')),
    COUNT(*) FILTER (WHERE status = 'delivered'),
    COUNT(*) FILTER (WHERE status IN ('cancelled', 'rejected'))
  INTO v_paid_sales_paise, v_paid_orders_count, v_awaiting_action, v_preparing, v_completed, v_cancelled
  FROM public.orders
  WHERE created_at >= p_start_at AND created_at <= p_end_at;

  IF v_paid_orders_count > 0 THEN
    v_aov_paise := v_paid_sales_paise / v_paid_orders_count;
  END IF;

  SELECT COUNT(*) INTO v_low_stock_count
  FROM public.inventory_items
  WHERE is_active = TRUE AND quantity <= low_stock_threshold;

  SELECT
    COUNT(*) FILTER (WHERE status = 'active' AND is_sold_out = TRUE),
    COUNT(*) FILTER (WHERE status = 'active')
  INTO v_sold_out_products, v_active_products
  FROM public.products;

  RETURN jsonb_build_object(
    'paid_sales_paise', v_paid_sales_paise,
    'paid_orders_count', v_paid_orders_count,
    'average_order_value_paise', v_aov_paise,
    'orders_awaiting_action', v_awaiting_action,
    'orders_in_progress', v_preparing,
    'orders_completed', v_completed,
    'orders_cancelled_or_rejected', v_cancelled,
    'low_stock_items_count', v_low_stock_count,
    'sold_out_products_count', v_sold_out_products,
    'active_products_count', v_active_products
  );
END;
$$;

-- Function execute grants (least privilege)
REVOKE ALL ON FUNCTION public.bootstrap_first_owner(TEXT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.is_active_staff(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_active_staff(UUID) TO authenticated;
REVOKE ALL ON FUNCTION public.is_owner(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_owner(UUID) TO authenticated;
REVOKE ALL ON FUNCTION public.has_permission(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.has_permission(TEXT) TO authenticated;
REVOKE ALL ON FUNCTION public.has_any_permission(TEXT[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.has_any_permission(TEXT[]) TO authenticated;
REVOKE ALL ON FUNCTION public.get_my_access() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_my_access() TO authenticated;
REVOKE ALL ON FUNCTION public.adjust_inventory_stock(UUID, TEXT, NUMERIC, TEXT, UUID, TEXT, UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.adjust_inventory_stock(UUID, TEXT, NUMERIC, TEXT, UUID, TEXT, UUID) TO authenticated;
REVOKE ALL ON FUNCTION public.transition_order_status(UUID, TEXT, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.transition_order_status(UUID, TEXT, TEXT, TEXT) TO authenticated;
REVOKE ALL ON FUNCTION public.assign_user_role(UUID, TEXT, BOOLEAN) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.assign_user_role(UUID, TEXT, BOOLEAN) TO authenticated;
REVOKE ALL ON FUNCTION public.set_product_primary_image(UUID, UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.set_product_primary_image(UUID, UUID) TO authenticated;
REVOKE ALL ON FUNCTION public.get_admin_dashboard_summary(TIMESTAMPTZ, TIMESTAMPTZ) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_admin_dashboard_summary(TIMESTAMPTZ, TIMESTAMPTZ) TO authenticated;

-- ============================================================================
-- Section 17: Row Level Security (RLS) Enablement & Policies
-- ============================================================================
DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'units_of_measure', 'profiles', 'roles', 'permissions', 'role_permissions',
    'user_roles', 'categories', 'products', 'product_images',
    'product_option_groups', 'product_options', 'product_option_group_links',
    'suppliers', 'inventory_items', 'stock_movements', 'coupons',
    'coupon_product_eligibility', 'coupon_category_eligibility',
    'coupon_redemptions', 'addresses', 'orders', 'order_items',
    'order_item_options', 'order_status_history', 'payments', 'refunds',
    'delivery_zones', 'delivery_slots', 'business_settings', 'tax_settings',
    'tax_components', 'invoice_settings', 'invoices', 'banners',
    'notifications', 'activity_logs'
  ]
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY;', tbl);
  END LOOP;
END $$;

-- 17.1 Profiles
DROP POLICY IF EXISTS profiles_select_self_or_staff ON public.profiles;
CREATE POLICY profiles_select_self_or_staff ON public.profiles
  FOR SELECT TO authenticated
  USING (
    id = auth.uid()
    OR public.has_any_permission(ARRAY['roles.manage', 'customers.view', 'orders.view'])
  );

DROP POLICY IF EXISTS profiles_update_self_or_owner ON public.profiles;
CREATE POLICY profiles_update_self_or_owner ON public.profiles
  FOR UPDATE TO authenticated
  USING (id = auth.uid() OR public.has_permission('roles.manage'))
  WITH CHECK (id = auth.uid() OR public.has_permission('roles.manage'));

-- 17.2 RBAC tables (owner-managed; users can view own active assignments)
DROP POLICY IF EXISTS roles_select_staff ON public.roles;
CREATE POLICY roles_select_staff ON public.roles
  FOR SELECT TO authenticated
  USING (public.is_active_staff());

DROP POLICY IF EXISTS roles_manage_owner ON public.roles;
CREATE POLICY roles_manage_owner ON public.roles
  FOR ALL TO authenticated
  USING (public.has_permission('roles.manage'))
  WITH CHECK (public.has_permission('roles.manage'));

DROP POLICY IF EXISTS permissions_select_staff ON public.permissions;
CREATE POLICY permissions_select_staff ON public.permissions
  FOR SELECT TO authenticated
  USING (public.is_active_staff());

DROP POLICY IF EXISTS role_permissions_select_staff ON public.role_permissions;
CREATE POLICY role_permissions_select_staff ON public.role_permissions
  FOR SELECT TO authenticated
  USING (public.is_active_staff());

DROP POLICY IF EXISTS role_permissions_manage_owner ON public.role_permissions;
CREATE POLICY role_permissions_manage_owner ON public.role_permissions
  FOR ALL TO authenticated
  USING (public.has_permission('roles.manage'))
  WITH CHECK (public.has_permission('roles.manage'));

DROP POLICY IF EXISTS user_roles_select_own_or_owner ON public.user_roles;
CREATE POLICY user_roles_select_own_or_owner ON public.user_roles
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.has_permission('roles.manage'));

DROP POLICY IF EXISTS user_roles_write_owner ON public.user_roles;
CREATE POLICY user_roles_write_owner ON public.user_roles
  FOR ALL TO authenticated
  USING (public.has_permission('roles.manage'))
  WITH CHECK (public.has_permission('roles.manage'));

-- 17.3 Units of Measure
DROP POLICY IF EXISTS units_select_authenticated ON public.units_of_measure;
CREATE POLICY units_select_authenticated ON public.units_of_measure
  FOR SELECT TO authenticated
  USING (is_active = TRUE OR public.has_permission('inventory.view'));

DROP POLICY IF EXISTS units_manage_inventory ON public.units_of_measure;
CREATE POLICY units_manage_inventory ON public.units_of_measure
  FOR ALL TO authenticated
  USING (public.has_permission('inventory.adjust'))
  WITH CHECK (public.has_permission('inventory.adjust'));

-- 17.4 Categories & Catalog (Public read ONLY on active/published catalog)
DROP POLICY IF EXISTS categories_public_read ON public.categories;
CREATE POLICY categories_public_read ON public.categories
  FOR SELECT TO anon, authenticated
  USING (is_active = TRUE OR public.has_any_permission(ARRAY['categories.manage', 'products.view']));

DROP POLICY IF EXISTS categories_admin_write ON public.categories;
CREATE POLICY categories_admin_write ON public.categories
  FOR ALL TO authenticated
  USING (public.has_permission('categories.manage'))
  WITH CHECK (public.has_permission('categories.manage'));

DROP POLICY IF EXISTS products_public_read ON public.products;
CREATE POLICY products_public_read ON public.products
  FOR SELECT TO anon, authenticated
  USING (status = 'active' OR public.has_any_permission(ARRAY['products.view', 'products.manage', 'inventory.adjust']));

DROP POLICY IF EXISTS products_admin_write ON public.products;
CREATE POLICY products_admin_write ON public.products
  FOR ALL TO authenticated
  USING (public.has_any_permission(ARRAY['products.manage', 'inventory.adjust']))
  WITH CHECK (public.has_any_permission(ARRAY['products.manage', 'inventory.adjust']));

DROP POLICY IF EXISTS product_images_public_read ON public.product_images;
CREATE POLICY product_images_public_read ON public.product_images
  FOR SELECT TO anon, authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.products pr
      WHERE pr.id = product_id AND (pr.status = 'active' OR public.has_any_permission(ARRAY['products.view', 'products.manage']))
    )
  );

DROP POLICY IF EXISTS product_images_admin_write ON public.product_images;
CREATE POLICY product_images_admin_write ON public.product_images
  FOR ALL TO authenticated
  USING (public.has_permission('products.manage'))
  WITH CHECK (public.has_permission('products.manage'));

DROP POLICY IF EXISTS option_groups_public_read ON public.product_option_groups;
CREATE POLICY option_groups_public_read ON public.product_option_groups
  FOR SELECT TO anon, authenticated
  USING (is_active = TRUE OR public.has_any_permission(ARRAY['products.view', 'products.manage']));

DROP POLICY IF EXISTS option_groups_admin_write ON public.product_option_groups;
CREATE POLICY option_groups_admin_write ON public.product_option_groups
  FOR ALL TO authenticated
  USING (public.has_permission('products.manage'))
  WITH CHECK (public.has_permission('products.manage'));

DROP POLICY IF EXISTS options_public_read ON public.product_options;
CREATE POLICY options_public_read ON public.product_options
  FOR SELECT TO anon, authenticated
  USING (is_active = TRUE OR public.has_any_permission(ARRAY['products.view', 'products.manage']));

DROP POLICY IF EXISTS options_admin_write ON public.product_options;
CREATE POLICY options_admin_write ON public.product_options
  FOR ALL TO authenticated
  USING (public.has_permission('products.manage'))
  WITH CHECK (public.has_permission('products.manage'));

DROP POLICY IF EXISTS option_links_public_read ON public.product_option_group_links;
CREATE POLICY option_links_public_read ON public.product_option_group_links
  FOR SELECT TO anon, authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.products pr
      WHERE pr.id = product_id AND (pr.status = 'active' OR public.has_any_permission(ARRAY['products.view', 'products.manage']))
    )
  );

DROP POLICY IF EXISTS option_links_admin_write ON public.product_option_group_links;
CREATE POLICY option_links_admin_write ON public.product_option_group_links
  FOR ALL TO authenticated
  USING (public.has_permission('products.manage'))
  WITH CHECK (public.has_permission('products.manage'));

-- 17.5 Suppliers & Inventory
DROP POLICY IF EXISTS suppliers_read ON public.suppliers;
CREATE POLICY suppliers_read ON public.suppliers
  FOR SELECT TO authenticated
  USING (public.has_any_permission(ARRAY['suppliers.manage', 'inventory.view']));

DROP POLICY IF EXISTS suppliers_write ON public.suppliers;
CREATE POLICY suppliers_write ON public.suppliers
  FOR ALL TO authenticated
  USING (public.has_permission('suppliers.manage'))
  WITH CHECK (public.has_permission('suppliers.manage'));

DROP POLICY IF EXISTS inventory_items_read ON public.inventory_items;
CREATE POLICY inventory_items_read ON public.inventory_items
  FOR SELECT TO authenticated
  USING (public.has_any_permission(ARRAY['inventory.view', 'inventory.adjust']));

DROP POLICY IF EXISTS inventory_items_write ON public.inventory_items;
CREATE POLICY inventory_items_write ON public.inventory_items
  FOR ALL TO authenticated
  USING (public.has_permission('inventory.adjust'))
  WITH CHECK (public.has_permission('inventory.adjust'));

-- Stock movements: read-only for authorized staff; writes strictly via adjust_inventory_stock RPC
DROP POLICY IF EXISTS stock_movements_read ON public.stock_movements;
CREATE POLICY stock_movements_read ON public.stock_movements
  FOR SELECT TO authenticated
  USING (public.has_any_permission(ARRAY['inventory.view', 'inventory.adjust']));

-- 17.6 Coupons
DROP POLICY IF EXISTS coupons_staff_read ON public.coupons;
CREATE POLICY coupons_staff_read ON public.coupons
  FOR SELECT TO authenticated
  USING (public.has_any_permission(ARRAY['coupons.manage', 'orders.view']));

DROP POLICY IF EXISTS coupons_admin_write ON public.coupons;
CREATE POLICY coupons_admin_write ON public.coupons
  FOR ALL TO authenticated
  USING (public.has_permission('coupons.manage'))
  WITH CHECK (public.has_permission('coupons.manage'));

DROP POLICY IF EXISTS coupon_prod_elig_all ON public.coupon_product_eligibility;
CREATE POLICY coupon_prod_elig_all ON public.coupon_product_eligibility
  FOR ALL TO authenticated
  USING (public.has_permission('coupons.manage'))
  WITH CHECK (public.has_permission('coupons.manage'));

DROP POLICY IF EXISTS coupon_cat_elig_all ON public.coupon_category_eligibility;
CREATE POLICY coupon_cat_elig_all ON public.coupon_category_eligibility
  FOR ALL TO authenticated
  USING (public.has_permission('coupons.manage'))
  WITH CHECK (public.has_permission('coupons.manage'));

DROP POLICY IF EXISTS coupon_redemptions_read ON public.coupon_redemptions;
CREATE POLICY coupon_redemptions_read ON public.coupon_redemptions
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.has_any_permission(ARRAY['coupons.manage', 'orders.view']));

-- 17.7 Addresses & Orders (Strict customer isolation + role-scoped admin access)
DROP POLICY IF EXISTS addresses_own_or_pii ON public.addresses;
CREATE POLICY addresses_own_or_pii ON public.addresses
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.has_permission('customers.view_pii'));

DROP POLICY IF EXISTS addresses_own_write ON public.addresses;
CREATE POLICY addresses_own_write ON public.addresses
  FOR ALL TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS orders_select_own_or_staff ON public.orders;
CREATE POLICY orders_select_own_or_staff ON public.orders
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.has_any_permission(ARRAY['orders.view', 'orders.manage']));

DROP POLICY IF EXISTS orders_update_admin ON public.orders;
CREATE POLICY orders_update_admin ON public.orders
  FOR UPDATE TO authenticated
  USING (public.has_permission('orders.manage'))
  WITH CHECK (public.has_permission('orders.manage'));

DROP POLICY IF EXISTS order_items_select_own_or_staff ON public.order_items;
CREATE POLICY order_items_select_own_or_staff ON public.order_items
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.orders o
      WHERE o.id = order_id AND (o.user_id = auth.uid() OR public.has_any_permission(ARRAY['orders.view', 'orders.manage']))
    )
  );

DROP POLICY IF EXISTS order_item_options_select_own_or_staff ON public.order_item_options;
CREATE POLICY order_item_options_select_own_or_staff ON public.order_item_options
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.order_items oi
      JOIN public.orders o ON o.id = oi.order_id
      WHERE oi.id = order_item_id AND (o.user_id = auth.uid() OR public.has_any_permission(ARRAY['orders.view', 'orders.manage']))
    )
  );

DROP POLICY IF EXISTS order_history_select_own_or_staff ON public.order_status_history;
CREATE POLICY order_history_select_own_or_staff ON public.order_status_history
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.orders o
      WHERE o.id = order_id AND (o.user_id = auth.uid() OR public.has_any_permission(ARRAY['orders.view', 'orders.manage']))
    )
  );

DROP POLICY IF EXISTS payments_select_own_or_staff ON public.payments;
CREATE POLICY payments_select_own_or_staff ON public.payments
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.orders o
      WHERE o.id = order_id AND (o.user_id = auth.uid() OR public.has_any_permission(ARRAY['orders.view', 'tax.view']))
    )
  );

DROP POLICY IF EXISTS refunds_select_own_or_staff ON public.refunds;
CREATE POLICY refunds_select_own_or_staff ON public.refunds
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.orders o
      WHERE o.id = order_id AND (o.user_id = auth.uid() OR public.has_any_permission(ARRAY['orders.view', 'tax.view']))
    )
  );

-- 17.8 Delivery, Settings, Tax, Invoices & Banners
DROP POLICY IF EXISTS delivery_zones_read ON public.delivery_zones;
CREATE POLICY delivery_zones_read ON public.delivery_zones
  FOR SELECT TO authenticated
  USING (public.has_any_permission(ARRAY['delivery.manage', 'orders.view', 'settings.view']));

DROP POLICY IF EXISTS delivery_zones_write ON public.delivery_zones;
CREATE POLICY delivery_zones_write ON public.delivery_zones
  FOR ALL TO authenticated
  USING (public.has_permission('delivery.manage'))
  WITH CHECK (public.has_permission('delivery.manage'));

DROP POLICY IF EXISTS delivery_slots_read ON public.delivery_slots;
CREATE POLICY delivery_slots_read ON public.delivery_slots
  FOR SELECT TO authenticated
  USING (public.has_any_permission(ARRAY['delivery.manage', 'orders.view', 'settings.view']));

DROP POLICY IF EXISTS delivery_slots_write ON public.delivery_slots;
CREATE POLICY delivery_slots_write ON public.delivery_slots
  FOR ALL TO authenticated
  USING (public.has_permission('delivery.manage'))
  WITH CHECK (public.has_permission('delivery.manage'));

DROP POLICY IF EXISTS business_settings_read ON public.business_settings;
CREATE POLICY business_settings_read ON public.business_settings
  FOR SELECT TO authenticated
  USING (public.has_any_permission(ARRAY['settings.view', 'settings.manage', 'delivery.manage', 'delivery.pause']));

DROP POLICY IF EXISTS business_settings_write ON public.business_settings;
CREATE POLICY business_settings_write ON public.business_settings
  FOR ALL TO authenticated
  USING (
    public.has_permission('settings.manage')
    OR (key = 'order_pause' AND public.has_permission('delivery.pause'))
  )
  WITH CHECK (
    public.has_permission('settings.manage')
    OR (key = 'order_pause' AND public.has_permission('delivery.pause'))
  );

DROP POLICY IF EXISTS tax_settings_read ON public.tax_settings;
CREATE POLICY tax_settings_read ON public.tax_settings
  FOR SELECT TO authenticated
  USING (public.has_any_permission(ARRAY['tax.view', 'tax.manage']));

DROP POLICY IF EXISTS tax_settings_write ON public.tax_settings;
CREATE POLICY tax_settings_write ON public.tax_settings
  FOR ALL TO authenticated
  USING (public.has_permission('tax.manage'))
  WITH CHECK (public.has_permission('tax.manage'));

DROP POLICY IF EXISTS tax_components_read ON public.tax_components;
CREATE POLICY tax_components_read ON public.tax_components
  FOR SELECT TO authenticated
  USING (public.has_any_permission(ARRAY['tax.view', 'tax.manage']));

DROP POLICY IF EXISTS tax_components_write ON public.tax_components;
CREATE POLICY tax_components_write ON public.tax_components
  FOR ALL TO authenticated
  USING (public.has_permission('tax.manage'))
  WITH CHECK (public.has_permission('tax.manage'));

DROP POLICY IF EXISTS invoice_settings_read ON public.invoice_settings;
CREATE POLICY invoice_settings_read ON public.invoice_settings
  FOR SELECT TO authenticated
  USING (public.has_any_permission(ARRAY['tax.view', 'tax.manage']));

DROP POLICY IF EXISTS invoice_settings_write ON public.invoice_settings;
CREATE POLICY invoice_settings_write ON public.invoice_settings
  FOR ALL TO authenticated
  USING (public.has_permission('tax.manage'))
  WITH CHECK (public.has_permission('tax.manage'));

DROP POLICY IF EXISTS invoices_read ON public.invoices;
CREATE POLICY invoices_read ON public.invoices
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.orders o
      WHERE o.id = order_id AND (o.user_id = auth.uid() OR public.has_any_permission(ARRAY['tax.view', 'orders.view']))
    )
  );

DROP POLICY IF EXISTS banners_public_read ON public.banners;
CREATE POLICY banners_public_read ON public.banners
  FOR SELECT TO anon, authenticated
  USING (is_active = TRUE OR public.has_permission('banners.manage'));

DROP POLICY IF EXISTS banners_admin_write ON public.banners;
CREATE POLICY banners_admin_write ON public.banners
  FOR ALL TO authenticated
  USING (public.has_permission('banners.manage'))
  WITH CHECK (public.has_permission('banners.manage'));

-- 17.9 Notifications & Append-Only Activity Logs
DROP POLICY IF EXISTS notifications_read ON public.notifications;
CREATE POLICY notifications_read ON public.notifications
  FOR SELECT TO authenticated
  USING (
    recipient_user_id = auth.uid()
    OR (
      recipient_user_id IS NULL
      AND (permission_scope IS NULL OR public.has_permission(permission_scope))
      AND public.has_permission('notifications.view')
    )
  );

DROP POLICY IF EXISTS notifications_update_read ON public.notifications;
CREATE POLICY notifications_update_read ON public.notifications
  FOR UPDATE TO authenticated
  USING (
    recipient_user_id = auth.uid()
    OR (recipient_user_id IS NULL AND public.has_permission('notifications.view'))
  )
  WITH CHECK (
    recipient_user_id = auth.uid()
    OR (recipient_user_id IS NULL AND public.has_permission('notifications.view'))
  );

DROP POLICY IF EXISTS activity_logs_read ON public.activity_logs;
CREATE POLICY activity_logs_read ON public.activity_logs
  FOR SELECT TO authenticated
  USING (public.has_permission('logs.view'));

DROP POLICY IF EXISTS activity_logs_insert_staff ON public.activity_logs;
CREATE POLICY activity_logs_insert_staff ON public.activity_logs
  FOR INSERT TO authenticated
  WITH CHECK (public.is_active_staff() AND actor_id = auth.uid());

-- ============================================================================
-- Section 18: Supabase Storage Bucket (`product-media`) & Object Policies
-- ============================================================================
-- Decision DEC-013: Bucket is configured public-read for catalog/banner images
-- with strict admin-only write/update/delete, 5 MB file limit, and image MIME
-- restrictions. If your SQL role lacks storage.buckets ownership, create
-- `product-media` in Dashboard -> Storage (see docs/SUPABASE_MANUAL_SETUP.md).

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'product-media',
  'product-media',
  TRUE,
  5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/avif']
)
ON CONFLICT (id) DO UPDATE
  SET public = EXCLUDED.public,
      file_size_limit = EXCLUDED.file_size_limit,
      allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS product_media_public_read ON storage.objects;
CREATE POLICY product_media_public_read ON storage.objects
  FOR SELECT TO anon, authenticated
  USING (bucket_id = 'product-media');

DROP POLICY IF EXISTS product_media_admin_insert ON storage.objects;
CREATE POLICY product_media_admin_insert ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'product-media'
    AND public.has_any_permission(ARRAY['products.manage', 'categories.manage', 'banners.manage'])
  );

DROP POLICY IF EXISTS product_media_admin_update ON storage.objects;
CREATE POLICY product_media_admin_update ON storage.objects
  FOR UPDATE TO authenticated
  USING (
    bucket_id = 'product-media'
    AND public.has_any_permission(ARRAY['products.manage', 'categories.manage', 'banners.manage'])
  )
  WITH CHECK (
    bucket_id = 'product-media'
    AND public.has_any_permission(ARRAY['products.manage', 'categories.manage', 'banners.manage'])
  );

DROP POLICY IF EXISTS product_media_admin_delete ON storage.objects;
CREATE POLICY product_media_admin_delete ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'product-media'
    AND public.has_any_permission(ARRAY['products.manage', 'categories.manage', 'banners.manage'])
  );

-- ============================================================================
-- Section 19: Safe Idempotent Seed Records Only
-- ============================================================================
-- Seeds ONLY:
--   1. RBAC roles & permissions
--   2. Essential units of measure
--   3. The 6 supplied categories and 17 supplied subcategories
--   4. Default unconfigured business, tax (disabled) & invoice (disabled) rows
-- Does NOT seed fake products, prices, suppliers, customers, orders, GSTIN,
-- FSSAI licence numbers, or admin credentials.

-- 19.1 Roles
INSERT INTO public.roles (code, name, description, is_system) VALUES
  ('owner', 'Owner / Super Admin', 'Full business, security, role, and system administration.', TRUE),
  ('store_manager', 'Store Manager', 'Daily operations across catalog, inventory, orders, and delivery.', TRUE),
  ('catalog_manager', 'Catalog Manager', 'Manages categories, products, images, and food customization options.', TRUE),
  ('inventory_manager', 'Inventory Manager', 'Manages suppliers, stock balances, movements, and sold-out status.', TRUE),
  ('order_manager', 'Order Manager', 'Manages order processing, status transitions, and order pausing.', TRUE),
  ('finance_manager', 'Finance Viewer / Manager', 'Views sales/payments/coupons and configures tax/invoice groundwork once approved.', TRUE),
  ('content_manager', 'Content Manager', 'Manages homepage banners and promotional content.', TRUE)
ON CONFLICT (code) DO NOTHING;

-- 19.2 Permissions
INSERT INTO public.permissions (code, module, description) VALUES
  ('dashboard.view', 'dashboard', 'View admin dashboard statistics'),
  ('categories.manage', 'categories', 'Create, edit, reorder, and archive categories'),
  ('products.view', 'products', 'View products, images, and options'),
  ('products.manage', 'products', 'Create, edit, archive products, images, and options'),
  ('inventory.view', 'inventory', 'View inventory items and stock movement history'),
  ('inventory.adjust', 'inventory', 'Record stock movements and toggle sold-out state'),
  ('suppliers.manage', 'suppliers', 'Manage ingredient and packaging suppliers'),
  ('coupons.manage', 'coupons', 'Create, edit, and deactivate coupons'),
  ('orders.view', 'orders', 'View orders and status history'),
  ('orders.manage', 'orders', 'Transition order statuses and add admin notes'),
  ('customers.view', 'customers', 'View customer summaries and order history'),
  ('customers.view_pii', 'customers', 'View restricted customer contact and address details'),
  ('banners.manage', 'banners', 'Manage homepage banners and promotional blocks'),
  ('delivery.manage', 'delivery', 'Manage delivery zones, fees, and pre-order slots'),
  ('delivery.pause', 'delivery', 'Pause or resume accepting new orders'),
  ('tax.view', 'tax', 'View tax/invoice configuration and summary reports'),
  ('tax.manage', 'tax', 'Configure tax settings, components, and invoice groundwork'),
  ('settings.view', 'settings', 'View business settings'),
  ('settings.manage', 'settings', 'Update business settings'),
  ('roles.manage', 'staff', 'Manage admin/staff accounts and role assignments'),
  ('notifications.view', 'notifications', 'View and acknowledge in-app admin notifications'),
  ('logs.view', 'logs', 'View read-only activity logs')
ON CONFLICT (code) DO NOTHING;

-- 19.3 Role-Permission Mappings (Owner has implicit full access + explicit mapping)
INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM public.roles r
CROSS JOIN public.permissions p
WHERE r.code = 'owner'
ON CONFLICT DO NOTHING;

INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM public.roles r
JOIN public.permissions p ON p.code IN (
  'dashboard.view', 'categories.manage', 'products.view', 'products.manage',
  'inventory.view', 'inventory.adjust', 'suppliers.manage', 'coupons.manage',
  'orders.view', 'orders.manage', 'customers.view', 'customers.view_pii',
  'banners.manage', 'delivery.manage', 'delivery.pause', 'tax.view',
  'settings.view', 'settings.manage', 'notifications.view', 'logs.view'
)
WHERE r.code = 'store_manager'
ON CONFLICT DO NOTHING;

INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM public.roles r
JOIN public.permissions p ON p.code IN (
  'dashboard.view', 'categories.manage', 'products.view', 'products.manage',
  'inventory.view', 'notifications.view'
)
WHERE r.code = 'catalog_manager'
ON CONFLICT DO NOTHING;

INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM public.roles r
JOIN public.permissions p ON p.code IN (
  'dashboard.view', 'products.view', 'inventory.view', 'inventory.adjust',
  'suppliers.manage', 'notifications.view'
)
WHERE r.code = 'inventory_manager'
ON CONFLICT DO NOTHING;

INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM public.roles r
JOIN public.permissions p ON p.code IN (
  'dashboard.view', 'orders.view', 'orders.manage', 'customers.view',
  'customers.view_pii', 'delivery.pause', 'notifications.view'
)
WHERE r.code = 'order_manager'
ON CONFLICT DO NOTHING;

INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM public.roles r
JOIN public.permissions p ON p.code IN (
  'dashboard.view', 'products.view', 'coupons.manage', 'orders.view',
  'customers.view', 'tax.view', 'tax.manage', 'notifications.view', 'logs.view'
)
WHERE r.code = 'finance_manager'
ON CONFLICT DO NOTHING;

INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM public.roles r
JOIN public.permissions p ON p.code IN (
  'banners.manage', 'notifications.view'
)
WHERE r.code = 'content_manager'
ON CONFLICT DO NOTHING;

-- 19.4 Essential Units of Measure
INSERT INTO public.units_of_measure (code, name) VALUES
  ('pcs', 'Pieces'),
  ('g', 'Grams'),
  ('kg', 'Kilograms'),
  ('ml', 'Milliliters'),
  ('l', 'Liters'),
  ('pack', 'Pack'),
  ('serving', 'Serving')
ON CONFLICT (code) DO NOTHING;

-- 19.5 Six Approved Categories & Seventeen Subcategories
INSERT INTO public.categories (name, slug, description, display_order, is_active, show_on_home) VALUES
  ('Salads', 'salads', 'Freshly prepared salads.', 1, TRUE, TRUE),
  ('Bowls', 'bowls', 'Wholesome grain and customizable meal bowls.', 2, TRUE, TRUE),
  ('Wraps', 'wraps', 'Freshly prepared wraps.', 3, TRUE, TRUE),
  ('Soups', 'soups', 'Freshly prepared soups.', 4, TRUE, TRUE),
  ('Smoothies', 'smoothies', 'Freshly blended smoothies.', 5, TRUE, TRUE),
  ('Fresh Juices', 'fresh-juices', 'Freshly pressed fruit, vegetable, and mixed juices.', 6, TRUE, TRUE)
ON CONFLICT (slug) DO NOTHING;

WITH sub_seed(parent_slug, name, slug, display_order) AS (
  VALUES
    ('salads', 'Veg', 'salads-veg', 1),
    ('salads', 'Chicken', 'salads-chicken', 2),
    ('salads', 'Protein', 'salads-protein', 3),
    ('bowls', 'Rice', 'bowls-rice', 1),
    ('bowls', 'Millet', 'bowls-millet', 2),
    ('bowls', 'Build Your Own', 'bowls-build-your-own', 3),
    ('wraps', 'Falafel', 'wraps-falafel', 1),
    ('wraps', 'Paneer', 'wraps-paneer', 2),
    ('wraps', 'Chicken', 'wraps-chicken', 3),
    ('soups', 'Veg', 'soups-veg', 1),
    ('soups', 'Chicken', 'soups-chicken', 2),
    ('smoothies', 'Fruit', 'smoothies-fruit', 1),
    ('smoothies', 'Yogurt', 'smoothies-yogurt', 2),
    ('smoothies', 'Protein', 'smoothies-protein', 3),
    ('fresh-juices', 'Fruit', 'fresh-juices-fruit', 1),
    ('fresh-juices', 'Vegetable', 'fresh-juices-vegetable', 2),
    ('fresh-juices', 'Mixed', 'fresh-juices-mixed', 3)
)
INSERT INTO public.categories (parent_id, name, slug, display_order, is_active, show_on_home)
SELECT c.id, s.name, s.slug, s.display_order, TRUE, FALSE
FROM sub_seed s
JOIN public.categories c ON c.slug = s.parent_slug
ON CONFLICT (slug) DO NOTHING;

-- 19.6 Default Unconfigured Business, Tax & Invoice Settings
INSERT INTO public.business_settings (key, value, description) VALUES
  (
    'brand_profile',
    jsonb_build_object(
      'brand_name', 'Freshora',
      'tagline', 'Eat Fresh. Live Healthy.',
      'currency', 'INR',
      'currency_symbol', '₹',
      'timezone', 'Asia/Kolkata',
      'city', 'Mangaluru',
      'state', 'Karnataka',
      'country', 'India',
      'contact_email', NULL,
      'contact_phone', NULL,
      'fssai_number', NULL,
      'fssai_category', NULL,
      'configured', FALSE
    ),
    'Single-brand identity, locale defaults, and unconfigured compliance placeholders.'
  ),
  (
    'order_pause',
    jsonb_build_object(
      'is_paused', FALSE,
      'pause_message', NULL,
      'paused_at', NULL
    ),
    'Emergency/operational order intake pause switch.'
  ),
  (
    'delivery_config',
    jsonb_build_object(
      'is_enabled', FALSE,
      'kitchen_address', NULL,
      'kitchen_lat', NULL,
      'kitchen_lng', NULL,
      'intended_radius_km', 5,
      'serviceability_mode', 'unconfigured',
      'notes', 'Delivery disabled until final kitchen address and serviceability rules are approved.'
    ),
    'Delivery serviceability configuration (disabled until kitchen address is confirmed).'
  ),
  (
    'operating_hours',
    jsonb_build_object(
      'configured', FALSE,
      'timezone', 'Asia/Kolkata',
      'schedule', jsonb_build_object()
    ),
    'Kitchen operating hours (unconfigured).'
  )
ON CONFLICT (key) DO NOTHING;

INSERT INTO public.tax_settings (is_tax_enabled, gst_registered, gstin, legal_name, pricing_mode, notes)
SELECT FALSE, NULL, NULL, NULL, 'exclusive',
       'GST unconfigured and disabled until verified with a qualified Indian tax professional.'
WHERE NOT EXISTS (SELECT 1 FROM public.tax_settings);

INSERT INTO public.invoice_settings (is_invoicing_enabled, prefix, next_sequence, legal_entity_name, registered_address, footer_note)
SELECT FALSE, 'FRS', 1, NULL, NULL, 'Invoice generation disabled pending tax & compliance approval.'
WHERE NOT EXISTS (SELECT 1 FROM public.invoice_settings);

COMMIT;

-- ============================================================================
-- Section 20: Verification Queries & Manual Setup Notes
-- ============================================================================
-- Run the commented queries below separately after executing this script in
-- Supabase SQL Editor to verify schema integrity.
--
-- 1. First-Owner Bootstrap (AFTER creating your Auth user in Dashboard):
--    SELECT public.bootstrap_first_owner('owner@yourdomain.com');
--    -- Expected: "Owner role granted to owner@yourdomain.com (<uuid>)."
--    -- Note: Subsequent calls fail automatically once an active owner exists.
--
-- 2. Verify all public tables & RLS enabled (Expected: 36 tables, all rowsecurity = true):
--    SELECT tablename, rowsecurity
--    FROM pg_tables
--    WHERE schemaname = 'public'
--    ORDER BY tablename;
--
-- 3. Verify foreign keys exist:
--    SELECT conname, conrelid::regclass AS table_name, confrelid::regclass AS referenced_table
--    FROM pg_constraint
--    WHERE contype = 'f' AND connamespace = 'public'::regnamespace
--    ORDER BY table_name, conname;
--
-- 4. Verify RLS policies across public & storage schemas:
--    SELECT schemaname, tablename, policyname, cmd, roles
--    FROM pg_policies
--    WHERE schemaname IN ('public', 'storage')
--    ORDER BY schemaname, tablename, policyname;
--
-- 5. Verify indexes, triggers & security functions:
--    SELECT indexname, tablename FROM pg_indexes WHERE schemaname = 'public' ORDER BY tablename, indexname;
--    SELECT trigger_name, event_object_table FROM information_schema.triggers WHERE trigger_schema = 'public' ORDER BY event_object_table;
--    SELECT proname, prosecdef FROM pg_proc WHERE pronamespace = 'public'::regnamespace ORDER BY proname;
--
-- 6. Verify Storage bucket `product-media`:
--    SELECT id, name, public, file_size_limit, allowed_mime_types
--    FROM storage.buckets
--    WHERE id = 'product-media';
--
-- 7. Verify safe seed counts:
--    SELECT COUNT(*) AS parent_categories FROM public.categories WHERE parent_id IS NULL;  -- Expected: 6
--    SELECT COUNT(*) AS subcategories FROM public.categories WHERE parent_id IS NOT NULL;   -- Expected: 17
--    SELECT COUNT(*) AS roles_count FROM public.roles;                                      -- Expected: 7
--    SELECT COUNT(*) AS permissions_count FROM public.permissions;                          -- Expected: 22
--    SELECT COUNT(*) AS units_count FROM public.units_of_measure;                           -- Expected: 7
--    SELECT is_tax_enabled FROM public.tax_settings;                                        -- Expected: false
--    SELECT COUNT(*) AS products_count FROM public.products;                                -- Expected: 0
--    SELECT COUNT(*) AS orders_count FROM public.orders;                                    -- Expected: 0
