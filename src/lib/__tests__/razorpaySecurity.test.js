import { describe, expect, it } from 'vitest';

function timingSafeEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const enc = new TextEncoder();
  const bufA = enc.encode(a);
  const bufB = enc.encode(b);
  if (bufA.length !== bufB.length) return false;
  let diff = 0;
  for (let i = 0; i < bufA.length; i += 1) {
    diff |= bufA[i] ^ bufB[i];
  }
  return diff === 0;
}

function isValidCapturedPayment({ rzpPayment, expectedOrderId, expectedAmountPaise }) {
  return Boolean(
    rzpPayment &&
      rzpPayment.status === 'captured' &&
      rzpPayment.order_id === expectedOrderId &&
      Number(rzpPayment.amount) === Number(expectedAmountPaise) &&
      rzpPayment.currency === 'INR'
  );
}

describe('Step 9A Razorpay Security Helpers', () => {
  it('verifies matching signatures in constant time and rejects mismatches', () => {
    expect(timingSafeEqual('abc123', 'abc123')).toBe(true);
    expect(timingSafeEqual('abc123', 'abc124')).toBe(false);
    expect(timingSafeEqual('abc123', 'abc12')).toBe(false);
    expect(timingSafeEqual(null, 'abc')).toBe(false);
  });

  it('rejects uncaptured, wrong-amount, wrong-currency, or wrong-order payments', () => {
    const base = {
      status: 'captured',
      order_id: 'order_Rzp123',
      amount: 49900,
      currency: 'INR',
    };
    expect(
      isValidCapturedPayment({
        rzpPayment: base,
        expectedOrderId: 'order_Rzp123',
        expectedAmountPaise: 49900,
      })
    ).toBe(true);
    expect(
      isValidCapturedPayment({
        rzpPayment: { ...base, status: 'created' },
        expectedOrderId: 'order_Rzp123',
        expectedAmountPaise: 49900,
      })
    ).toBe(false);
    expect(
      isValidCapturedPayment({
        rzpPayment: { ...base, amount: 100 },
        expectedOrderId: 'order_Rzp123',
        expectedAmountPaise: 49900,
      })
    ).toBe(false);
    expect(
      isValidCapturedPayment({
        rzpPayment: { ...base, currency: 'USD' },
        expectedOrderId: 'order_Rzp123',
        expectedAmountPaise: 49900,
      })
    ).toBe(false);
    expect(
      isValidCapturedPayment({
        rzpPayment: { ...base, order_id: 'order_Other' },
        expectedOrderId: 'order_Rzp123',
        expectedAmountPaise: 49900,
      })
    ).toBe(false);
  });
});
