-- ============================================================================
-- FRESHORA — PHASE 2 ADDITIVE CUSTOMER MIGRATION SCRIPT
-- ============================================================================
-- Purpose:
--   Extends the Phase 1 database (`database_setup.sql`) with customer-facing
--   tables (`cart_items`, `wishlist_items`, `product_reviews`), guest/idempotency
--   order columns, privacy-safe RLS policies, and trusted server-side RPCs for
--   cart revalidation, coupon checking, transactional order placement, customer
--   order history, and opaque-token guest tracking.
--
-- Safety & Execution Rules:
--   1. Additive and idempotent ONLY — does NOT drop or truncate Phase 1 tables.
--   2. Execute manually in Supabase SQL Editor AFTER `database_setup.sql`.
--   3. Does NOT integrate any payment gateway or mark orders as paid.
--   4. Respects `delivery_config.is_enabled` and `tax_settings.is_tax_enabled`
--      (neither delivery nor GST is assumed enabled).
-- ============================================================================

BEGIN;

-- ============================================================================
-- 1. New Customer Tables (`cart_items`, `wishlist_items`, `product_reviews`)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.cart_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  selected_option_ids UUID[] NOT NULL DEFAULT '{}',
  customization_key TEXT NOT NULL DEFAULT '',
  quantity INTEGER NOT NULL CHECK (quantity > 0 AND quantity <= 50),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, product_id, customization_key)
);

CREATE TABLE IF NOT EXISTS public.wishlist_items (
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, product_id)
);

CREATE TABLE IF NOT EXISTS public.product_reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE RESTRICT,
  rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  title TEXT NOT NULL DEFAULT '',
  comment TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  is_verified_purchase BOOLEAN NOT NULL DEFAULT TRUE,
  admin_reply TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, product_id, order_id)
);

-- ============================================================================
-- 2. Additive Columns & Indexes on `orders`
-- ============================================================================
ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS idempotency_key TEXT,
  ADD COLUMN IF NOT EXISTS guest_token_hash TEXT,
  ADD COLUMN IF NOT EXISTS guest_token_expires_at TIMESTAMPTZ;

ALTER TABLE public.order_items
  ADD COLUMN IF NOT EXISTS selected_option_ids UUID[] NOT NULL DEFAULT '{}';

CREATE UNIQUE INDEX IF NOT EXISTS idx_orders_idempotency_key
  ON public.orders (idempotency_key) WHERE idempotency_key IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_orders_guest_lookup
  ON public.orders (order_number, guest_token_hash) WHERE guest_token_hash IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_cart_items_user ON public.cart_items (user_id);
CREATE INDEX IF NOT EXISTS idx_wishlist_items_user ON public.wishlist_items (user_id);
CREATE INDEX IF NOT EXISTS idx_product_reviews_product_status ON public.product_reviews (product_id, status, created_at DESC);

-- ============================================================================
-- 3. Triggers (Updated Timestamps & Atomic Default Address Switching)
-- ============================================================================
DROP TRIGGER IF EXISTS trg_cart_items_updated_at ON public.cart_items;
CREATE TRIGGER trg_cart_items_updated_at
  BEFORE UPDATE ON public.cart_items
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_product_reviews_updated_at ON public.product_reviews;
CREATE TRIGGER trg_product_reviews_updated_at
  BEFORE UPDATE ON public.product_reviews
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE OR REPLACE FUNCTION public.sync_default_address()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NEW.is_default = TRUE THEN
    UPDATE public.addresses
    SET is_default = FALSE
    WHERE user_id = NEW.user_id
      AND is_default = TRUE
      AND id IS DISTINCT FROM NEW.id;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_sync_default_address ON public.addresses;
CREATE TRIGGER trg_sync_default_address
  BEFORE INSERT OR UPDATE OF is_default ON public.addresses
  FOR EACH ROW EXECUTE FUNCTION public.sync_default_address();

-- ============================================================================
-- 4. RLS Enablement & Customer Privacy Policies
-- ============================================================================
ALTER TABLE public.cart_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wishlist_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_reviews ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS cart_items_own_all ON public.cart_items;
CREATE POLICY cart_items_own_all ON public.cart_items
  FOR ALL TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS wishlist_items_own_all ON public.wishlist_items;
CREATE POLICY wishlist_items_own_all ON public.wishlist_items
  FOR ALL TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- Verified buyer helper so reviews RLS does not require direct customer SELECT on orders
CREATE OR REPLACE FUNCTION public.is_verified_delivered_buyer(
  p_user_id UUID,
  p_order_id UUID,
  p_product_id UUID
)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.orders o
    JOIN public.order_items oi ON oi.order_id = o.id
    WHERE o.id = p_order_id
      AND o.user_id = p_user_id
      AND o.status = 'delivered'
      AND oi.product_id = p_product_id
  );
$$;

DROP POLICY IF EXISTS reviews_public_or_own_read ON public.product_reviews;
CREATE POLICY reviews_public_or_own_read ON public.product_reviews
  FOR SELECT TO anon, authenticated
  USING (
    status = 'approved'
    OR user_id = auth.uid()
    OR public.has_any_permission(ARRAY['products.manage', 'orders.manage'])
  );

DROP POLICY IF EXISTS reviews_customer_insert ON public.product_reviews;
CREATE POLICY reviews_customer_insert ON public.product_reviews
  FOR INSERT TO authenticated
  WITH CHECK (
    user_id = auth.uid()
    AND status = 'pending'
    AND admin_reply IS NULL
    AND public.is_verified_delivered_buyer(auth.uid(), order_id, product_id)
  );

DROP POLICY IF EXISTS reviews_admin_moderate ON public.product_reviews;
CREATE POLICY reviews_admin_moderate ON public.product_reviews
  FOR UPDATE TO authenticated
  USING (public.has_any_permission(ARRAY['products.manage', 'orders.manage']))
  WITH CHECK (public.has_any_permission(ARRAY['products.manage', 'orders.manage']));

-- Safe public read on active delivery zones & slots (still hidden when inactive)
DROP POLICY IF EXISTS delivery_zones_public_read ON public.delivery_zones;
CREATE POLICY delivery_zones_public_read ON public.delivery_zones
  FOR SELECT TO anon, authenticated
  USING (is_active = TRUE);

DROP POLICY IF EXISTS delivery_slots_public_read ON public.delivery_slots;
CREATE POLICY delivery_slots_public_read ON public.delivery_slots
  FOR SELECT TO anon, authenticated
  USING (is_active = TRUE);

-- Lock down direct `orders` SELECT to staff so `admin_notes` is never exposed to customers;
-- customers read their orders strictly through `get_my_orders()` / `get_my_order_detail()`.
DROP POLICY IF EXISTS orders_select_own_or_staff ON public.orders;
DROP POLICY IF EXISTS orders_select_staff_only ON public.orders;
CREATE POLICY orders_select_staff_only ON public.orders
  FOR SELECT TO authenticated
  USING (public.has_any_permission(ARRAY['orders.view', 'orders.manage']));

-- ============================================================================
-- 5. Trusted Storefront & Customer RPC Functions
-- ============================================================================

-- 5.1 Deterministic active product unit price helper (checks promo dates)
CREATE OR REPLACE FUNCTION public.effective_product_price_paise(
  p_price_paise BIGINT,
  p_promo_price_paise BIGINT,
  p_promo_starts_at TIMESTAMPTZ,
  p_promo_ends_at TIMESTAMPTZ
)
RETURNS BIGINT
LANGUAGE sql
STABLE
SET search_path = public, pg_temp
AS $$
  SELECT CASE
    WHEN p_promo_price_paise IS NOT NULL
      AND (p_promo_starts_at IS NULL OR NOW() >= p_promo_starts_at)
      AND (p_promo_ends_at IS NULL OR NOW() <= p_promo_ends_at)
    THEN p_promo_price_paise
    ELSE p_price_paise
  END;
$$;

-- 5.2 Public storefront configuration (never exposes private settings or GSTIN if disabled)
CREATE OR REPLACE FUNCTION public.get_storefront_config()
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_brand JSONB;
  v_pause JSONB;
  v_delivery JSONB;
  v_hours JSONB;
  v_tax_enabled BOOLEAN := FALSE;
  v_zones JSONB;
  v_slots JSONB;
BEGIN
  SELECT value INTO v_brand FROM public.business_settings WHERE key = 'brand_profile';
  SELECT value INTO v_pause FROM public.business_settings WHERE key = 'order_pause';
  SELECT value INTO v_delivery FROM public.business_settings WHERE key = 'delivery_config';
  SELECT value INTO v_hours FROM public.business_settings WHERE key = 'operating_hours';
  SELECT COALESCE(is_tax_enabled, FALSE) INTO v_tax_enabled FROM public.tax_settings LIMIT 1;

  SELECT COALESCE(jsonb_agg(
    jsonb_build_object(
      'id', z.id,
      'name', z.name,
      'zone_type', z.zone_type,
      'delivery_fee_paise', z.delivery_fee_paise,
      'min_order_paise', z.min_order_paise,
      'free_delivery_above_paise', z.free_delivery_above_paise,
      'estimated_minutes_text', z.estimated_minutes_text
    ) ORDER BY z.name
  ), '[]'::jsonb)
  INTO v_zones
  FROM public.delivery_zones z
  WHERE z.is_active = TRUE;

  SELECT COALESCE(jsonb_agg(
    jsonb_build_object(
      'id', s.id,
      'label', s.label,
      'start_time', s.start_time,
      'end_time', s.end_time,
      'cutoff_minutes_before', s.cutoff_minutes_before,
      'max_capacity', s.max_capacity
    ) ORDER BY s.start_time
  ), '[]'::jsonb)
  INTO v_slots
  FROM public.delivery_slots s
  WHERE s.is_active = TRUE;

  RETURN jsonb_build_object(
    'brand_profile', COALESCE(v_brand, '{}'::jsonb),
    'order_pause', COALESCE(v_pause, '{"is_paused":false}'::jsonb),
    'delivery_config', COALESCE(v_delivery, '{"is_enabled":false}'::jsonb),
    'operating_hours', COALESCE(v_hours, '{"configured":false}'::jsonb),
    'tax_enabled', v_tax_enabled,
    'delivery_zones', v_zones,
    'delivery_slots', v_slots
  );
END;
$$;

-- 5.3 Public active offers (hides internal usage counts)
CREATE OR REPLACE FUNCTION public.get_public_offers()
RETURNS JSONB
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT COALESCE(jsonb_agg(
    jsonb_build_object(
      'id', c.id,
      'code', c.code,
      'description', c.description,
      'discount_type', c.discount_type,
      'discount_value', c.discount_value,
      'max_discount_paise', c.max_discount_paise,
      'min_order_paise', c.min_order_paise,
      'starts_at', c.starts_at,
      'ends_at', c.ends_at,
      'applies_to_all', c.applies_to_all
    ) ORDER BY c.created_at DESC
  ), '[]'::jsonb)
  FROM public.coupons c
  WHERE c.is_active = TRUE
    AND (c.starts_at IS NULL OR NOW() >= c.starts_at)
    AND (c.ends_at IS NULL OR NOW() <= c.ends_at);
$$;

-- 5.4 Server-side cart & reorder line revalidation
CREATE OR REPLACE FUNCTION public.revalidate_cart_items(p_items JSONB)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_item JSONB;
  v_prod RECORD;
  v_cat_active BOOLEAN;
  v_cat_paused BOOLEAN;
  v_qty INTEGER;
  v_opt_ids UUID[];
  v_opt RECORD;
  v_grp RECORD;
  v_sel_count INTEGER;
  v_options_price BIGINT;
  v_unit_price BIGINT;
  v_options_snapshot JSONB;
  v_is_available BOOLEAN;
  v_reason TEXT;
  v_result JSONB := '[]'::jsonb;
  v_primary_img TEXT;
BEGIN
  IF p_items IS NULL OR jsonb_typeof(p_items) <> 'array' THEN
    RETURN '[]'::jsonb;
  END IF;

  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items)
  LOOP
    v_is_available := TRUE;
    v_reason := NULL;
    v_options_price := 0;
    v_options_snapshot := '[]'::jsonb;
    v_qty := GREATEST(1, LEAST(50, COALESCE((v_item ->> 'quantity')::INTEGER, 1)));

    SELECT COALESCE(array_agg(x::UUID), '{}')
    INTO v_opt_ids
    FROM jsonb_array_elements_text(COALESCE(v_item -> 'option_ids', '[]'::jsonb)) AS x;

    SELECT p.*, c.is_active AS cat_active, c.is_paused AS cat_paused
    INTO v_prod
    FROM public.products p
    JOIN public.categories c ON c.id = p.category_id
    WHERE p.id = (v_item ->> 'product_id')::UUID;

    IF NOT FOUND THEN
      v_result := v_result || jsonb_build_object(
        'product_id', v_item ->> 'product_id',
        'quantity', v_qty,
        'is_available', FALSE,
        'unavailable_reason', 'Product no longer exists.'
      );
      CONTINUE;
    END IF;

    v_cat_active := v_prod.cat_active;
    v_cat_paused := v_prod.cat_paused;

    IF v_prod.status <> 'active' OR NOT v_cat_active THEN
      v_is_available := FALSE;
      v_reason := 'This item is no longer on the menu.';
    ELSIF v_cat_paused THEN
      v_is_available := FALSE;
      v_reason := 'This category is temporarily paused.';
    ELSIF v_prod.is_sold_out THEN
      v_is_available := FALSE;
      v_reason := 'Currently sold out.';
    END IF;

    v_unit_price := public.effective_product_price_paise(
      v_prod.price_paise, v_prod.promo_price_paise, v_prod.promo_starts_at, v_prod.promo_ends_at
    );

    -- Validate linked option groups if product has any
    FOR v_grp IN
      SELECT g.*
      FROM public.product_option_group_links l
      JOIN public.product_option_groups g ON g.id = l.group_id
      WHERE l.product_id = v_prod.id AND g.is_active = TRUE
    LOOP
      SELECT COUNT(*) INTO v_sel_count
      FROM public.product_options o
      WHERE o.group_id = v_grp.id AND o.id = ANY(v_opt_ids);

      IF v_grp.is_required AND v_sel_count < GREATEST(1, v_grp.min_selections) THEN
        v_is_available := FALSE;
        v_reason := COALESCE(v_reason, format('Please select required option for %s.', v_grp.name));
      ELSIF v_sel_count < v_grp.min_selections OR v_sel_count > v_grp.max_selections THEN
        v_is_available := FALSE;
        v_reason := COALESCE(v_reason, format('Invalid selection count for %s.', v_grp.name));
      END IF;
    END LOOP;

    -- Resolve selected options (must belong to linked groups)
    IF COALESCE(array_length(v_opt_ids, 1), 0) > 0 THEN
      FOR v_opt IN
        SELECT o.id, o.name, o.price_delta_paise, o.is_active, o.is_sold_out, g.name AS group_name
        FROM public.product_options o
        JOIN public.product_option_groups g ON g.id = o.group_id
        JOIN public.product_option_group_links l ON l.group_id = g.id AND l.product_id = v_prod.id
        WHERE o.id = ANY(v_opt_ids)
        ORDER BY g.display_order, o.display_order
      LOOP
        IF NOT v_opt.is_active OR v_opt.is_sold_out THEN
          v_is_available := FALSE;
          v_reason := COALESCE(v_reason, format('Option "%s" is currently unavailable.', v_opt.name));
        END IF;
        v_options_price := v_options_price + v_opt.price_delta_paise;
        v_options_snapshot := v_options_snapshot || jsonb_build_object(
          'option_id', v_opt.id,
          'group_name', v_opt.group_name,
          'option_name', v_opt.name,
          'price_delta_paise', v_opt.price_delta_paise
        );
      END LOOP;

      IF jsonb_array_length(v_options_snapshot) <> array_length(v_opt_ids, 1) THEN
        v_is_available := FALSE;
        v_reason := COALESCE(v_reason, 'One or more selected options are no longer valid.');
      END IF;
    END IF;

    SELECT public_url INTO v_primary_img
    FROM public.product_images
    WHERE product_id = v_prod.id
    ORDER BY is_primary DESC, display_order ASC
    LIMIT 1;

    v_result := v_result || jsonb_build_object(
      'product_id', v_prod.id,
      'slug', v_prod.slug,
      'name', v_prod.name,
      'dietary_type', v_prod.dietary_type,
      'image_url', v_primary_img,
      'quantity', v_qty,
      'base_price_paise', v_prod.price_paise,
      'unit_price_paise', v_unit_price,
      'options_price_paise', v_options_price,
      'line_total_paise', (v_unit_price + v_options_price) * v_qty,
      'options_snapshot', v_options_snapshot,
      'is_available', v_is_available,
      'unavailable_reason', v_reason
    );
  END LOOP;

  RETURN v_result;
END;
$$;

-- 5.5 Server-side coupon validation & discount calculation
CREATE OR REPLACE FUNCTION public.validate_coupon_for_cart(
  p_code TEXT,
  p_items JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_coupon RECORD;
  v_validated JSONB;
  v_line JSONB;
  v_eligible_subtotal BIGINT := 0;
  v_total_subtotal BIGINT := 0;
  v_prod_cat UUID;
  v_eligible BOOLEAN;
  v_total_uses INTEGER;
  v_user_uses INTEGER;
  v_discount BIGINT := 0;
BEGIN
  IF trim(COALESCE(p_code, '')) = '' THEN
    RETURN jsonb_build_object('valid', FALSE, 'message', 'Enter a coupon code.');
  END IF;

  SELECT * INTO v_coupon
  FROM public.coupons
  WHERE code = upper(trim(p_code)) AND is_active = TRUE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('valid', FALSE, 'message', 'Coupon code is invalid or inactive.');
  END IF;

  IF v_coupon.starts_at IS NOT NULL AND NOW() < v_coupon.starts_at THEN
    RETURN jsonb_build_object('valid', FALSE, 'message', 'This offer has not started yet.');
  END IF;

  IF v_coupon.ends_at IS NOT NULL AND NOW() > v_coupon.ends_at THEN
    RETURN jsonb_build_object('valid', FALSE, 'message', 'This coupon has expired.');
  END IF;

  IF v_coupon.usage_limit_total IS NOT NULL THEN
    SELECT COUNT(*) INTO v_total_uses FROM public.coupon_redemptions WHERE coupon_id = v_coupon.id;
    IF v_total_uses >= v_coupon.usage_limit_total THEN
      RETURN jsonb_build_object('valid', FALSE, 'message', 'This coupon has reached its maximum usage limit.');
    END IF;
  END IF;

  IF v_uid IS NOT NULL THEN
    SELECT COUNT(*) INTO v_user_uses
    FROM public.coupon_redemptions
    WHERE coupon_id = v_coupon.id AND user_id = v_uid;
    IF v_user_uses >= v_coupon.usage_limit_per_customer THEN
      RETURN jsonb_build_object('valid', FALSE, 'message', 'You have already used this coupon the maximum number of times.');
    END IF;
  END IF;

  v_validated := public.revalidate_cart_items(p_items);
  FOR v_line IN SELECT * FROM jsonb_array_elements(v_validated)
  LOOP
    IF COALESCE((v_line ->> 'is_available')::BOOLEAN, FALSE) = FALSE THEN
      CONTINUE;
    END IF;
    v_total_subtotal := v_total_subtotal + (v_line ->> 'line_total_paise')::BIGINT;

    IF v_coupon.applies_to_all THEN
      v_eligible := TRUE;
    ELSE
      SELECT category_id INTO v_prod_cat FROM public.products WHERE id = (v_line ->> 'product_id')::UUID;
      v_eligible := EXISTS (
        SELECT 1 FROM public.coupon_product_eligibility
        WHERE coupon_id = v_coupon.id AND product_id = (v_line ->> 'product_id')::UUID
      ) OR EXISTS (
        SELECT 1 FROM public.coupon_category_eligibility
        WHERE coupon_id = v_coupon.id AND category_id = v_prod_cat
      );
    END IF;

    IF v_eligible THEN
      v_eligible_subtotal := v_eligible_subtotal + (v_line ->> 'line_total_paise')::BIGINT;
    END IF;
  END LOOP;

  IF v_eligible_subtotal = 0 THEN
    RETURN jsonb_build_object('valid', FALSE, 'message', 'None of the items in your cart qualify for this coupon.');
  END IF;

  IF v_total_subtotal < v_coupon.min_order_paise THEN
    RETURN jsonb_build_object(
      'valid', FALSE,
      'message', format('Minimum order of ₹%s required.', to_char(v_coupon.min_order_paise / 100.0, 'FM999999990.00'))
    );
  END IF;

  IF v_coupon.discount_type = 'fixed_paise' THEN
    v_discount := LEAST(v_eligible_subtotal, v_coupon.discount_value);
  ELSE
    v_discount := (v_eligible_subtotal * v_coupon.discount_value) / 100;
    IF v_coupon.max_discount_paise IS NOT NULL THEN
      v_discount := LEAST(v_discount, v_coupon.max_discount_paise);
    END IF;
    v_discount := LEAST(v_eligible_subtotal, v_discount);
  END IF;

  RETURN jsonb_build_object(
    'valid', TRUE,
    'coupon_id', v_coupon.id,
    'code', v_coupon.code,
    'description', v_coupon.description,
    'discount_paise', v_discount,
    'message', 'Coupon applied.'
  );
END;
$$;

-- 5.6 Transactional, idempotent customer order placement (NO payment gateway / unpaid only)
CREATE OR REPLACE FUNCTION public.place_customer_order(p_payload JSONB)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions, pg_temp
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_idem_key TEXT := NULLIF(trim(p_payload ->> 'idempotency_key'), '');
  v_existing RECORD;
  v_pause JSONB;
  v_delivery_cfg JSONB;
  v_tax_enabled BOOLEAN := FALSE;
  v_zone RECORD;
  v_slot RECORD;
  v_order_type TEXT := COALESCE(NULLIF(p_payload ->> 'order_type', ''), 'immediate');
  v_scheduled_for TIMESTAMPTZ;
  v_validated_items JSONB;
  v_line JSONB;
  v_opt JSONB;
  v_subtotal BIGINT := 0;
  v_discount BIGINT := 0;
  v_delivery_fee BIGINT := 0;
  v_tax BIGINT := 0;
  v_total BIGINT := 0;
  v_coupon_res JSONB;
  v_coupon_id UUID := NULL;
  v_coupon_code TEXT := NULL;
  v_order_number TEXT;
  v_order_id UUID;
  v_order_item_id UUID;
  v_guest_token TEXT := NULL;
  v_guest_token_hash TEXT := NULL;
  v_customer_snap JSONB;
  v_address_snap JSONB;
  v_slot_snap JSONB := NULL;
  v_prod_sku TEXT;
BEGIN
  IF v_idem_key IS NULL THEN
    RAISE EXCEPTION 'idempotency_key is required.';
  END IF;

  -- Idempotency check
  SELECT id, order_number, status, payment_status, total_paise
  INTO v_existing
  FROM public.orders
  WHERE idempotency_key = v_idem_key;

  IF FOUND THEN
    RETURN jsonb_build_object(
      'already_exists', TRUE,
      'order_id', v_existing.id,
      'order_number', v_existing.order_number,
      'status', v_existing.status,
      'payment_status', v_existing.payment_status,
      'total_paise', v_existing.total_paise
    );
  END IF;

  -- Check global order pause
  SELECT value INTO v_pause FROM public.business_settings WHERE key = 'order_pause';
  IF COALESCE((v_pause ->> 'is_paused')::BOOLEAN, FALSE) THEN
    RAISE EXCEPTION '%', COALESCE(NULLIF(v_pause ->> 'pause_message', ''), 'Orders are currently paused. Please try again later.');
  END IF;

  -- Check delivery configuration (never assume serviceable when disabled)
  SELECT value INTO v_delivery_cfg FROM public.business_settings WHERE key = 'delivery_config';
  IF NOT COALESCE((v_delivery_cfg ->> 'is_enabled')::BOOLEAN, FALSE) THEN
    RAISE EXCEPTION 'Delivery serviceability is not yet configured by the store.';
  END IF;

  -- Validate active delivery zone
  SELECT * INTO v_zone
  FROM public.delivery_zones
  WHERE id = (p_payload ->> 'delivery_zone_id')::UUID AND is_active = TRUE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Selected delivery zone is invalid or currently unserviceable.';
  END IF;

  -- Validate scheduled pre-order slot if scheduled
  IF v_order_type = 'scheduled' THEN
    SELECT * INTO v_slot
    FROM public.delivery_slots
    WHERE id = (p_payload ->> 'delivery_slot_id')::UUID AND is_active = TRUE;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Selected pre-order delivery slot is invalid or inactive.';
    END IF;
    v_scheduled_for := (p_payload ->> 'scheduled_for')::TIMESTAMPTZ;
    IF v_scheduled_for IS NULL OR v_scheduled_for <= NOW() + (v_slot.cutoff_minutes_before || ' minutes')::INTERVAL THEN
      RAISE EXCEPTION 'Selected pre-order slot is past its order cutoff time.';
    END IF;
    IF v_slot.max_capacity IS NOT NULL THEN
      IF (
        SELECT COUNT(*) FROM public.orders
        WHERE delivery_slot_id = v_slot.id
          AND scheduled_for::DATE = v_scheduled_for::DATE
          AND status NOT IN ('cancelled', 'rejected')
      ) >= v_slot.max_capacity THEN
        RAISE EXCEPTION 'Selected delivery slot has reached maximum capacity.';
      END IF;
    END IF;
    v_slot_snap := jsonb_build_object(
      'label', v_slot.label,
      'start_time', v_slot.start_time,
      'end_time', v_slot.end_time,
      'scheduled_for', v_scheduled_for
    );
  END IF;

  -- Validate customer contact & address snapshots
  v_customer_snap := COALESCE(p_payload -> 'customer_snapshot', '{}'::jsonb);
  v_address_snap := COALESCE(p_payload -> 'delivery_address_snapshot', '{}'::jsonb);
  IF trim(COALESCE(v_customer_snap ->> 'name', '')) = '' OR trim(COALESCE(v_customer_snap ->> 'phone', '')) = '' THEN
    RAISE EXCEPTION 'Recipient name and contact phone are required.';
  END IF;
  IF trim(COALESCE(v_address_snap ->> 'line1', '')) = '' THEN
    RAISE EXCEPTION 'Delivery street address is required.';
  END IF;

  -- Revalidate items and compute authoritative subtotal in integer paise
  v_validated_items := public.revalidate_cart_items(p_payload -> 'items');
  IF jsonb_array_length(v_validated_items) = 0 THEN
    RAISE EXCEPTION 'Cart is empty.';
  END IF;

  FOR v_line IN SELECT * FROM jsonb_array_elements(v_validated_items)
  LOOP
    IF NOT COALESCE((v_line ->> 'is_available')::BOOLEAN, FALSE) THEN
      RAISE EXCEPTION 'Item "%": %', v_line ->> 'name', COALESCE(v_line ->> 'unavailable_reason', 'Unavailable');
    END IF;
    v_subtotal := v_subtotal + (v_line ->> 'line_total_paise')::BIGINT;
  END LOOP;

  IF v_subtotal < v_zone.min_order_paise THEN
    RAISE EXCEPTION 'Order subtotal does not meet the minimum order value for %.', v_zone.name;
  END IF;

  -- Delivery fee
  IF v_zone.free_delivery_above_paise IS NOT NULL AND v_subtotal >= v_zone.free_delivery_above_paise THEN
    v_delivery_fee := 0;
  ELSE
    v_delivery_fee := v_zone.delivery_fee_paise;
  END IF;

  -- Optional coupon revalidation
  IF trim(COALESCE(p_payload ->> 'coupon_code', '')) <> '' THEN
    v_coupon_res := public.validate_coupon_for_cart(p_payload ->> 'coupon_code', p_payload -> 'items');
    IF NOT COALESCE((v_coupon_res ->> 'valid')::BOOLEAN, FALSE) THEN
      RAISE EXCEPTION '%', v_coupon_res ->> 'message';
    END IF;
    v_coupon_id := (v_coupon_res ->> 'coupon_id')::UUID;
    v_coupon_code := v_coupon_res ->> 'code';
    v_discount := (v_coupon_res ->> 'discount_paise')::BIGINT;
  END IF;

  -- Tax remains 0 while tax_settings.is_tax_enabled = false
  SELECT COALESCE(is_tax_enabled, FALSE) INTO v_tax_enabled FROM public.tax_settings LIMIT 1;
  v_tax := 0;

  v_total := GREATEST(0, v_subtotal - v_discount + v_delivery_fee + v_tax);
  v_order_number := format(
    'FRS-%s-%s',
    to_char(NOW() AT TIME ZONE 'Asia/Kolkata', 'YYYYMMDD'),
    upper(substr(encode(gen_random_bytes(3), 'hex'), 1, 6))
  );

  IF v_uid IS NULL THEN
    v_guest_token := encode(gen_random_bytes(24), 'hex');
    v_guest_token_hash := encode(digest(v_guest_token, 'sha256'), 'hex');
  END IF;

  INSERT INTO public.orders (
    order_number, user_id, customer_snapshot, delivery_address_snapshot,
    status, payment_status, payment_method, order_type, scheduled_for,
    delivery_slot_id, delivery_slot_snapshot, delivery_zone_id,
    subtotal_paise, discount_paise, delivery_fee_paise, tax_paise, total_paise,
    tax_snapshot, coupon_id, coupon_code_snapshot,
    idempotency_key, guest_token_hash, guest_token_expires_at
  )
  VALUES (
    v_order_number, v_uid, v_customer_snap, v_address_snap,
    'pending', 'unpaid', NULL, v_order_type, v_scheduled_for,
    CASE WHEN v_order_type = 'scheduled' THEN v_slot.id ELSE NULL END,
    v_slot_snap, v_zone.id,
    v_subtotal, v_discount, v_delivery_fee, v_tax, v_total,
    jsonb_build_object('tax_enabled', v_tax_enabled),
    v_coupon_id, v_coupon_code,
    v_idem_key, v_guest_token_hash,
    CASE WHEN v_guest_token_hash IS NOT NULL THEN NOW() + INTERVAL '30 days' ELSE NULL END
  )
  RETURNING id INTO v_order_id;

  FOR v_line IN SELECT * FROM jsonb_array_elements(v_validated_items)
  LOOP
    SELECT sku INTO v_prod_sku FROM public.products WHERE id = (v_line ->> 'product_id')::UUID;

    INSERT INTO public.order_items (
      order_id, product_id, product_name_snapshot, sku_snapshot, dietary_type_snapshot,
      quantity, unit_price_paise, options_price_paise, line_total_paise, selected_option_ids
    )
    VALUES (
      v_order_id,
      (v_line ->> 'product_id')::UUID,
      v_line ->> 'name',
      v_prod_sku,
      v_line ->> 'dietary_type',
      (v_line ->> 'quantity')::INTEGER,
      (v_line ->> 'unit_price_paise')::BIGINT,
      (v_line ->> 'options_price_paise')::BIGINT,
      (v_line ->> 'line_total_paise')::BIGINT,
      COALESCE((
        SELECT array_agg((x ->> 'option_id')::UUID)
        FROM jsonb_array_elements(COALESCE(v_line -> 'options_snapshot', '[]'::jsonb)) AS x
      ), '{}')
    )
    RETURNING id INTO v_order_item_id;

    FOR v_opt IN SELECT * FROM jsonb_array_elements(COALESCE(v_line -> 'options_snapshot', '[]'::jsonb))
    LOOP
      INSERT INTO public.order_item_options (
        order_item_id, option_group_name_snapshot, option_name_snapshot, price_delta_paise
      )
      VALUES (
        v_order_item_id,
        v_opt ->> 'group_name',
        v_opt ->> 'option_name',
        (v_opt ->> 'price_delta_paise')::BIGINT
      );
    END LOOP;
  END LOOP;

  INSERT INTO public.order_status_history (order_id, from_status, to_status, changed_by, note)
  VALUES (v_order_id, NULL, 'pending', v_uid, 'Order submitted (payment pending).');

  IF v_coupon_id IS NOT NULL THEN
    INSERT INTO public.coupon_redemptions (coupon_id, order_id, user_id, discount_paise)
    VALUES (v_coupon_id, v_order_id, v_uid, v_discount);
  END IF;

  INSERT INTO public.notifications (permission_scope, type, title, body, entity_type, entity_id)
  VALUES (
    'orders.view',
    'new_order',
    format('New order %s', v_order_number),
    format('Order total ₹%s (payment pending).', to_char(v_total / 100.0, 'FM999999990.00')),
    'order',
    v_order_id::TEXT
  );

  IF v_uid IS NOT NULL THEN
    DELETE FROM public.cart_items WHERE user_id = v_uid;
  END IF;

  RETURN jsonb_build_object(
    'already_exists', FALSE,
    'order_id', v_order_id,
    'order_number', v_order_number,
    'status', 'pending',
    'payment_status', 'unpaid',
    'total_paise', v_total,
    'guest_tracking_token', v_guest_token
  );
END;
$$;

-- 5.7 Authenticated Customer Orders (explicitly excludes admin_notes)
CREATE OR REPLACE FUNCTION public.get_my_orders()
RETURNS JSONB
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT COALESCE(jsonb_agg(
    jsonb_build_object(
      'id', o.id,
      'order_number', o.order_number,
      'status', o.status,
      'payment_status', o.payment_status,
      'order_type', o.order_type,
      'scheduled_for', o.scheduled_for,
      'delivery_slot_snapshot', o.delivery_slot_snapshot,
      'subtotal_paise', o.subtotal_paise,
      'discount_paise', o.discount_paise,
      'delivery_fee_paise', o.delivery_fee_paise,
      'tax_paise', o.tax_paise,
      'total_paise', o.total_paise,
      'coupon_code_snapshot', o.coupon_code_snapshot,
      'created_at', o.created_at
    ) ORDER BY o.created_at DESC
  ), '[]'::jsonb)
  FROM public.orders o
  WHERE o.user_id = auth.uid();
$$;

CREATE OR REPLACE FUNCTION public.get_my_order_detail(p_order_number TEXT)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_ord RECORD;
  v_items JSONB;
  v_hist JSONB;
BEGIN
  SELECT
    id, order_number, status, payment_status, order_type, scheduled_for,
    delivery_slot_snapshot, customer_snapshot, delivery_address_snapshot,
    subtotal_paise, discount_paise, delivery_fee_paise, tax_paise, total_paise,
    tax_snapshot, coupon_code_snapshot, cancellation_reason, created_at
  INTO v_ord
  FROM public.orders
  WHERE order_number = trim(p_order_number) AND user_id = auth.uid();

  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  SELECT COALESCE(jsonb_agg(
    jsonb_build_object(
      'id', oi.id,
      'product_id', oi.product_id,
      'product_name_snapshot', oi.product_name_snapshot,
      'dietary_type_snapshot', oi.dietary_type_snapshot,
      'quantity', oi.quantity,
      'unit_price_paise', oi.unit_price_paise,
      'options_price_paise', oi.options_price_paise,
      'line_total_paise', oi.line_total_paise,
      'selected_option_ids', to_jsonb(oi.selected_option_ids),
      'options', COALESCE((
        SELECT jsonb_agg(jsonb_build_object(
          'option_group_name_snapshot', oio.option_group_name_snapshot,
          'option_name_snapshot', oio.option_name_snapshot,
          'price_delta_paise', oio.price_delta_paise
        ))
        FROM public.order_item_options oio WHERE oio.order_item_id = oi.id
      ), '[]'::jsonb)
    )
  ), '[]'::jsonb)
  INTO v_items
  FROM public.order_items oi
  WHERE oi.order_id = v_ord.id;

  SELECT COALESCE(jsonb_agg(
    jsonb_build_object(
      'from_status', h.from_status,
      'to_status', h.to_status,
      'note', h.note,
      'created_at', h.created_at
    ) ORDER BY h.created_at ASC
  ), '[]'::jsonb)
  INTO v_hist
  FROM public.order_status_history h
  WHERE h.order_id = v_ord.id;

  RETURN to_jsonb(v_ord) || jsonb_build_object('items', v_items, 'history', v_hist);
END;
$$;

-- 5.8 Opaque-Token Guest Order Tracking (excludes admin_notes & PII enumeration)
CREATE OR REPLACE FUNCTION public.get_guest_order_detail(
  p_order_number TEXT,
  p_tracking_token TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, extensions, pg_temp
AS $$
DECLARE
  v_hash TEXT;
  v_ord RECORD;
  v_items JSONB;
  v_hist JSONB;
BEGIN
  IF trim(COALESCE(p_order_number, '')) = '' OR trim(COALESCE(p_tracking_token, '')) = '' THEN
    RETURN NULL;
  END IF;

  v_hash := encode(digest(trim(p_tracking_token), 'sha256'), 'hex');

  SELECT
    id, order_number, status, payment_status, order_type, scheduled_for,
    delivery_slot_snapshot,
    jsonb_build_object(
      'area', delivery_address_snapshot ->> 'area',
      'city', delivery_address_snapshot ->> 'city'
    ) AS delivery_area_summary,
    subtotal_paise, discount_paise, delivery_fee_paise, tax_paise, total_paise,
    coupon_code_snapshot, cancellation_reason, created_at
  INTO v_ord
  FROM public.orders
  WHERE order_number = trim(p_order_number)
    AND guest_token_hash = v_hash
    AND (guest_token_expires_at IS NULL OR guest_token_expires_at > NOW());

  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  SELECT COALESCE(jsonb_agg(
    jsonb_build_object(
      'id', oi.id,
      'product_id', oi.product_id,
      'product_name_snapshot', oi.product_name_snapshot,
      'quantity', oi.quantity,
      'line_total_paise', oi.line_total_paise,
      'options', COALESCE((
        SELECT jsonb_agg(jsonb_build_object(
          'option_group_name_snapshot', oio.option_group_name_snapshot,
          'option_name_snapshot', oio.option_name_snapshot
        ))
        FROM public.order_item_options oio WHERE oio.order_item_id = oi.id
      ), '[]'::jsonb)
    )
  ), '[]'::jsonb)
  INTO v_items
  FROM public.order_items oi
  WHERE oi.order_id = v_ord.id;

  SELECT COALESCE(jsonb_agg(
    jsonb_build_object(
      'from_status', h.from_status,
      'to_status', h.to_status,
      'note', h.note,
      'created_at', h.created_at
    ) ORDER BY h.created_at ASC
  ), '[]'::jsonb)
  INTO v_hist
  FROM public.order_status_history h
  WHERE h.order_id = v_ord.id;

  RETURN to_jsonb(v_ord) || jsonb_build_object('items', v_items, 'history', v_hist);
END;
$$;

-- ============================================================================
-- 6. Function Execute Grants
-- ============================================================================
REVOKE ALL ON FUNCTION public.is_verified_delivered_buyer(UUID, UUID, UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_verified_delivered_buyer(UUID, UUID, UUID) TO authenticated;

REVOKE ALL ON FUNCTION public.effective_product_price_paise(BIGINT, BIGINT, TIMESTAMPTZ, TIMESTAMPTZ) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.effective_product_price_paise(BIGINT, BIGINT, TIMESTAMPTZ, TIMESTAMPTZ) TO anon, authenticated;

REVOKE ALL ON FUNCTION public.get_storefront_config() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_storefront_config() TO anon, authenticated;

REVOKE ALL ON FUNCTION public.get_public_offers() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_offers() TO anon, authenticated;

REVOKE ALL ON FUNCTION public.revalidate_cart_items(JSONB) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.revalidate_cart_items(JSONB) TO anon, authenticated;

REVOKE ALL ON FUNCTION public.validate_coupon_for_cart(TEXT, JSONB) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.validate_coupon_for_cart(TEXT, JSONB) TO anon, authenticated;

REVOKE ALL ON FUNCTION public.place_customer_order(JSONB) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.place_customer_order(JSONB) TO anon, authenticated;

REVOKE ALL ON FUNCTION public.get_my_orders() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_my_orders() TO authenticated;

REVOKE ALL ON FUNCTION public.get_my_order_detail(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_my_order_detail(TEXT) TO authenticated;

REVOKE ALL ON FUNCTION public.get_guest_order_detail(TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_guest_order_detail(TEXT, TEXT) TO anon, authenticated;

COMMIT;

-- ============================================================================
-- 7. Phase 2 Verification Queries (Run manually after execution)
-- ============================================================================
-- SELECT tablename, rowsecurity FROM pg_tables
-- WHERE schemaname = 'public' AND tablename IN ('cart_items', 'wishlist_items', 'product_reviews');
-- SELECT proname FROM pg_proc WHERE pronamespace = 'public'::regnamespace
-- AND proname IN ('get_storefront_config', 'get_public_offers', 'revalidate_cart_items', 'validate_coupon_for_cart', 'place_customer_order', 'get_my_orders', 'get_my_order_detail', 'get_guest_order_detail');
