import { describe, expect, it } from 'vitest';
import {
  formatPaiseToINR,
  paiseToRupeesInput,
  rupeesInputToPaise,
  slugify,
} from '../formatting/formatters';
import {
  getAllowedNextOrderStatuses,
  isLegalOrderTransition,
  validateCoupon,
  validateProductPricing,
} from '../validation/validators';
import { hasAnyPermission, hasPermission, PERMISSIONS } from '../permissions/permissions';

describe('Money and slug formatting', () => {
  it('converts rupees input to integer paise and formats INR cleanly', () => {
    expect(rupeesInputToPaise('199.50')).toBe(19950);
    expect(rupeesInputToPaise('-10')).toBeNull();
    expect(paiseToRupeesInput(19950)).toBe('199.50');
    expect(formatPaiseToINR(19900)).toContain('199.00');
    expect(formatPaiseToINR(null)).toBe('—');
  });

  it('generates clean URL slugs', () => {
    expect(slugify('Build Your Own Bowl!')).toBe('build-your-own-bowl');
  });
});

describe('Pricing, coupon, and order state validation', () => {
  it('rejects MRP lower than selling price', () => {
    const errors = validateProductPricing({
      pricePaise: 25000,
      mrpPaise: 20000,
      promoPricePaise: null,
    });
    expect(errors.mrp).toBeTruthy();
  });

  it('validates percentage coupon bounds', () => {
    expect(
      validateCoupon({ code: 'FRESH15', discountType: 'percentage', discountValue: 15 })
    ).toEqual({});
    expect(
      validateCoupon({ code: 'BAD', discountType: 'percentage', discountValue: 120 }).discountValue
    ).toBeTruthy();
  });

  it('enforces legal order status transitions', () => {
    expect(isLegalOrderTransition('pending', 'accepted')).toBe(true);
    expect(isLegalOrderTransition('pending', 'delivered')).toBe(false);
    expect(getAllowedNextOrderStatuses('delivered')).toEqual([]);
  });
});

describe('Permission helper checks', () => {
  it('denies inactive accounts and grants owner full access', () => {
    expect(
      hasPermission({ is_active: false, roles: ['owner'], permissions: [] }, PERMISSIONS.PRODUCTS_MANAGE)
    ).toBe(false);
    expect(
      hasPermission({ is_active: true, roles: ['owner'], permissions: [] }, PERMISSIONS.PRODUCTS_MANAGE)
    ).toBe(true);
    expect(
      hasAnyPermission(
        { is_active: true, roles: ['inventory_manager'], permissions: [PERMISSIONS.INVENTORY_ADJUST] },
        [PERMISSIONS.ORDERS_MANAGE, PERMISSIONS.INVENTORY_ADJUST]
      )
    ).toBe(true);
  });
});
