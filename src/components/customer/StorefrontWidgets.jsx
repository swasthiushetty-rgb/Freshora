import { Link } from 'react-router-dom';
import { GitCompareArrows, Plus, Sparkles, X } from 'lucide-react';
import { formatPaiseToINR } from '../../lib/formatting/formatters';
import {
  getEffectiveUnitPricePaise,
  isComboPurchasable,
  isProductPurchasable,
} from '../../lib/pricing/pricingHelpers';
import { useCart } from '../../features/cart/CartContext';
import { useToast } from '../ui/ToastContext';
import { Button, Modal } from '../ui/Primitives';
import { AllergenNotice, DietaryBadge, PriceDisplay } from './ProductCard';

export function NutritionSummary({ product }) {
  if (!product?.nutrition_verified || !product?.nutrition_info) return null;
  const info = product.nutrition_info;
  const macros = [
    { label: 'Calories', val: info.calories, unit: 'kcal' },
    { label: 'Protein', val: info.protein_g, unit: 'g' },
    { label: 'Carbs', val: info.carbs_g, unit: 'g' },
    { label: 'Fat', val: info.fat_g, unit: 'g' },
    { label: 'Fibre', val: info.fibre_g, unit: 'g' },
  ].filter((m) => m.val !== null && m.val !== undefined && m.val !== '');

  if (macros.length === 0) return null;

  return (
    <div className="rounded-xl border border-beige bg-cream/60 p-3">
      <p className="text-[11px] font-bold uppercase tracking-wide text-navy mb-2">
        Verified Nutrition Facts {product.portion_size ? `(${product.portion_size})` : ''}
      </p>
      <div className="grid grid-cols-3 sm:grid-cols-5 gap-2 text-center">
        {macros.map((m) => (
          <div key={m.label} className="rounded-lg bg-white border border-beige px-2 py-1.5">
            <p className="text-[10px] font-semibold uppercase text-muted">{m.label}</p>
            <p className="text-xs font-extrabold text-navy mt-0.5">
              {m.val} {m.unit}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}

export function QuickViewModal({ product, category = null, onClose }) {
  const { addItem } = useCart();
  const toast = useToast();

  if (!product) return null;
  const primary =
    product.product_images?.find((i) => i.is_primary) || product.product_images?.[0] || null;
  const imgUrl = primary?.public_url || product.image_url || '';
  const { ok: purchasable, reason } = isProductPurchasable(product, category);
  const needsCustomize =
    product.is_customizable || (product.product_option_group_links?.length || 0) > 0;

  const handleQuickAdd = async () => {
    if (!purchasable) return;
    try {
      await addItem({ productId: product.id, optionIds: [], quantity: 1 });
      toast.success(`${product.name} added to cart.`);
      onClose();
    } catch (err) {
      toast.error(err.message || 'Unable to add product.');
    }
  };

  return (
    <Modal open={Boolean(product)} onClose={onClose} title={product.name} size="lg">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
        <div className="aspect-[4/3] rounded-2xl overflow-hidden bg-cream border border-beige">
          {imgUrl ? (
            <img
              src={imgUrl}
              alt={primary?.alt_text || product.name}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-sm font-bold text-muted">
              Freshly Prepared
            </div>
          )}
        </div>

        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <DietaryBadge type={product.dietary_type} />
            {product.portion_size && (
              <span className="text-xs font-semibold text-muted">{product.portion_size}</span>
            )}
          </div>

          <PriceDisplay product={product} size="lg" />

          {(product.short_description || product.description) && (
            <p className="text-sm text-body leading-relaxed">
              {product.short_description || product.description}
            </p>
          )}

          {product.ingredients?.length > 0 && (
            <p className="text-xs text-muted">
              <strong className="text-navy">Ingredients:</strong> {product.ingredients.join(', ')}
            </p>
          )}

          <AllergenNotice
            allergens={product.allergens}
            verified={product.allergen_verified}
            note={product.allergen_note}
          />

          <NutritionSummary product={product} />

          <div className="pt-2 flex flex-wrap gap-2">
            {!purchasable ? (
              <span className="rounded-full bg-status-error/10 px-4 py-2 text-xs font-bold text-status-error">
                {reason}
              </span>
            ) : needsCustomize ? (
              <Link
                to={`/product/${product.slug}`}
                onClick={onClose}
                className="inline-flex items-center justify-center rounded-full bg-navy px-5 py-2.5 text-sm font-bold text-white hover:bg-navy/90"
              >
                Customize &amp; Order
              </Link>
            ) : (
              <Button variant="accent" onClick={handleQuickAdd}>
                <Plus className="w-4 h-4" /> Add to Cart
              </Button>
            )}
            <Link
              to={`/product/${product.slug}`}
              onClick={onClose}
              className="inline-flex items-center justify-center rounded-full border border-beige bg-white px-4 py-2.5 text-sm font-bold text-navy hover:bg-cream"
            >
              Full Details
            </Link>
          </div>
        </div>
      </div>
    </Modal>
  );
}

export function ComboCard({ combo, categories = [] }) {
  const { addItem } = useCart();
  const toast = useToast();
  const { ok: purchasable, reason } = isComboPurchasable(combo, categories);

  const items = [...(combo.meal_combo_items || [])].sort(
    (a, b) => (a.display_order || 0) - (b.display_order || 0)
  );
  const separateSumPaise = items.reduce(
    (sum, it) => sum + getEffectiveUnitPricePaise(it.products) * (it.quantity || 1),
    0
  );
  const savings = separateSumPaise > combo.combo_price_paise ? separateSumPaise - combo.combo_price_paise : 0;

  const handleAddCombo = async () => {
    if (!purchasable) return;
    try {
      await addItem({ comboId: combo.id, quantity: 1 });
      toast.success(`${combo.name} added to cart.`);
    } catch (err) {
      toast.error(err.message || 'Could not add meal combo.');
    }
  };

  return (
    <article className="rounded-3xl border border-beige bg-white p-5 flex flex-col justify-between shadow-sm hover:shadow-md transition-shadow">
      <div>
        <div className="relative aspect-[16/9] rounded-2xl overflow-hidden bg-peach/40 mb-4">
          {combo.image_url ? (
            <img
              src={combo.image_url}
              alt={combo.name}
              loading="lazy"
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-sm font-bold text-navy">
              <Sparkles className="w-5 h-5 mr-2 text-brand-orange" /> Fresh Combo Bundle
            </div>
          )}
          {savings > 0 && (
            <span className="absolute top-3 left-3 rounded-full bg-yellow px-3 py-1 text-xs font-extrabold text-navy shadow-sm">
              Save {formatPaiseToINR(savings)}
            </span>
          )}
        </div>

        <h3 className="font-heading text-lg font-extrabold text-navy">{combo.name}</h3>
        {combo.description && <p className="text-xs text-muted mt-1">{combo.description}</p>}

        <ul className="mt-3 space-y-1 text-xs text-body">
          {items.map((it) => (
            <li key={it.product_id} className="flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-brand-green shrink-0" />
              <span>
                {it.quantity}× {it.products?.name || 'Menu Item'}
              </span>
            </li>
          ))}
        </ul>
      </div>

      <div className="mt-4 pt-3 border-t border-beige flex items-center justify-between gap-3">
        <div>
          <span className="font-heading text-lg font-extrabold text-navy">
            {formatPaiseToINR(combo.combo_price_paise)}
          </span>
          {savings > 0 && (
            <span className="ml-2 text-xs text-muted line-through">
              {formatPaiseToINR(separateSumPaise)}
            </span>
          )}
        </div>
        {purchasable ? (
          <Button size="sm" variant="accent" onClick={handleAddCombo}>
            <Plus className="w-4 h-4" /> Add Combo
          </Button>
        ) : (
          <span className="text-xs font-bold text-status-error">{reason || 'Unavailable'}</span>
        )}
      </div>
    </article>
  );
}

export function CompareModal({ products = [], open, onClose, onRemove }) {
  if (!open) return null;

  return (
    <Modal open={open} onClose={onClose} title="Compare Meal Details & Verified Nutrition" size="xl">
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm border-collapse">
          <thead>
            <tr className="border-b border-beige">
              <th className="py-2 pr-4 text-xs uppercase text-muted">Detail</th>
              {products.map((p) => (
                <th key={p.id} className="py-2 px-3 min-w-[160px]">
                  <div className="flex items-center justify-between gap-2">
                    <Link to={`/product/${p.slug}`} className="font-bold text-navy hover:underline">
                      {p.name}
                    </Link>
                    <button
                      type="button"
                      onClick={() => onRemove(p.id)}
                      aria-label={`Remove ${p.name} from compare`}
                      className="text-muted hover:text-status-error"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-beige/70 text-xs">
            <tr>
              <td className="py-2.5 pr-4 font-bold text-navy">Price</td>
              {products.map((p) => (
                <td key={p.id} className="py-2.5 px-3 font-extrabold text-navy">
                  {formatPaiseToINR(getEffectiveUnitPricePaise(p))}
                </td>
              ))}
            </tr>
            <tr>
              <td className="py-2.5 pr-4 font-bold text-navy">Dietary</td>
              {products.map((p) => (
                <td key={p.id} className="py-2.5 px-3">
                  <DietaryBadge type={p.dietary_type} />
                </td>
              ))}
            </tr>
            <tr>
              <td className="py-2.5 pr-4 font-bold text-navy">Portion Size</td>
              {products.map((p) => (
                <td key={p.id} className="py-2.5 px-3 text-body">
                  {p.portion_size || 'Not specified'}
                </td>
              ))}
            </tr>
            <tr>
              <td className="py-2.5 pr-4 font-bold text-navy">Verified Nutrition</td>
              {products.map((p) => (
                <td key={p.id} className="py-2.5 px-3 text-body">
                  {p.nutrition_verified && p.nutrition_info ? (
                    <span>
                      {p.nutrition_info.calories ?? '—'} kcal • P:{p.nutrition_info.protein_g ?? '—'}g
                      {p.nutrition_info.carbs_g != null ? ` • C:${p.nutrition_info.carbs_g}g` : ''}
                      {p.nutrition_info.fat_g != null ? ` • F:${p.nutrition_info.fat_g}g` : ''}
                      {p.nutrition_info.fibre_g != null ? ` • Fib:${p.nutrition_info.fibre_g}g` : ''}
                    </span>
                  ) : (
                    <span className="text-muted italic">Not verified</span>
                  )}
                </td>
              ))}
            </tr>
            <tr>
              <td className="py-2.5 pr-4 font-bold text-navy">Allergens</td>
              {products.map((p) => (
                <td key={p.id} className="py-2.5 px-3 text-body">
                  {p.allergen_verified
                    ? p.allergens?.length > 0
                      ? p.allergens.join(', ')
                      : 'None declared'
                    : 'Not yet verified'}
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
    </Modal>
  );
}

export function CompareTrayBar({ items = [], onOpen, onClear }) {
  if (items.length === 0) return null;
  return (
    <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 rounded-full bg-navy text-white px-5 py-2.5 shadow-xl flex items-center gap-3 text-xs">
      <GitCompareArrows className="w-4 h-4 text-yellow shrink-0" />
      <span className="font-bold">Comparing {items.length} / 3 meals</span>
      <Button size="sm" variant="accent" onClick={onOpen} disabled={items.length < 2}>
        Compare Now
      </Button>
      <button type="button" onClick={onClear} className="text-cream/80 hover:text-white underline">
        Clear
      </button>
    </div>
  );
}
