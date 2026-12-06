-- ============================================================================
-- FRESHORA — PHASE 7 CUSTOMER INVOICES RPC & POLICY PAGES (IDEMPOTENT)
-- ============================================================================
BEGIN;

-- 1. Owner-approved policy pages table (no invented legal text)
CREATE TABLE IF NOT EXISTS public.policy_pages (
  slug TEXT PRIMARY KEY CHECK (slug IN ('privacy', 'terms', 'refunds', 'delivery', 'allergen')),
  title TEXT NOT NULL,
  body TEXT NOT NULL DEFAULT '',
  is_active BOOLEAN NOT NULL DEFAULT FALSE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DROP TRIGGER IF EXISTS trg_policy_pages_updated_at ON public.policy_pages;
CREATE TRIGGER trg_policy_pages_updated_at
  BEFORE UPDATE ON public.policy_pages
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.policy_pages ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.policy_pages FROM anon, authenticated;
GRANT SELECT ON public.policy_pages TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.policy_pages TO authenticated;

DROP POLICY IF EXISTS policy_pages_public_read ON public.policy_pages;
CREATE POLICY policy_pages_public_read ON public.policy_pages
  FOR SELECT TO anon, authenticated
  USING (is_active = TRUE OR public.has_permission('settings.manage'));

DROP POLICY IF EXISTS policy_pages_admin_write ON public.policy_pages;
CREATE POLICY policy_pages_admin_write ON public.policy_pages
  FOR ALL TO authenticated
  USING (public.has_permission('settings.manage'))
  WITH CHECK (public.has_permission('settings.manage'));

-- 2. Customer-scoped SECURITY DEFINER Invoice RPCs (never loosens invoices RLS)
CREATE OR REPLACE FUNCTION public.get_my_invoices()
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_res JSONB;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required.';
  END IF;

  SELECT COALESCE(jsonb_agg(
    jsonb_build_object(
      'id', i.id,
      'invoice_number', i.invoice_number,
      'order_id', i.order_id,
      'order_number', o.order_number,
      'total_paise', i.total_paise,
      'issued_at', i.issued_at,
      'status', o.status
    ) ORDER BY i.issued_at DESC
  ), '[]'::jsonb)
  INTO v_res
  FROM public.invoices i
  JOIN public.orders o ON o.id = i.order_id
  WHERE o.user_id = v_uid;

  RETURN v_res;
END;
$$;

CREATE OR REPLACE FUNCTION public.get_my_invoice(p_order_number TEXT)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_res JSONB;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required.';
  END IF;

  SELECT jsonb_build_object(
    'id', i.id,
    'invoice_number', i.invoice_number,
    'order_number', o.order_number,
    'issued_at', i.issued_at,
    'subtotal_paise', i.subtotal_paise,
    'discount_paise', i.discount_paise,
    'delivery_fee_paise', i.delivery_fee_paise,
    'tax_paise', i.tax_paise,
    'total_paise', i.total_paise,
    'tax_breakdown', i.tax_breakdown,
    'seller_snapshot', i.seller_snapshot,
    'buyer_snapshot', i.buyer_snapshot,
    'items', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'name', oi.product_name_snapshot,
        'quantity', oi.quantity,
        'unit_price_paise', oi.unit_price_paise,
        'options_price_paise', oi.options_price_paise,
        'line_total_paise', oi.line_total_paise
      ))
      FROM public.order_items oi WHERE oi.order_id = o.id
    ), '[]'::jsonb)
  )
  INTO v_res
  FROM public.invoices i
  JOIN public.orders o ON o.id = i.order_id
  WHERE o.user_id = v_uid AND o.order_number = p_order_number
  LIMIT 1;

  RETURN v_res;
END;
$$;

REVOKE ALL ON FUNCTION public.get_my_invoices() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_my_invoices() TO authenticated;

REVOKE ALL ON FUNCTION public.get_my_invoice(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_my_invoice(TEXT) TO authenticated;

COMMIT;
