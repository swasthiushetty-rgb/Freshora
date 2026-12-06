-- ============================================================================
-- FRESHORA — PHASE 6D: REQUIRE LOGIN FOR ORDERS + CUSTOMER INVOICE RPC
-- ============================================================================
-- Idempotent migration. Enforces auth.uid() IS NOT NULL for customer invoices
-- and reloads PostgREST schema cache.
-- ============================================================================

CREATE OR REPLACE FUNCTION public.get_my_invoices()
RETURNS SETOF public.invoices
LANGUAGE sql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT i.*
  FROM public.invoices i
  JOIN public.orders o ON o.id = i.order_id
  WHERE auth.uid() IS NOT NULL
    AND o.customer_id = auth.uid()
  ORDER BY i.created_at DESC;
$$;

REVOKE ALL ON FUNCTION public.get_my_invoices() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_my_invoices() TO authenticated;

NOTIFY pgrst, 'reload schema';
