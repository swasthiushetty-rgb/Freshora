-- ============================================================================
-- FRESHORA — ADVANCED E-COMMERCE EXPANSION MIGRATION (ADDITIVE)
-- ============================================================================
-- Purpose:
--   Extends the existing Phase 1/2/3 schema (`database_setup.sql`,
--   `phase2_customer_migration.sql`, `phase3_staff_migration.sql`) without
--   duplicating catalog, option, cart, or order tables:
--     1. Category banners + recursive circular-nesting guard trigger.
--     2. Product `inactive` status, badges, prep_notes, structured
--        `allergen_verified` + `allergen_note`, and `dietary_labels`.
--     3. Option group `free_selections_count` and option `description`,
--        `image_url`, `storage_path`, `is_default`.
--     4. `product_relations` (related & frequently_bought_together).
--     5. `meal_combos` & `meal_combo_items` + `cart_items`/`order_items` combo
--        support (`combo_id`, `combo_items_snapshot`).
--     6. Updated server-side `revalidate_cart_items`, `validate_coupon_for_cart`,
--        `place_customer_order`, and `get_staff_order_detail` RPCs.
--
-- Execution:
--   Execute manually in Supabase SQL Editor AFTER `database_setup.sql`,
--   `phase2_customer_migration.sql`, and `phase3_staff_migration.sql`.
-- ============================================================================

BEGIN;

-- ============================================================================
-- 1. Categories: Banner Columns & Circular Nesting Trigger
-- ============================================================================
ALTER TABLE public.categories
  ADD COLUMN IF NOT EXISTS banner_url TEXT,
  ADD COLUMN IF NOT EXISTS banner_storage_path TEXT;

CREATE OR REPLACE FUNCTION public.prevent_category_cycle()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  v_curr UUID;
  v_depth INTEGER := 0;
BEGIN
  IF NEW.parent_id IS NULL THEN
    RETURN NEW;
  END IF;
  IF NEW.parent_id = NEW.id THEN
    RAISE EXCEPTION 'A category cannot be its own parent.';
  END IF;

  v_curr := NEW.parent_id;
  WHILE v_curr IS NOT NULL AND v_depth < 20 LOOP
    IF v_curr = NEW.id THEN
      RAISE EXCEPTION 'Circular category hierarchy is not permitted.';
    END IF;
    SELECT parent_id INTO v_curr FROM public.categories WHERE id = v_curr;
    v_depth := v_depth + 1;
  END LOOP;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_prevent_category_cycle ON public.categories;
CREATE TRIGGER trg_prevent_category_cycle
  BEFORE INSERT OR UPDATE OF parent_id ON public.categories
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_category_cycle();

-- ============================================================================
-- 2. Products: `inactive` status, badges, prep_notes, allergen verification
-- ============================================================================
DO $$
DECLARE
  v_conname TEXT;
BEGIN
  SELECT c.conname INTO v_conname
  FROM pg_constraint c
  JOIN pg_class t ON t.oid = c.conrelid
  JOIN pg_namespace n ON n.oid = t.relnamespace
  WHERE n.nspname = 'public'
    AND t.relname = 'products'
    AND c.contype = 'c'
    AND pg_get_constraintdef(c.oid) LIKE '%status%draft%archived%';

  IF v_conname IS NOT NULL THEN
    EXECUTE format('ALTER TABLE public.products DROP CONSTRAINT %I', v_conname);
  END IF;
END $$;

ALTER TABLE public.products
  DROP CONSTRAINT IF EXISTS chk_products_status;
ALTER TABLE public.products
  ADD CONSTRAINT chk_products_status CHECK (status IN ('draft', 'active', 'inactive', 'archived'));

ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS badges TEXT[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS prep_notes TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS allergen_verified BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS allergen_note TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS dietary_labels TEXT[] NOT NULL DEFAULT '{}';

-- Preserve truth for legacy products that already explicitly listed allergens
UPDATE public.products
SET allergen_verified = TRUE
WHERE COALESCE(array_length(allergens, 1), 0) > 0
  AND allergen_verified = FALSE;

-- ============================================================================
-- 3. Food Customization Enhancements
-- ============================================================================
ALTER TABLE public.product_option_groups
  ADD COLUMN IF NOT EXISTS free_selections_count INTEGER NOT NULL DEFAULT 0
    CHECK (free_selections_count >= 0);

ALTER TABLE public.product_options
  ADD COLUMN IF NOT EXISTS description TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS image_url TEXT,
  ADD COLUMN IF NOT EXISTS storage_path TEXT,
  ADD COLUMN IF NOT EXISTS is_default BOOLEAN NOT NULL DEFAULT FALSE;

-- ============================================================================
-- 4. Product Relations (Related & Frequently Bought Together)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.product_relations (
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  related_product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  relation_type TEXT NOT NULL CHECK (relation_type IN ('related', 'frequently_bought_together')),
  display_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (product_id, related_product_id, relation_type),
  CONSTRAINT chk_product_relations_not_self CHECK (product_id <> related_product_id)
);

ALTER TABLE public.product_relations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS product_relations_public_read ON public.product_relations;
CREATE POLICY product_relations_public_read ON public.product_relations
  FOR SELECT TO anon, authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.products p1 WHERE p1.id = product_id AND p1.status = 'active'
    )
    AND EXISTS (
      SELECT 1 FROM public.products p2 WHERE p2.id = related_product_id AND p2.status = 'active'
    )
  );

DROP POLICY IF EXISTS product_relations_admin_manage ON public.product_relations;
CREATE POLICY product_relations_admin_manage ON public.product_relations
  FOR ALL TO authenticated
  USING (public.has_permission('products.manage'))
  WITH CHECK (public.has_permission('products.manage'));

-- ============================================================================
-- 5. Meal Combos & Product Bundles
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.meal_combos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  description TEXT NOT NULL DEFAULT '',
  image_url TEXT,
  storage_path TEXT,
  combo_price_paise BIGINT NOT NULL CHECK (combo_price_paise >= 0),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  display_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.meal_combo_items (
  combo_id UUID NOT NULL REFERENCES public.meal_combos(id) ON DELETE CASCADE,
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE RESTRICT,
  quantity INTEGER NOT NULL DEFAULT 1 CHECK (quantity > 0 AND quantity <= 20),
  display_order INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (combo_id, product_id)
);

DROP TRIGGER IF EXISTS trg_meal_combos_updated_at ON public.meal_combos;
CREATE TRIGGER trg_meal_combos_updated_at
  BEFORE UPDATE ON public.meal_combos
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.meal_combos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.meal_combo_items ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS meal_combos_public_read ON public.meal_combos;
CREATE POLICY meal_combos_public_read ON public.meal_combos
  FOR SELECT TO anon, authenticated
  USING (is_active = TRUE OR public.has_any_permission(ARRAY['products.manage', 'products.view_operational', 'products.view']));

DROP POLICY IF EXISTS meal_combos_admin_manage ON public.meal_combos;
CREATE POLICY meal_combos_admin_manage ON public.meal_combos
  FOR ALL TO authenticated
  USING (public.has_permission('products.manage'))
  WITH CHECK (public.has_permission('products.manage'));

DROP POLICY IF EXISTS meal_combo_items_public_read ON public.meal_combo_items;
CREATE POLICY meal_combo_items_public_read ON public.meal_combo_items
  FOR SELECT TO anon, authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.meal_combos mc
      WHERE mc.id = combo_id
        AND (mc.is_active = TRUE OR public.has_any_permission(ARRAY['products.manage', 'products.view_operational', 'products.view']))
    )
  );

DROP POLICY IF EXISTS meal_combo_items_admin_manage ON public.meal_combo_items;
CREATE POLICY meal_combo_items_admin_manage ON public.meal_combo_items
  FOR ALL TO authenticated
  USING (public.has_permission('products.manage'))
  WITH CHECK (public.has_permission('products.manage'));

-- ============================================================================
-- 6. Cart & Order Items Combo Support (Reusing Existing Tables)
-- ============================================================================
ALTER TABLE public.cart_items
  ALTER COLUMN product_id DROP NOT NULL,
  ADD COLUMN IF NOT EXISTS combo_id UUID REFERENCES public.meal_combos(id) ON DELETE CASCADE;

ALTER TABLE public.cart_items
  DROP CONSTRAINT IF EXISTS cart_items_user_id_product_id_customization_key_key;
ALTER TABLE public.cart_items
  DROP CONSTRAINT IF EXISTS chk_cart_item_product_or_combo;
ALTER TABLE public.cart_items
  ADD CONSTRAINT chk_cart_item_product_or_combo CHECK (
    (product_id IS NOT NULL AND combo_id IS NULL)
    OR (product_id IS NULL AND combo_id IS NOT NULL)
  );

CREATE UNIQUE INDEX IF NOT EXISTS idx_cart_items_user_product_unique
  ON public.cart_items (user_id, product_id, customization_key)
  WHERE product_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_cart_items_user_combo_unique
  ON public.cart_items (user_id, combo_id)
  WHERE combo_id IS NOT NULL;

ALTER TABLE public.order_items
  ADD COLUMN IF NOT EXISTS combo_id UUID REFERENCES public.meal_combos(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS combo_items_snapshot JSONB;

-- ============================================================================
-- 7. Updated Trusted Server-Side Cart, Coupon, Checkout & Kitchen RPCs
-- ============================================================================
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
  v_combo RECORD;
  v_ci RECORD;
  v_qty INTEGER;
  v_opt_ids UUID[];
  v_opt RECORD;
  v_grp RECORD;
  v_sel_count INTEGER;
  v_grp_paid_idx INTEGER;
  v_options_price BIGINT;
  v_unit_price BIGINT;
  v_options_snapshot JSONB;
  v_combo_items_snap JSONB;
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

    -- Branch A: Meal Combo item
    IF NULLIF(v_item ->> 'combo_id', '') IS NOT NULL THEN
      SELECT * INTO v_combo FROM public.meal_combos WHERE id = (v_item ->> 'combo_id')::UUID;
      IF NOT FOUND THEN
        v_result := v_result || jsonb_build_object(
          'combo_id', v_item ->> 'combo_id',
          'quantity', v_qty,
          'is_available', FALSE,
          'unavailable_reason', 'Combo bundle no longer exists.'
        );
        CONTINUE;
      END IF;

      IF NOT v_combo.is_active THEN
        v_is_available := FALSE;
        v_reason := 'This combo is currently unavailable.';
      END IF;

      v_combo_items_snap := '[]'::jsonb;
      FOR v_ci IN
        SELECT mci.quantity, p.id AS product_id, p.name, p.status, p.is_sold_out, p.allergens, p.allergen_verified,
               c.is_active AS cat_active, c.is_paused AS cat_paused
        FROM public.meal_combo_items mci
        JOIN public.products p ON p.id = mci.product_id
        JOIN public.categories c ON c.id = p.category_id
        WHERE mci.combo_id = v_combo.id
        ORDER BY mci.display_order ASC
      LOOP
        IF v_ci.status <> 'active' OR NOT v_ci.cat_active OR v_ci.cat_paused OR v_ci.is_sold_out THEN
          v_is_available := FALSE;
          v_reason := COALESCE(v_reason, format('Combo item "%s" is currently unavailable.', v_ci.name));
        END IF;
        v_combo_items_snap := v_combo_items_snap || jsonb_build_object(
          'product_id', v_ci.product_id,
          'name', v_ci.name,
          'quantity', v_ci.quantity,
          'allergens', v_ci.allergens,
          'allergen_verified', v_ci.allergen_verified
        );
      END LOOP;

      IF jsonb_array_length(v_combo_items_snap) = 0 THEN
        v_is_available := FALSE;
        v_reason := COALESCE(v_reason, 'Combo has no configured items.');
      END IF;

      v_result := v_result || jsonb_build_object(
        'combo_id', v_combo.id,
        'product_id', NULL,
        'slug', v_combo.slug,
        'name', v_combo.name,
        'image_url', v_combo.image_url,
        'quantity', v_qty,
        'base_price_paise', v_combo.combo_price_paise,
        'unit_price_paise', v_combo.combo_price_paise,
        'options_price_paise', 0,
        'line_total_paise', v_combo.combo_price_paise * v_qty,
        'options_snapshot', '[]'::jsonb,
        'combo_items_snapshot', v_combo_items_snap,
        'is_available', v_is_available,
        'unavailable_reason', v_reason
      );
      CONTINUE;
    END IF;

    -- Branch B: Standard / Customizable Product item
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

    IF v_prod.status <> 'active' OR NOT v_prod.cat_active THEN
      v_is_available := FALSE;
      v_reason := 'This item is no longer on the menu.';
    ELSIF v_prod.cat_paused THEN
      v_is_available := FALSE;
      v_reason := 'This category is temporarily paused.';
    ELSIF v_prod.is_sold_out THEN
      v_is_available := FALSE;
      v_reason := 'Currently sold out.';
    END IF;

    v_unit_price := public.effective_product_price_paise(
      v_prod.price_paise, v_prod.promo_price_paise, v_prod.promo_starts_at, v_prod.promo_ends_at
    );

    -- Validate linked option groups & calculate options pricing honoring free_selections_count
    FOR v_grp IN
      SELECT g.*
      FROM public.product_option_group_links l
      JOIN public.product_option_groups g ON g.id = l.group_id
      WHERE l.product_id = v_prod.id AND g.is_active = TRUE
      ORDER BY l.display_order, g.display_order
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

      v_grp_paid_idx := 0;
      FOR v_opt IN
        SELECT o.id, o.name, o.price_delta_paise, o.is_active, o.is_sold_out
        FROM public.product_options o
        WHERE o.group_id = v_grp.id AND o.id = ANY(v_opt_ids)
        ORDER BY o.display_order ASC, o.price_delta_paise ASC
      LOOP
        IF NOT v_opt.is_active OR v_opt.is_sold_out THEN
          v_is_available := FALSE;
          v_reason := COALESCE(v_reason, format('Option "%s" is currently unavailable.', v_opt.name));
        END IF;

        v_grp_paid_idx := v_grp_paid_idx + 1;
        IF v_grp_paid_idx <= COALESCE(v_grp.free_selections_count, 0) THEN
          -- Covered within configured free allowance for this group
          v_options_snapshot := v_options_snapshot || jsonb_build_object(
            'option_id', v_opt.id,
            'group_name', v_grp.name,
            'option_name', v_opt.name,
            'price_delta_paise', 0
          );
        ELSE
          v_options_price := v_options_price + v_opt.price_delta_paise;
          v_options_snapshot := v_options_snapshot || jsonb_build_object(
            'option_id', v_opt.id,
            'group_name', v_grp.name,
            'option_name', v_opt.name,
            'price_delta_paise', v_opt.price_delta_paise
          );
        END IF;
      END LOOP;
    END LOOP;

    IF COALESCE(array_length(v_opt_ids, 1), 0) > 0
       AND jsonb_array_length(v_options_snapshot) <> array_length(v_opt_ids, 1) THEN
      v_is_available := FALSE;
      v_reason := COALESCE(v_reason, 'One or more selected options are no longer valid.');
    END IF;

    SELECT public_url INTO v_primary_img
    FROM public.product_images
    WHERE product_id = v_prod.id
    ORDER BY is_primary DESC, display_order ASC
    LIMIT 1;

    v_result := v_result || jsonb_build_object(
      'product_id', v_prod.id,
      'combo_id', NULL,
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
    ELSIF NULLIF(v_line ->> 'product_id', '') IS NOT NULL THEN
      SELECT category_id INTO v_prod_cat FROM public.products WHERE id = (v_line ->> 'product_id')::UUID;
      v_eligible := EXISTS (
        SELECT 1 FROM public.coupon_product_eligibility
        WHERE coupon_id = v_coupon.id AND product_id = (v_line ->> 'product_id')::UUID
      ) OR EXISTS (
        SELECT 1 FROM public.coupon_category_eligibility
        WHERE coupon_id = v_coupon.id AND category_id = v_prod_cat
      );
    ELSE
      v_eligible := FALSE;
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

CREATE OR REPLACE FUNCTION public.place_customer_order(p_payload JSONB)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_idem_key TEXT := NULLIF(trim(COALESCE(p_payload ->> 'idempotency_key', '')), '');
  v_existing RECORD;
  v_order_pause JSONB;
  v_delivery_cfg JSONB;
  v_zone RECORD;
  v_slot RECORD;
  v_order_type TEXT := COALESCE(NULLIF(p_payload ->> 'order_type', ''), 'immediate');
  v_scheduled_for TIMESTAMPTZ := NULL;
  v_slot_snap JSONB := NULL;
  v_validated_items JSONB;
  v_line JSONB;
  v_opt JSONB;
  v_subtotal BIGINT := 0;
  v_discount BIGINT := 0;
  v_delivery_fee BIGINT := 0;
  v_tax BIGINT := 0;
  v_total BIGINT := 0;
  v_tax_enabled BOOLEAN := FALSE;
  v_coupon_res JSONB;
  v_coupon_id UUID := NULL;
  v_coupon_code TEXT := NULL;
  v_order_id UUID;
  v_order_item_id UUID;
  v_order_number TEXT;
  v_guest_token TEXT := NULL;
  v_guest_token_hash TEXT := NULL;
  v_customer_snap JSONB;
  v_address_snap JSONB;
  v_prod_sku TEXT;
BEGIN
  IF v_idem_key IS NOT NULL THEN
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
  END IF;

  IF v_order_type NOT IN ('immediate', 'scheduled') THEN
    RAISE EXCEPTION 'Invalid order type.';
  END IF;

  SELECT value INTO v_order_pause FROM public.business_settings WHERE key = 'order_pause';
  IF COALESCE((v_order_pause ->> 'is_paused')::BOOLEAN, FALSE) THEN
    RAISE EXCEPTION '%', COALESCE(NULLIF(v_order_pause ->> 'reason', ''), 'Freshora is temporarily paused and not accepting new orders.');
  END IF;

  SELECT value INTO v_delivery_cfg FROM public.business_settings WHERE key = 'delivery_config';
  IF NOT COALESCE((v_delivery_cfg ->> 'is_enabled')::BOOLEAN, FALSE) THEN
    RAISE EXCEPTION 'Delivery serviceability is not yet enabled by the store administrator.';
  END IF;

  SELECT * INTO v_zone
  FROM public.delivery_zones
  WHERE id = (p_payload ->> 'delivery_zone_id')::UUID AND is_active = TRUE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Selected delivery zone is invalid or currently unserviceable.';
  END IF;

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

  v_customer_snap := COALESCE(p_payload -> 'customer_snapshot', '{}'::jsonb);
  v_address_snap := COALESCE(p_payload -> 'delivery_address_snapshot', '{}'::jsonb);
  IF trim(COALESCE(v_customer_snap ->> 'name', '')) = '' OR trim(COALESCE(v_customer_snap ->> 'phone', '')) = '' THEN
    RAISE EXCEPTION 'Recipient name and contact phone are required.';
  END IF;
  IF trim(COALESCE(v_address_snap ->> 'line1', '')) = '' THEN
    RAISE EXCEPTION 'Delivery street address is required.';
  END IF;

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

  IF v_zone.free_delivery_above_paise IS NOT NULL AND v_subtotal >= v_zone.free_delivery_above_paise THEN
    v_delivery_fee := 0;
  ELSE
    v_delivery_fee := v_zone.delivery_fee_paise;
  END IF;

  IF trim(COALESCE(p_payload ->> 'coupon_code', '')) <> '' THEN
    v_coupon_res := public.validate_coupon_for_cart(p_payload ->> 'coupon_code', p_payload -> 'items');
    IF NOT COALESCE((v_coupon_res ->> 'valid')::BOOLEAN, FALSE) THEN
      RAISE EXCEPTION '%', v_coupon_res ->> 'message';
    END IF;
    v_coupon_id := (v_coupon_res ->> 'coupon_id')::UUID;
    v_coupon_code := v_coupon_res ->> 'code';
    v_discount := (v_coupon_res ->> 'discount_paise')::BIGINT;
  END IF;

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
    v_prod_sku := NULL;
    IF NULLIF(v_line ->> 'product_id', '') IS NOT NULL THEN
      SELECT sku INTO v_prod_sku FROM public.products WHERE id = (v_line ->> 'product_id')::UUID;
    ELSE
      v_prod_sku := 'COMBO';
    END IF;

    INSERT INTO public.order_items (
      order_id, product_id, combo_id, combo_items_snapshot, product_name_snapshot, sku_snapshot,
      dietary_type_snapshot, quantity, unit_price_paise, options_price_paise, line_total_paise, selected_option_ids
    )
    VALUES (
      v_order_id,
      NULLIF(v_line ->> 'product_id', '')::UUID,
      NULLIF(v_line ->> 'combo_id', '')::UUID,
      v_line -> 'combo_items_snapshot',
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

-- Update Staff Order Detail RPC to return allergen_verified, allergen_note, prep_notes & combo items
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
      'allergen_verified', COALESCE((SELECT pr.allergen_verified FROM public.products pr WHERE pr.id = oi.product_id), FALSE),
      'allergen_note', COALESCE((SELECT pr.allergen_note FROM public.products pr WHERE pr.id = oi.product_id), ''),
      'prep_notes', COALESCE((SELECT pr.prep_notes FROM public.products pr WHERE pr.id = oi.product_id), ''),
      'combo_items_snapshot', oi.combo_items_snapshot,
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

COMMIT;

-- ============================================================================
-- Section 8: Verification Queries (Uncomment to verify after running)
-- ============================================================================
-- SELECT column_name FROM information_schema.columns WHERE table_name = 'products' AND column_name IN ('badges','prep_notes','allergen_verified','allergen_note','dietary_labels');
-- SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' AND table_name IN ('product_relations','meal_combos','meal_combo_items');
-- SELECT tgname FROM pg_trigger WHERE tgname = 'trg_prevent_category_cycle';
--
-- Rollback Considerations:
--   - All new tables (`product_relations`, `meal_combos`, `meal_combo_items`) and
--     columns (`banner_url`, `badges`, `allergen_verified`, `combo_id`, etc.) are
--     purely additive. Re-running this script is idempotent via IF NOT EXISTS.
