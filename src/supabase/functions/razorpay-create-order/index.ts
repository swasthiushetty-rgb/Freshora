import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { corsHeaders, json } from './cors.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  try {
    const keyId = Deno.env.get('RAZORPAY_KEY_ID');
    const keySecret = Deno.env.get('RAZORPAY_KEY_SECRET');
    if (!keyId || !keySecret) return json({ error: 'Online payment is not configured.' }, 500);

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const authHeader = req.headers.get('Authorization') ?? '';

    // Who is calling?
    const userClient = createClient(supabaseUrl, Deno.env.get('SUPABASE_ANON_KEY')!, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: userData, error: userErr } = await userClient.auth.getUser();
    if (userErr || !userData?.user) return json({ error: 'Please sign in.' }, 401);

    const { order_id } = await req.json();
    if (!order_id) return json({ error: 'order_id is required.' }, 400);

    const admin = createClient(supabaseUrl, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);

    const { data: order, error: orderErr } = await admin
      .from('orders')
      .select('id, user_id, order_number, total_paise, payment_status')
      .eq('id', order_id)
      .maybeSingle();

    if (orderErr || !order || order.user_id !== userData.user.id) {
      return json({ error: 'Order not found.' }, 404);
    }
    if (!['unpaid', 'pending', 'failed', 'cod_pending'].includes(order.payment_status)) {
      return json({ error: 'This order is already paid.' }, 400);
    }
    if (!order.total_paise || order.total_paise < 100) {
      return json({ error: 'Order total is too low for online payment.' }, 400);
    }

    // Amount always comes from the database, never from the browser.
    const rpRes = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Basic ' + btoa(`${keyId}:${keySecret}`),
      },
      body: JSON.stringify({
        amount: order.total_paise,
        currency: 'INR',
        receipt: order.order_number,
        notes: { order_id: order.id, order_number: order.order_number },
      }),
    });
    const rpOrder = await rpRes.json();
    if (!rpRes.ok) {
      console.error('Razorpay order error', rpOrder);
      return json({ error: rpOrder?.error?.description || 'Could not start online payment.' }, 502);
    }

    await admin.from('payments').insert({
      order_id: order.id,
      method: 'online',
      gateway: 'razorpay',
      gateway_order_id: rpOrder.id,
      amount_paise: order.total_paise,
      currency: 'INR',
      status: 'created',
    });
    await admin
      .from('orders')
      .update({ payment_method: 'online', payment_status: 'pending' })
      .eq('id', order.id);

    return json({
      key_id: keyId,
      razorpay_order_id: rpOrder.id,
      amount: order.total_paise,
      currency: 'INR',
      order_number: order.order_number,
    });
  } catch (err) {
    console.error(err);
    return json({ error: 'Unexpected error starting payment.' }, 500);
  }
});