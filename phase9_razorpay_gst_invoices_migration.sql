-- ============================================================================
-- FRESHORA — PHASE 9: RAZORPAY, GST & INVOICES MIGRATION (IDEMPOTENT)
-- ============================================================================
-- Safe to run multiple times. Does not drop or rename existing tables.
-- ============================================================================

-- 1. Extend public.payments with Razorpay & refund tracking columns
ALTER TABLE public.payments
  ADD COLUMN IF NOT EXISTS razorpay_order_id TEXT,
  ADD COLUMN IF NOT EXISTS razorpay_payment_id TEXT,
  ADD COLUMN IF NOT EXISTS razorpay_signature TEXT,
  ADD COLUMN IF NOT EXISTS refund_id TEXT,
  ADD COLUMN IF NOT EXISTS refund_status TEXT,
  ADD COLUMN IF NOT EXISTS refund_amount_paise INTEGER;

CREATE INDEX IF NOT EXISTS idx_payments_razorpay_order_id
  ON public.payments (razorpay_order_id)
  WHERE razorpay_order_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_payments_razorpay_payment_id
  ON public.payments (razorpay_payment_id)
  WHERE razorpay_payment_id IS NOT NULL;

-- 2. Extend public.invoices with GST breakdown columns
ALTER TABLE public.invoices
  ADD COLUMN IF NOT EXISTS cgst_paise INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS sgst_paise INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS igst_paise INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS seller_gstin TEXT;

-- 3. Idempotent Razorpay webhook event log
CREATE TABLE IF NOT EXISTS public.razorpay_webhook_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id TEXT NOT NULL UNIQUE,
  event_type TEXT NOT NULL,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  processed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.razorpay_webhook_events ENABLE ROW LEVEL SECURITY;

NOTIFY pgrst, 'reload schema';
