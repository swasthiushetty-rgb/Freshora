# FRESHORA — Production Deployment & Configuration Guide

## 1. Frontend Environment Variables
Set these in Vercel / Netlify (never expose private secrets in `VITE_` variables):
- `VITE_SUPABASE_URL` — Your Supabase project URL
- `VITE_SUPABASE_PUBLISHABLE_KEY` — Your Supabase public anon/publishable key
- `VITE_APP_URL` — Canonical public website URL (e.g. `https://your-domain.com`)

## 2. Supabase Authentication URL Configuration
In **Supabase Dashboard → Authentication → URL Configuration**:
- **Site URL**: `https://your-domain.com`
- **Redirect URLs**:
  - `https://your-domain.com/auth/callback`
  - `https://your-domain.com/reset-password`
  - `http://localhost:5173/auth/callback` (local dev)
  - `http://localhost:5173/reset-password` (local dev)

## 3. Supabase Edge Functions & Secrets (Razorpay)
Set server-side secrets using the Supabase CLI:
```bash
supabase secrets set RAZORPAY_KEY_ID=rzp_test_xxx
supabase secrets set RAZORPAY_KEY_SECRET=your_key_secret
supabase secrets set RAZORPAY_WEBHOOK_SECRET=your_webhook_secret
```

Deploy Edge Functions:
```bash
supabase functions deploy razorpay-create-order
supabase functions deploy razorpay-verify-payment
supabase functions deploy razorpay-webhook
```

## 4. Razorpay Dashboard Webhook
In **Razorpay Dashboard → Webhooks**:
- **Webhook URL**: `https://<project-ref>.supabase.co/functions/v1/razorpay-webhook`
- **Events**: `payment.captured`, `payment.failed`, `refund.processed`
