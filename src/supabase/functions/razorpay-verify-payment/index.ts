import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { corsHeaders, json } from './cors.ts';

async function hmacHex(secret: string, message: string) {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(message));
  return Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  try {
    const keySecret = Deno.env.get('RAZORPAY_KEY_SECRET');
    if (!keySecret) return json({ error: 'Online payment is not configured.' }, 500);

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const userClient = createClient(supabaseUrl, Deno.env.get('SUPABASE_ANON_KEY')!, {
      global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } },
    });
    const { data: userData } = await userClient.auth.getUser();
    if (!userData?.user) return json({ error: 'Please sign in.' }, 401);

    const { order_id, razorpay_order_id, razorpay_payment_id, razorpay_signature } =
      await req.json();
    if (!order_id || !razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      return json({ error: 'Missing payment details.' }, 400);
    }

    const expected = await hmacHex(keySecret, `${razorpay_order_id}|${razorpay_payment_id}`);
    if (expected !== razorpay_signature) {
      return json({ error: 'Payment signature mismatch.' }, 400);
    }

    const admin = createClient(supabaseUrl, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);

    const { data: payment } = await admin
      .from('payments')
      .select('id, order_id, status')
      .eq('gateway_order_id', razorpay_order_id)
      .maybeSingle();
    if (!payment || payment.order_id !== order_id) {
      return json({ error: 'Payment record not found.' }, 404);
    }

    const { data: order } = await admin
      .from('orders')
      .select('id, user_id')
      .eq('id', order_id)
      .maybeSingle();
    if (!order || order.user_id !== userData.user.id) {
      return json({ error: 'Order not found.' }, 404);
    }

    if (payment.status !== 'paid') {
      await admin
        .from('payments')
        .update({ status: 'paid', gateway_payment_id: razorpay_payment_id })
        .eq('id', payment.id);
      await admin
        .from('orders')
        .update({ payment_status: 'paid', payment_method: 'online' })
        .eq('id', order_id);
    }

    return json({ ok: true, payment_status: 'paid' });
  } catch (err) {
    console.error(err);
    return json({ error: 'Unexpected error verifying payment.' }, 500);
  }
});