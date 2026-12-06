-- ============================================================================
-- FRESHORA — PHASE 6 HOMEPAGE CONTENT & NEWSLETTER MIGRATION (IDEMPOTENT)
-- ============================================================================
-- Prerequisites: `database_setup.sql` (for `public.has_permission(TEXT)` and
-- `public.set_updated_at()`).
-- ============================================================================

BEGIN;

-- 1. Tables
CREATE TABLE IF NOT EXISTS public.homepage_content (
  key TEXT PRIMARY KEY,
  title TEXT NOT NULL DEFAULT '',
  subtitle TEXT NOT NULL DEFAULT '',
  body TEXT NOT NULL DEFAULT '',
  image_url TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.homepage_faqs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  question TEXT NOT NULL,
  answer TEXT NOT NULL,
  display_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.newsletter_subscribers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT NOT NULL UNIQUE CHECK (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DROP TRIGGER IF EXISTS trg_homepage_content_updated_at ON public.homepage_content;
CREATE TRIGGER trg_homepage_content_updated_at
  BEFORE UPDATE ON public.homepage_content
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- Normalize email to lowercase & trim whitespace
CREATE OR REPLACE FUNCTION public.normalize_newsletter_email()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.email := lower(trim(NEW.email));
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_normalize_newsletter_email ON public.newsletter_subscribers;
CREATE TRIGGER trg_normalize_newsletter_email
  BEFORE INSERT OR UPDATE ON public.newsletter_subscribers
  FOR EACH ROW
  EXECUTE FUNCTION public.normalize_newsletter_email();

-- 2. RLS & Explicit Minimal Grants
ALTER TABLE public.homepage_content ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.homepage_faqs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.newsletter_subscribers ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.homepage_content FROM anon, authenticated;
GRANT SELECT ON public.homepage_content TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.homepage_content TO authenticated;

REVOKE ALL ON public.homepage_faqs FROM anon, authenticated;
GRANT SELECT ON public.homepage_faqs TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.homepage_faqs TO authenticated;

REVOKE ALL ON public.newsletter_subscribers FROM anon, authenticated;
GRANT INSERT ON public.newsletter_subscribers TO anon, authenticated;
GRANT SELECT ON public.newsletter_subscribers TO authenticated;

DROP POLICY IF EXISTS homepage_content_public_read ON public.homepage_content;
CREATE POLICY homepage_content_public_read ON public.homepage_content
  FOR SELECT TO anon, authenticated
  USING (is_active = TRUE OR public.has_permission('banners.manage'));

DROP POLICY IF EXISTS homepage_content_admin_write ON public.homepage_content;
CREATE POLICY homepage_content_admin_write ON public.homepage_content
  FOR ALL TO authenticated
  USING (public.has_permission('banners.manage'))
  WITH CHECK (public.has_permission('banners.manage'));

DROP POLICY IF EXISTS homepage_faqs_public_read ON public.homepage_faqs;
CREATE POLICY homepage_faqs_public_read ON public.homepage_faqs
  FOR SELECT TO anon, authenticated
  USING (is_active = TRUE OR public.has_permission('banners.manage'));

DROP POLICY IF EXISTS homepage_faqs_admin_write ON public.homepage_faqs;
CREATE POLICY homepage_faqs_admin_write ON public.homepage_faqs
  FOR ALL TO authenticated
  USING (public.has_permission('banners.manage'))
  WITH CHECK (public.has_permission('banners.manage'));

-- Newsletter: anon/authenticated INSERT only, never public SELECT
DROP POLICY IF EXISTS newsletter_anon_insert ON public.newsletter_subscribers;
CREATE POLICY newsletter_anon_insert ON public.newsletter_subscribers
  FOR INSERT TO anon, authenticated
  WITH CHECK (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$');

DROP POLICY IF EXISTS newsletter_admin_read ON public.newsletter_subscribers;
CREATE POLICY newsletter_admin_read ON public.newsletter_subscribers
  FOR SELECT TO authenticated
  USING (public.has_permission('customers.view'));

-- 3. Spam-Protected Newsletter Subscription RPC (honeypot + duplicate-safe)
CREATE OR REPLACE FUNCTION public.subscribe_newsletter(
  p_email TEXT,
  p_honeypot TEXT DEFAULT ''
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_email TEXT := lower(trim(COALESCE(p_email, '')));
BEGIN
  -- Honeypot field filled by automated bots -> silently accept without storing
  IF trim(COALESCE(p_honeypot, '')) <> '' THEN
    RETURN jsonb_build_object('ok', TRUE, 'message', 'Thank you for subscribing.');
  END IF;

  IF v_email = '' OR length(v_email) > 254 OR v_email !~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' THEN
    RAISE EXCEPTION 'Please enter a valid email address.';
  END IF;

  INSERT INTO public.newsletter_subscribers (email)
  VALUES (v_email)
  ON CONFLICT (email) DO NOTHING;

  RETURN jsonb_build_object('ok', TRUE, 'message', 'You are subscribed to Freshora updates!');
END;
$$;

REVOKE ALL ON FUNCTION public.subscribe_newsletter(TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.subscribe_newsletter(TEXT, TEXT) TO anon, authenticated;

COMMIT;
