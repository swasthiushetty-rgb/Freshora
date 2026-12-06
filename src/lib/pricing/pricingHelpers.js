export function isPromoActive(product, now = new Date()) {
  if (!product || product.promo_price_paise === null || product.promo_price_paise === undefined) {
    return false;
  }
  const ts = now instanceof Date ? now.getTime() : new Date(now).getTime();
  if (product.promo_starts_at && ts < new Date(product.promo_starts_at).getTime()) {
    return false;
  }
  if (product.promo_ends_at && ts > new Date(product.promo_ends_at).getTime()) {
    return false;
  }
  return product.promo_price_paise <= product.price_paise;
}

export function getEffectiveUnitPricePaise(product, now = new Date()) {
  if (!product) return 0;
  return isPromoActive(product, now) ? Number(product.promo_price_paise) : Number(product.price_paise || 0);
}

export function getDiscountPercent(referencePaise, effectivePaise) {
  if (!referencePaise || referencePaise <= effectivePaise || referencePaise <= 0) return 0;
  return Math.round(((referencePaise - effectivePaise) * 100) / referencePaise);
}

export function buildCustomizationKey(optionIds = []) {
  return [...new Set((optionIds || []).filter(Boolean).map(String))].sort().join('|');
}

export function computeGroupOptionsDeltaPaise(group, selectedGroupOptions = []) {
  const freeCount = Math.max(0, Number(group?.free_selections_count || 0));
  const sorted = [...(selectedGroupOptions || [])].sort(
    (a, b) =>
      (a.display_order || 0) - (b.display_order || 0) ||
      Number(a.price_delta_paise || 0) - Number(b.price_delta_paise || 0)
  );
  return sorted.reduce(
    (sum, opt, idx) => (idx < freeCount ? sum : sum + Number(opt?.price_delta_paise || 0)),
    0
  );
}

export function computeLineEstimatePaise(
  unitPricePaise,
  selectedOptions = [],
  quantity = 1,
  groups = null
) {
  let optionsDelta = 0;
  if (Array.isArray(groups) && groups.length > 0) {
    const selSet = new Set((selectedOptions || []).map((o) => o.id));
    optionsDelta = groups.reduce((acc, g) => {
      const grpOpts = (g.product_options || []).filter((o) => selSet.has(o.id));
      return acc + computeGroupOptionsDeltaPaise(g, grpOpts);
    }, 0);
  } else {
    optionsDelta = (selectedOptions || []).reduce(
      (sum, opt) => sum + Number(opt?.price_delta_paise || 0),
      0
    );
  }
  return (Number(unitPricePaise || 0) + optionsDelta) * Math.max(1, Number(quantity || 1));
}

export function isProductPurchasable(product, category = null) {
  if (!product) return { ok: false, reason: 'Product unavailable.' };
  if (product.status !== 'active') return { ok: false, reason: 'Unavailable.' };
  if (category && category.is_active === false) return { ok: false, reason: 'Category inactive.' };
  if (category && category.is_paused) return { ok: false, reason: 'Category temporarily paused.' };
  if (product.is_sold_out) return { ok: false, reason: 'Sold out.' };
  return { ok: true, reason: null };
}

export function isComboPurchasable(combo, categories = []) {
  if (!combo || !combo.is_active) return { ok: false, reason: 'Combo unavailable.' };
  const items = combo.meal_combo_items || [];
  if (items.length === 0) return { ok: false, reason: 'Combo incomplete.' };
  const catMap = {};
  (categories || []).forEach((c) => {
    catMap[c.id] = c;
  });
  for (const item of items) {
    const p = item.products;
    if (!p) return { ok: false, reason: 'Item unavailable.' };
    const check = isProductPurchasable(p, catMap[p.category_id] || null);
    if (!check.ok) return { ok: false, reason: `${p.name}: ${check.reason}` };
  }
  return { ok: true, reason: null };
}
