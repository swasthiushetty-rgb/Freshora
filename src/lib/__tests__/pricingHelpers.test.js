import { describe, expect, it } from 'vitest';
import {
  buildCustomizationKey,
  computeGroupOptionsDeltaPaise,
  computeLineEstimatePaise,
  getDiscountPercent,
  getEffectiveUnitPricePaise,
  isComboPurchasable,
  isProductPurchasable,
  isPromoActive,
} from '../pricing/pricingHelpers';

describe('Phase 2 pricing & customization helpers', () => {
  it('respects promo start and end windows strictly', () => {
    const now = new Date('2026-12-04T10:00:00Z');
    const activePromo = {
      price_paise: 25000,
      promo_price_paise: 19900,
      promo_starts_at: '2026-12-01T00:00:00Z',
      promo_ends_at: '2026-12-10T00:00:00Z',
    };
    const expiredPromo = {
      ...activePromo,
      promo_ends_at: '2026-12-02T00:00:00Z',
    };

    expect(isPromoActive(activePromo, now)).toBe(true);
    expect(getEffectiveUnitPricePaise(activePromo, now)).toBe(19900);
    expect(isPromoActive(expiredPromo, now)).toBe(false);
    expect(getEffectiveUnitPricePaise(expiredPromo, now)).toBe(25000);
    expect(getDiscountPercent(25000, 19900)).toBe(20);
  });

  it('builds deterministic customization keys regardless of option selection order', () => {
    expect(buildCustomizationKey(['opt-b', 'opt-a', 'opt-b'])).toBe('opt-a|opt-b');
    expect(buildCustomizationKey([])).toBe('');
  });

  it('computes integer paise line estimates with option deltas', () => {
    expect(
      computeLineEstimatePaise(18000, [{ price_delta_paise: 4000 }, { price_delta_paise: 2500 }], 2)
    ).toBe(49000);
  });

  it('blocks sold-out, draft/archived, or paused category products', () => {
    expect(
      isProductPurchasable({ status: 'active', is_sold_out: false }, { is_active: true, is_paused: false }).ok
    ).toBe(true);
    expect(
      isProductPurchasable({ status: 'active', is_sold_out: true }, { is_active: true, is_paused: false }).ok
    ).toBe(false);
    expect(
      isProductPurchasable({ status: 'draft', is_sold_out: false }, { is_active: true, is_paused: false }).ok
    ).toBe(false);
    expect(
      isProductPurchasable({ status: 'active', is_sold_out: false }, { is_active: true, is_paused: true }).ok
    ).toBe(false);
  });

  it('applies free_selections_count allowance cleanly before charging add-on deltas', () => {
    const toppingsGroup = {
      id: 'grp-toppings',
      free_selections_count: 2,
      product_options: [
        { id: 't1', display_order: 1, price_delta_paise: 2500 },
        { id: 't2', display_order: 2, price_delta_paise: 3000 },
        { id: 't3', display_order: 3, price_delta_paise: 4000 },
      ],
    };

    const selected = toppingsGroup.product_options;
    expect(computeGroupOptionsDeltaPaise(toppingsGroup, selected)).toBe(4000);
    expect(computeLineEstimatePaise(20000, selected, 2, [toppingsGroup])).toBe(48000);
  });

  it('validates meal combo purchasability against child products and categories', () => {
    const categories = [
      { id: 'c1', is_active: true, is_paused: false },
      { id: 'c2', is_active: true, is_paused: true },
    ];
    const healthyCombo = {
      is_active: true,
      meal_combo_items: [
        { products: { id: 'p1', name: 'Salad', category_id: 'c1', status: 'active', is_sold_out: false } },
      ],
    };
    const pausedCombo = {
      is_active: true,
      meal_combo_items: [
        { products: { id: 'p2', name: 'Juice', category_id: 'c2', status: 'active', is_sold_out: false } },
      ],
    };
    const soldOutCombo = {
      is_active: true,
      meal_combo_items: [
        { products: { id: 'p3', name: 'Bowl', category_id: 'c1', status: 'active', is_sold_out: true } },
      ],
    };

    expect(isComboPurchasable(healthyCombo, categories).ok).toBe(true);
    expect(isComboPurchasable(pausedCombo, categories).ok).toBe(false);
    expect(isComboPurchasable(soldOutCombo, categories).ok).toBe(false);
  });
});
