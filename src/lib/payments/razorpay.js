import { supabase } from '../supabase/client';

const CHECKOUT_SRC = 'https://checkout.razorpay.com/v1/checkout.js';

function loadRazorpayScript() {
  return new Promise((resolve, reject) => {
    if (window.Razorpay) return resolve(true);
    const existing = document.querySelector(`script[src="${CHECKOUT_SRC}"]`);
    if (existing) {
      existing.addEventListener('load', () => resolve(true));
      existing.addEventListener('error', () => reject(new Error('Unable to load Razorpay.')));
      return;
    }
    const script = document.createElement('script');
    script.src = CHECKOUT_SRC;
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => reject(new Error('Unable to load Razorpay. Check your internet.'));
    document.body.appendChild(script);
  });
}

/**
 * Opens Razorpay for an existing order.
 * Resolves { paid: true } on success, { paid: false, dismissed: true } if closed.
 */
async function extractInvokeError(err, data, fallback) {
  if (data?.error) return data.error;
  if (err?.context && typeof err.context.json === 'function') {
    try {
      const body = await err.context.json();
      if (body?.error) return body.error;
    } catch {
      // Ignore non-JSON body
    }
  }
  return err?.message || fallback;
}

export async function payOrderWithRazorpay({ orderId, customer }) {
  await loadRazorpayScript();

  const { data: created, error: createErr } = await supabase.functions.invoke(
    'razorpay-create-order',
    { body: { order_id: orderId } }
  );
  if (createErr || created?.error) {
    const msg = await extractInvokeError(createErr, created, 'Could not start online payment.');
    console.error('[Razorpay] create-order failed:', msg, createErr?.context?.status);
    throw new Error(msg);
  }

  return new Promise((resolve, reject) => {
    const rzp = new window.Razorpay({
      key: created.key_id,
      amount: created.amount_paise ?? created.amount,
      currency: created.currency,
      name: 'Freshora',
      description: `Order ${created.order_number || orderId}`,
      order_id: created.razorpay_order_id,
      prefill: {
        name: customer?.name || '',
        email: customer?.email || '',
        contact: customer?.phone || '',
      },
      theme: { color: '#142D4B' },
      config: {
        display: {
          blocks: {
            upi: {
              name: 'UPI (Google Pay, PhonePe, Paytm, QR)',
              instruments: [{ method: 'upi' }],
            },
          },
          sequence: ['block.upi'],
          preferences: { show_default_blocks: true },
        },
      },
      handler: async (response) => {
        try {
          const { data: verified, error: verifyErr } = await supabase.functions.invoke(
            'razorpay-verify-payment',
            {
              body: {
                order_id: orderId,
                razorpay_order_id: response.razorpay_order_id,
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_signature: response.razorpay_signature,
              },
            }
          );
          if (verifyErr || verified?.error) {
            const msg = await extractInvokeError(
              verifyErr,
              verified,
              'Payment verification failed.'
            );
            console.error('[Razorpay] verify-payment failed:', msg, verifyErr?.context?.status);
            throw new Error(msg);
          }
          resolve({ paid: true, paymentId: response.razorpay_payment_id });
        } catch (err) {
          reject(err);
        }
      },
      modal: { ondismiss: () => resolve({ paid: false, dismissed: true }) },
    });
    rzp.on('payment.failed', (resp) => {
      reject(new Error(resp?.error?.description || 'Payment failed. Please try again.'));
    });
    rzp.open();
  });
}