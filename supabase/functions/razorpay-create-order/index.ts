import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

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
      error: authErr,
    } = await supabase.auth.getUser(token);

    if (authErr || !user) {
      return new Response(JSON.stringify({ error: 'Invalid session' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const { order_id } = await req.json();
    if (!order_id) {
      return new Response(JSON.stringify({ error: 'order_id is required' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const { data: order, error: ordErr } = await supabase
      .from('orders')
      .select('id, order_number, user_id, total_paise, payment_status')
      .eq('id', order_id)
      .single();

    if (ordErr || !order || order.user_id !== user.id) {
      return new Response(JSON.stringify({ error: 'Order not found' }), {
        status: 404,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    if (order.payment_status === 'paid') {
      return new Response(JSON.stringify({ error: 'Order is already paid' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Idempotency: reuse existing pending Razorpay order for this internal order
    const { data: existingPending } = await supabase
      .from('payments')
      .select('razorpay_order_id, amount_paise, currency')
      .eq('order_id', order.id)
      .eq('method', 'razorpay')
      .eq('status', 'pending')
      .not('razorpay_order_id', 'is', null)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (existingPending?.razorpay_order_id && existingPending.amount_paise === order.total_paise) {
      return new Response(
        JSON.stringify({
          razorpay_order_id: existingPending.razorpay_order_id,
          order_number: order.order_number,
          amount_paise: order.total_paise,
          currency: existingPending.currency || 'INR',
          key_id: rzpKeyId,
        }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const rzpRes = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Basic ${btoa(`${rzpKeyId}:${rzpKeySecret}`)}`,
      },
      body: JSON.stringify({
        amount: order.total_paise,
        currency: 'INR',
        receipt: order.order_number,
        notes: { order_id: order.id, customer_id: user.id },
      }),
    });

    const rzpOrder = await rzpRes.json();
    if (!rzpRes.ok) {
      throw new Error(rzpOrder?.error?.description || 'Failed to create Razorpay order');
    }

    await supabase.from('payments').insert({
      order_id: order.id,
      amount_paise: order.total_paise,
      currency: 'INR',
      method: 'razorpay',
      status: 'pending',
      razorpay_order_id: rzpOrder.id,
    });

    return new Response(
      JSON.stringify({
        razorpay_order_id: rzpOrder.id,
        order_number: order.order_number,
        amount_paise: order.total_paise,
        currency: 'INR',
        key_id: rzpKeyId,
      }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (err) {
    return new Response(JSON.stringify({ error: err.message || 'Server error' }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
