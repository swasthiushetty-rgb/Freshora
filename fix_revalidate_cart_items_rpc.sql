-- Idempotent fix for:
--   "Could not find the function public.revalidate_cart_items(p_items) in the schema cache."
--
-- Prerequisites:
--   Run phase4_ecommerce_expansion_migration.sql (which defines public.revalidate_cart_items(p_items JSONB)).
--   Then run this script in the Supabase SQL Editor to ensure permissions and refresh PostgREST's schema cache.

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.proname = 'revalidate_cart_items'
  ) THEN
    EXECUTE 'REVOKE ALL ON FUNCTION public.revalidate_cart_items(JSONB) FROM PUBLIC';
    EXECUTE 'GRANT EXECUTE ON FUNCTION public.revalidate_cart_items(JSONB) TO anon, authenticated';
  ELSE
    RAISE EXCEPTION 'public.revalidate_cart_items(JSONB) does not exist yet. Please run phase4_ecommerce_expansion_migration.sql first.';
  END IF;
END $$;

NOTIFY pgrst, 'reload schema';
