import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertTriangle, Check, Minus, Plus, RefreshCw, Tag, Trash2, UtensilsCrossed, X } from 'lucide-react';
import { supabase } from '../../lib/supabase/client';
import { fetchPublicOffers } from '../../services/catalogService';
import { useDocumentMeta } from '../../lib/seo/useDocumentMeta';
import { formatPaiseToINR } from '../../lib/formatting/formatters';
import { useCart } from './CartContext';
import { useCustomerAuth } from '../customer-auth/CustomerAuthContext';
import { useStorefrontConfig } from '../../components/customer/CustomerLayout';
import { Button, EmptyState, ErrorState, LoadingState } from '../../components/ui/Primitives';

const CART_STEPS = ['Cart', 'Offers and coupons', 'Delivery', 'Place order'];

export function CartPage() {
  useDocumentMeta({ title: 'Your Cart' });
  const navigate = useNavigate();
  const { config } = useStorefrontConfig();
  const { isAuthenticated } = useCustomerAuth();
  const [offers, setOffers] = useState([]);
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState(null);
  const [couponError, setCouponError] = useState(null);
  const [applyingCoupon, setApplyingCoupon] = useState(false);
  const [placeOrderHint, setPlaceOrderHint] = useState(null);

  useEffect(() => {
    let active = true;
    fetchPublicOffers()
      .then((list) => {
        if (active) setOffers(Array.isArray(list) ? list : []);
      })
      .catch(() => {
        if (active) setOffers([]);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleApplyCoupon = async (codeToApply) => {
    const trimmed = String(codeToApply || couponInput || '').trim().toUpperCase();
    if (!trimmed) {
      setCouponError('Please enter a coupon code to apply.');
      return;
    }
    setCouponError(null);
    setApplyingCoupon(true);
    try {
      const itemsPayload = lines.map((l) => ({
        product_id: l.product_id || null,
        combo_id: l.combo_id || null,
        option_ids: l.option_ids || [],
        quantity: l.quantity,
      }));
      const { data, error: rpcErr } = await supabase.rpc('validate_coupon_for_cart', {
        p_code: trimmed,
        p_items: itemsPayload,
      });
      if (rpcErr) throw rpcErr;
      if (!data?.valid) {
        setCouponError(data?.reason || 'This coupon cannot be applied to your current cart.');
        return;
      }
      setAppliedCoupon({
        code: data.code || trimmed,
        discount_paise: Number(data.discount_paise || 0),
      });
      try {
        window.localStorage.setItem('freshora_applied_coupon_v1', data.code || trimmed);
      } catch {
        // Ignore storage errors
      }
      setCouponInput('');
    } catch {
      setCouponError('Unable to validate coupon right now. Please try again.');
    } finally {
      setApplyingCoupon(false);
    }
  };

  const currentStepIdx = appliedCoupon ? 2 : 0;
  const {
    lines,
    subtotalPaise,
    hasUnavailableItems,
    loading,
    error,
    updateQuantity,
    removeItem,
    revalidateCart,
  } = useCart();

  const taxEnabled = Boolean(config?.tax_enabled);

  return (
    <div className="max-w-[1100px] mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="flex items-center justify-between gap-4 mb-6">
        <h1 className="font-heading text-3xl font-extrabold text-navy">Shopping Cart</h1>
        <Button variant="secondary" size="sm" onClick={revalidateCart} disabled={loading}>
          <RefreshCw className="w-4 h-4" aria-hidden="true" />
          Revalidate Prices
        </Button>
      </div>

      {/* 4-Step Checkout Progress Bar */}
      <nav aria-label="Checkout progress" className="rounded-2xl border border-beige bg-white px-4 py-3">
        <ol className="grid grid-cols-4 gap-2">
          {CART_STEPS.map((step, idx) => {
            const isCompleted = idx < currentStepIdx;
            const isCurrent = idx === currentStepIdx;
            return (
              <li
                key={step}
                aria-current={isCurrent ? 'step' : undefined}
                className="flex items-center gap-2 min-w-0"
              >
                <span
                  className={`h-6 w-6 rounded-full flex items-center justify-center text-xs font-extrabold shrink-0 ${
                    isCurrent
                      ? 'bg-[#F6A81C] text-[#12365C]'
                      : isCompleted
                        ? 'bg-[#12365C] text-white'
                        : 'bg-beige text-muted'
                  }`}
                >
                  {isCompleted ? <Check className="w-3.5 h-3.5" aria-hidden="true" /> : idx + 1}
                </span>
                <span
                  className={`text-xs font-bold truncate ${
                    isCurrent ? 'block text-[#12365C]' : 'hidden sm:block text-muted'
                  }`}
                >
                  {step}
                </span>
              </li>
            );
          })}
        </ol>
      </nav>

      {loading && <LoadingState message="Validating cart items and live pricing..." />}
      {!loading && error && <ErrorState message={error} onRetry={revalidateCart} />}

      {!loading && !error && lines.length === 0 && (
        <EmptyState
          title="Your cart is empty"
          description="Explore freshly prepared salads, bowls, wraps, soups, smoothies, and juices."
          action={
            <Link
              to="/menu"
              className="inline-flex rounded-full bg-yellow px-6 py-3 text-sm font-extrabold text-navy"
            >
              Browse Menu
            </Link>
          }
        />
      )}

      {!loading && !error && lines.length > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-8 space-y-4">
            {hasUnavailableItems && (
              <div
                role="alert"
                className="flex items-start gap-3 rounded-2xl border border-status-error/30 bg-status-error/5 p-4 text-sm text-navy"
              >
                <AlertTriangle className="w-5 h-5 text-status-error shrink-0 mt-0.5" />
                <p>
                  One or more items in your cart are unavailable or sold out. Remove them before
                  proceeding to checkout.
                </p>
              </div>
            )}

            {lines.map((line) => (
              <div
                key={`${line.combo_id || line.product_id}-${line.customization_key}`}
                className={`rounded-2xl border bg-white p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                  line.is_available ? 'border-beige' : 'border-status-error/40 bg-status-error/5'
                }`}
              >
                <div className="flex items-start gap-4 min-w-0">
                  {line.image_url ? (
                    <img
                      src={line.image_url}
                      alt={line.name}
                      className="h-20 w-20 rounded-xl object-cover border border-beige shrink-0"
                    />
                  ) : (
                    <div className="h-20 w-20 rounded-xl bg-peach/50 flex items-center justify-center text-[#12365C] shrink-0">
                      <UtensilsCrossed className="w-6 h-6 opacity-60" aria-hidden="true" />
                    </div>
                  )}
                  <div className="min-w-0">
                    {line.combo_id ? (
                      <p className="font-heading text-base font-extrabold text-navy">
                        {line.name}{' '}
                        <span className="ml-1.5 rounded-full bg-yellow-pale px-2 py-0.5 text-[11px] font-bold text-navy">
                          Combo
                        </span>
                      </p>
                    ) : (
                      <Link
                        to={`/product/${line.slug}`}
                        className="font-heading text-base font-extrabold text-navy hover:underline"
                      >
                        {line.name}
                      </Link>
                    )}
                    {line.combo_items_snapshot?.length > 0 && (
                      <p className="text-xs text-muted mt-0.5">
                        Includes:{' '}
                        {line.combo_items_snapshot
                          .map((ci) => `${ci.quantity}× ${ci.name}`)
                          .join(', ')}
                      </p>
                    )}
                    {line.options_snapshot?.length > 0 && (
                      <ul className="mt-1 space-y-0.5 text-xs text-muted">
                        {line.options_snapshot.map((o, idx) => (
                          <li key={idx}>
                            {o.group_name}: <strong>{o.option_name}</strong>
                            {o.price_delta_paise > 0
                              ? ` (+${formatPaiseToINR(o.price_delta_paise)})`
                              : ''}
                          </li>
                        ))}
                      </ul>
                    )}
                    {!line.is_available && (
                      <p className="mt-1 text-xs font-bold text-status-error">
                        {line.unavailable_reason || 'Currently unavailable'}
                      </p>
                    )}
                    <p className="mt-1 text-xs text-muted">
                      Unit: {formatPaiseToINR(Number(line.unit_price_paise || 0) + Number(line.options_price_paise || 0))}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0">
                  <div className="inline-flex items-center rounded-full border border-beige bg-cream">
                    <button
                      type="button"
                      aria-label={`Decrease quantity for ${line.name}`}
                      onClick={() =>
                        updateQuantity(
                          line.combo_id || line.product_id,
                          line.customization_key,
                          line.quantity - 1
                        )
                      }
                      className="p-2 text-navy"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="px-3 text-sm font-bold text-navy">{line.quantity}</span>
                    <button
                      type="button"
                      aria-label={`Increase quantity for ${line.name}`}
                      onClick={() =>
                        updateQuantity(
                          line.combo_id || line.product_id,
                          line.customization_key,
                          line.quantity + 1
                        )
                      }
                      className="p-2 text-navy"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <p className="font-heading font-extrabold text-navy min-w-[78px] text-right">
                    {formatPaiseToINR(line.line_total_paise)}
                  </p>

                  <button
                    type="button"
                    aria-label={`Remove ${line.name}`}
                    onClick={() =>
                      removeItem(line.combo_id || line.product_id, line.customization_key)
                    }
                    className="p-2 text-muted hover:text-status-error"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}

            {/* Offers for your cart */}
            <section className="rounded-3xl border border-beige bg-white p-6 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-heading text-lg font-extrabold text-[#12365C] inline-flex items-center gap-2">
                  <Tag className="w-4 h-4 text-[#F6A81C]" aria-hidden="true" />
                  Offers for your cart
                </h2>
                {appliedCoupon && (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-xs font-bold text-emerald-700">
                    {appliedCoupon.code} (-{formatPaiseToINR(appliedCoupon.discount_paise)})
                    <button
                      type="button"
                      onClick={() => {
                        setAppliedCoupon(null);
                        try {
                          window.localStorage.removeItem('freshora_applied_coupon_v1');
                        } catch {
                          // Ignore storage errors
                        }
                      }}
                      aria-label="Remove coupon"
                      className="hover:text-rose-600"
                    >
                      <X className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </span>
                )}
              </div>

              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={couponInput}
                  onChange={(e) => {
                    setCouponInput(e.target.value);
                    setCouponError(null);
                  }}
                  placeholder="Have a coupon code?"
                  aria-label="Have a coupon code?"
                  className="flex-1 rounded-xl border border-beige bg-cream/50 px-3.5 py-2 text-sm text-[#12365C] placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-[#F6A81C]"
                />
                <Button
                  type="button"
                  variant="secondary"
                  disabled={applyingCoupon}
                  onClick={() => handleApplyCoupon(couponInput)}
                >
                  {applyingCoupon ? 'Applying...' : 'Apply'}
                </Button>
              </div>
              {couponError && (
                <p role="alert" className="text-xs font-semibold text-rose-600">
                  {couponError}
                </p>
              )}

              {offers.length === 0 ? (
                <p className="text-xs text-muted">
                  No offers available right now. Check the{' '}
                  <Link to="/offers" className="font-bold text-[#12365C] underline">
                    Offers page
                  </Link>
                  .
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {offers.map((offer) => {
                    const minPaise = Number(offer.min_order_paise || 0);
                    const eligible = subtotalPaise >= minPaise;
                    const missingPaise = Math.max(0, minPaise - subtotalPaise);
                    return (
                      <div
                        key={offer.id || offer.code}
                        className={`rounded-2xl border p-3.5 flex items-center justify-between gap-3 ${
                          eligible
                            ? 'border-beige bg-cream/40'
                            : 'border-beige/60 bg-slate-50 opacity-65'
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-extrabold text-[#12365C] truncate">
                            {offer.code || offer.title}
                          </p>
                          <p className="text-[11px] text-muted truncate">
                            {eligible
                              ? offer.description ||
                                (minPaise > 0
                                  ? `Min. order ${formatPaiseToINR(minPaise)}`
                                  : 'Eligible for your cart')
                              : `Add ${formatPaiseToINR(missingPaise)} more to unlock`}
                          </p>
                        </div>
                        <button
                          type="button"
                          disabled={!eligible || applyingCoupon}
                          onClick={() => handleApplyCoupon(offer.code)}
                          className="shrink-0 rounded-full bg-[#F6A81C]/20 px-3 py-1 text-xs font-extrabold text-[#B47106] hover:bg-[#F6A81C]/35 disabled:opacity-50"
                        >
                          Apply
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </div>

          <aside className="lg:col-span-4">
            <div className="rounded-3xl border border-beige bg-white p-6 space-y-4 sticky top-24">
              <h2 className="font-heading text-xl font-extrabold text-navy">Cart Summary</h2>
              <div className="space-y-2 text-sm border-b border-beige pb-4">
                <div className="flex justify-between">
                  <span className="text-muted">Verified Item Subtotal</span>
                  <span className="font-bold text-navy">{formatPaiseToINR(subtotalPaise)}</span>
                </div>
                {appliedCoupon?.discount_paise > 0 && (
                  <div className="flex justify-between text-emerald-700 font-semibold">
                    <span>Coupon discount ({appliedCoupon.code})</span>
                    <span>-{formatPaiseToINR(appliedCoupon.discount_paise)}</span>
                  </div>
                )}
                <div className="flex justify-between text-xs text-muted">
                  <span>Delivery Charges</span>
                  <span>Calculated at checkout</span>
                </div>
                {!taxEnabled && (
                  <p className="text-xs text-muted">
                    Tax calculation is currently unconfigured/disabled until business GST rules are
                    finalized.
                  </p>
                )}
                <div className="flex justify-between pt-2 border-t border-beige text-base">
                  <span className="font-bold text-[#12365C]">Total</span>
                  <span className="font-extrabold text-[#12365C]">
                    {formatPaiseToINR(
                      Math.max(0, subtotalPaise - Number(appliedCoupon?.discount_paise || 0))
                    )}
                  </span>
                </div>
              </div>

              {placeOrderHint && (
                <p role="alert" className="text-xs font-semibold text-rose-600">
                  {placeOrderHint}
                </p>
              )}

              <button
                type="button"
                onClick={() => {
                  setPlaceOrderHint(null);
                  if (hasUnavailableItems) {
                    setPlaceOrderHint('Please remove unavailable items before placing your order.');
                    return;
                  }
                  if (!isAuthenticated) {
                    navigate('/login?redirect=/checkout&reason=order');
                    return;
                  }
                  navigate(
                    appliedCoupon?.code
                      ? `/checkout?coupon=${encodeURIComponent(appliedCoupon.code)}`
                      : '/checkout'
                  );
                }}
                className="w-full text-center rounded-full bg-[#F6A81C] py-3 text-sm font-extrabold text-[#12365C] hover:bg-[#F6A81C]/90 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#12365C]"
              >
                Place order
              </button>
              <Link
                to="/menu"
                className="block text-center text-xs font-bold text-[#12365C] hover:underline"
              >
                Continue Shopping
              </Link>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
