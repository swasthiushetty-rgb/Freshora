// Backup: marks the order paid even if the customer closes the browser after paying.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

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
  const secret = Deno.env.get('RAZORPAY_WEBHOOK_SECRET');
  if (!secret) return new Response('not configured', { status: 500 });

  const raw = await req.text();
  const signature = req.headers.get('x-razorpay-signature') ?? '';
  if ((await hmacHex(secret, raw)) !== signature) {
    return new Response('invalid signature', { status: 400 });
  }

  const event = JSON.parse(raw);
  const admin = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
  );

  const entity = event?.payload?.payment?.entity;
  if (!entity?.order_id) return new Response('ok');

  const { data: payment } = await admin
    .from('payments')
    .select('id, order_id, status')
    .eq('gateway_order_id', entity.order_id)
    .maybeSingle();
  if (!payment) return new Response('ok');

  if (event.event === 'payment.captured' || event.event === 'order.paid') {
    if (payment.status !== 'paid') {
      await admin
        .from('payments')
        .update({ status: 'paid', gateway_payment_id: entity.id })
        .eq('id', payment.id);
      await admin
        .from('orders')
        .update({ payment_status: 'paid', payment_method: 'online' })
        .eq('id', payment.order_id);
    }
  } else if (event.event === 'payment.failed' && payment.status !== 'paid') {
    await admin.from('payments').update({ status: 'failed' }).eq('id', payment.id);
    await admin.from('orders').update({ payment_status: 'failed' }).eq('id', payment.order_id);
  }

  return new Response('ok');
});