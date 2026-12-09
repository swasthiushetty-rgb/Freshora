import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { hmacSha256Hex, timingSafeEqual } from '../_shared/razorpaySecurity.ts';

Deno.serve(async (req) => {
  try {
    const rawBody = await req.text();
    const signature = req.headers.get('x-razorpay-signature') || '';
    const eventId = req.headers.get('x-razorpay-event-id');
    const webhookSecret = Deno.env.get('RAZORPAY_WEBHOOK_SECRET');

    if (!webhookSecret) {
      return new Response('Webhook secret not configured', { status: 500 });
    }
    if (!eventId) {
      return new Response('Missing x-razorpay-event-id', { status: 400 });
    }

    const expected = await hmacSha256Hex(webhookSecret, rawBody);
    if (!timingSafeEqual(expected, signature)) {
      return new Response('Invalid signature', { status: 400 });
    }

    const event = JSON.parse(rawBody);
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    );

    const { error: dupErr } = await supabase.from('razorpay_webhook_events').insert({
      event_id: eventId,
      event_type: event.event,
      payload: event,
    });

    if (dupErr) {
      return new Response(JSON.stringify({ duplicate: true }), { status: 200 });
    }

    const paymentEntity = event?.payload?.payment?.entity;
    if (event.event === 'payment.captured' && paymentEntity?.order_id) {
      const { data: payment } = await supabase
        .from('payments')
        .select('id, order_id, amount_paise, currency')
        .eq('razorpay_order_id', paymentEntity.order_id)
        .maybeSingle();

      if (
        payment &&
        Number(paymentEntity.amount) === Number(payment.amount_paise) &&
        paymentEntity.currency === (payment.currency || 'INR')
      ) {
        await supabase
          .from('payments')
          .update({ status: 'captured', razorpay_payment_id: paymentEntity.id })
          .eq('id', payment.id);

        await supabase
          .from('orders')
          .update({ payment_status: 'paid', status: 'confirmed' })
          .eq('id', payment.order_id);
      }
    } else if (event.event === 'payment.failed' && paymentEntity?.order_id) {
      await supabase
        .from('payments')
        .update({ status: 'failed' })
        .eq('razorpay_order_id', paymentEntity.order_id)
        .neq('status', 'captured');
    }

    return new Response(JSON.stringify({ ok: true }), { status: 200 });
  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), { status: 500 });
  }
});
