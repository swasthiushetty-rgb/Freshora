import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { hmacSha256Hex, timingSafeEqual } from '../_shared/razorpaySecurity.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const rzpKeyId = Deno.env.get('RAZORPAY_KEY_ID');
    const rzpKeySecret = Deno.env.get('RAZORPAY_KEY_SECRET');

    if (!rzpKeyId || !rzpKeySecret) {
      return new Response(JSON.stringify({ error: 'Payment gateway not configured' }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const supabase = createClient(supabaseUrl, serviceKey);
    const token = authHeader.replace('Bearer ', '');
    const {
      data: { user },
    } = await supabase.auth.getUser(token);

    if (!user) {
      return new Response(JSON.stringify({ error: 'Invalid session' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const { order_id, razorpay_order_id, razorpay_payment_id, razorpay_signature } =
      await req.json();

    if (!order_id || !razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      return new Response(JSON.stringify({ error: 'Missing payment verification fields' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const expectedSig = await hmacSha256Hex(
      rzpKeySecret,
      `${razorpay_order_id}|${razorpay_payment_id}`
    );

    if (!timingSafeEqual(expectedSig, razorpay_signature)) {
      return new Response(JSON.stringify({ error: 'Invalid payment signature' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const { data: order } = await supabase
      .from('orders')
      .select('id, user_id, total_paise, payment_status')
      .eq('id', order_id)
      .single();

    if (!order || order.user_id !== user.id) {
      return new Response(JSON.stringify({ error: 'Order ownership mismatch' }), {
        status: 403,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const { data: paymentRow } = await supabase
      .from('payments')
      .select('id, status, amount_paise')
      .eq('order_id', order.id)
      .eq('razorpay_order_id', razorpay_order_id)
      .maybeSingle();

    if (order.payment_status === 'paid' && paymentRow?.status === 'captured') {
      return new Response(JSON.stringify({ verified: true, order_id: order.id, duplicate: true }), {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Retrieve and verify actual payment details from Razorpay API
    const rzpPayRes = await fetch(`https://api.razorpay.com/v1/payments/${razorpay_payment_id}`, {
      headers: { Authorization: `Basic ${btoa(`${rzpKeyId}:${rzpKeySecret}`)}` },
    });
    const rzpPayment = await rzpPayRes.json();
    if (
      !rzpPayRes.ok ||
      rzpPayment.status !== 'captured' ||
      rzpPayment.order_id !== razorpay_order_id ||
      Number(rzpPayment.amount) !== Number(order.total_paise) ||
      rzpPayment.currency !== 'INR'
    ) {
      return new Response(JSON.stringify({ error: 'Payment capture/amount/currency mismatch' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    if (paymentRow) {
      await supabase
        .from('payments')
        .update({
          status: 'captured',
          razorpay_payment_id,
          razorpay_signature,
        })
        .eq('id', paymentRow.id)
        .neq('status', 'captured');
    }

    await supabase
      .from('orders')
      .update({ payment_status: 'paid', status: 'confirmed' })
      .eq('id', order.id);

    return new Response(JSON.stringify({ verified: true, order_id: order.id }), {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: err.message || 'Verification failed' }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
