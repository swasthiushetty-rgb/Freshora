-- ============================================================================
-- FRESHORA — PHASE 6C: HOMEPAGE CONTENT, FAQS, NEWSLETTER & POLICY PAGES
-- ============================================================================
-- Idempotent migration. Do not invent legal text; policy_pages rows are
-- created only when admin/owner saves approved content.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.faqs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  question TEXT NOT NULL,
  answer TEXT NOT NULL,
  display_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.faqs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can read active faqs" ON public.faqs;
CREATE POLICY "Public can read active faqs"
  ON public.faqs FOR SELECT
  TO anon, authenticated
  USING (is_active = TRUE);

CREATE TABLE IF NOT EXISTS public.newsletter_subscribers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.newsletter_subscribers ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Anon can subscribe to newsletter" ON public.newsletter_subscribers;
CREATE POLICY "Anon can subscribe to newsletter"
  ON public.newsletter_subscribers FOR INSERT
  TO anon, authenticated
  WITH CHECK (email ~* '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$');

-- Policy pages (privacy, terms, refunds, delivery, allergen)
CREATE TABLE IF NOT EXISTS public.policy_pages (
  slug TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  body_markdown TEXT NOT NULL DEFAULT '',
  is_active BOOLEAN NOT NULL DEFAULT FALSE,
  last_updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.policy_pages ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can read active policy pages" ON public.policy_pages;
CREATE POLICY "Public can read active policy pages"
  ON public.policy_pages FOR SELECT
  TO anon, authenticated
  USING (is_active = TRUE);

NOTIFY pgrst, 'reload schema';
