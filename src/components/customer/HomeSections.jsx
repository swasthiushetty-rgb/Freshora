import { useEffect, useMemo, useState } from 'react';
import { ChevronDown, Mail, ShoppingBag, Sparkles, Utensils } from 'lucide-react';
import { formatPaiseToINR } from '../../lib/formatting/formatters';
import {
  computeLineEstimatePaise,
  getEffectiveUnitPricePaise,
} from '../../lib/pricing/pricingHelpers';
import { fetchProductBySlug, subscribeNewsletter } from '../../services/catalogService';
import { useCart } from '../../features/cart/CartContext';
import { useToast } from '../ui/ToastContext';
import { Button } from '../ui/Primitives';
import { OptionGroupSelector } from './OptionGroupSelector';

export function ImageWithFallback({
  src,
  alt,
  className = '',
  eager = false,
  fallbackText = 'Freshora',
}) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-peach/45 dark:bg-slate-800/70 text-navy dark:text-slate-300 ${className}`}
      >
        <Utensils className="w-6 h-6 text-brand-green mb-1" aria-hidden="true" />
        <span className="text-[11px] font-bold">{fallbackText}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading={eager ? 'eager' : 'lazy'}
      onError={() => setFailed(true)}
      className={className}
    />
  );
}

export function StorefrontNutritionRings({ product }) {
  if (!product?.nutrition_verified || !product?.nutrition_info) return null;
  const info = product.nutrition_info;
  const rings = [
    { label: 'Calories', val: Number(info.calories || 0), max: 800, unit: 'kcal', color: '#F97316' },
    { label: 'Protein', val: Number(info.protein_g || 0), max: 50, unit: 'g', color: '#10B981' },
    { label: 'Carbs', val: Number(info.carbs_g || 0), max: 90, unit: 'g', color: '#E11D48' },
    { label: 'Fat', val: Number(info.fat_g || 0), max: 35, unit: 'g', color: '#F5B51B' },
  ];

  const radius = 32;
  const circ = 2 * Math.PI * radius;

  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
      {rings.map((r) => {
        const pct = Math.min(1, Math.max(0.06, r.val / r.max));
        const dash = pct * circ;
        return (
          <div
            key={r.label}
            className="store-glass rounded-3xl p-4 flex flex-col items-center text-center"
          >
            <div className="relative h-20 w-20">
              <svg viewBox="0 0 80 80" className="h-full w-full -rotate-90">
                <circle
                  cx="40"
                  cy="40"
                  r={radius}
                  fill="none"
                  stroke="currentColor"
                  className="text-beige dark:text-slate-700"
                  strokeWidth="7"
                />
                <circle
                  cx="40"
                  cy="40"
                  r={radius}
                  fill="none"
                  stroke={r.color}
                  strokeWidth="7"
                  strokeLinecap="round"
                  strokeDasharray={`${dash} ${circ - dash}`}
                />
              </svg>
              <div className="absolute inset-0 flex items-center justify-center">
                <span className="text-xs font-extrabold text-navy dark:text-white">
                  {r.val}
                  {r.unit === 'kcal' ? '' : r.unit}
                </span>
              </div>
            </div>
            <p className="mt-2 text-xs font-bold text-navy dark:text-white">{r.label}</p>
            <p className="text-[10px] text-muted dark:text-slate-400">
              {r.val} {r.unit}
            </p>
          </div>
        );
      })}
    </div>
  );
}

export function InlineByobBuilder({ productSlug, disabled = false }) {
  const { addItem } = useCart();
  const toast = useToast();
  const [product, setProduct] = useState(null);
  const [selectedOptionIds, setSelectedOptionIds] = useState([]);
  const [stepIdx, setStepIdx] = useState(0);
  const [adding, setAdding] = useState(false);

  useEffect(() => {
    if (!productSlug) return;
    let active = true;
    fetchProductBySlug(productSlug)
      .then((prod) => {
        if (!active || !prod) return;
        setProduct(prod);
        const defaults = [];
        (prod.product_option_group_links || []).forEach((link) => {
          const g = link.product_option_groups;
          if (!g?.is_active) return;
          const opts = (g.product_options || []).filter((o) => o.is_active && !o.is_sold_out);
          const def = opts.find((o) => o.is_default) || (g.is_required ? opts[0] : null);
          if (def) defaults.push(def.id);
        });
        setSelectedOptionIds(defaults);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [productSlug]);

  const groups = useMemo(() => {
    if (!product?.product_option_group_links) return [];
    return [...product.product_option_group_links]
      .sort((a, b) => (a.display_order || 0) - (b.display_order || 0))
      .map((l) => l.product_option_groups)
      .filter((g) => g && g.is_active);
  }, [product]);

  if (!product || groups.length === 0) return null;

  const activeGroup = groups[Math.min(stepIdx, groups.length - 1)];
  const allOptions = groups.flatMap((g) => g.product_options || []);
  const selectedOptions = allOptions.filter((o) => selectedOptionIds.includes(o.id));
  const totalPaise = computeLineEstimatePaise(
    getEffectiveUnitPricePaise(product),
    selectedOptions,
    1,
    groups
  );
  const progressPct = Math.round(((stepIdx + 1) / groups.length) * 100);

  const handleAdd = async () => {
    if (disabled) return;
    setAdding(true);
    try {
      await addItem({ productId: product.id, optionIds: selectedOptionIds, quantity: 1 });
      toast.success(`${product.name} added to cart!`);
    } catch (err) {
      toast.error(err.message || 'Could not add customized bowl.');
    } finally {
      setAdding(false);
    }
  };

  return (
    <div className="store-glass rounded-[32px] p-6 sm:p-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-orange-500/15 text-orange-600 dark:text-orange-300 px-3 py-1 text-xs font-extrabold">
            <Sparkles className="w-3.5 h-3.5" /> Interactive Bowl Builder
          </span>
          <h3 className="font-heading text-2xl sm:text-3xl font-extrabold text-navy dark:text-white mt-2">
            {product.name}
          </h3>
        </div>
        <div className="text-right">
          <p className="text-xs text-muted dark:text-slate-400">Live Bowl Total</p>
          <p className="font-heading text-2xl font-black text-navy dark:text-white">
            {formatPaiseToINR(totalPaise)}
          </p>
        </div>
      </div>

      {/* Stepper + Progress Bar */}
      <div className="space-y-2">
        <div className="flex flex-wrap gap-2">
          {groups.map((g, idx) => (
            <button
              key={g.id}
              type="button"
              onClick={() => setStepIdx(idx)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition-all ${
                idx === stepIdx
                  ? 'store-btn-grad'
                  : 'bg-white/70 dark:bg-slate-800 text-navy dark:text-slate-200 border border-beige dark:border-slate-700'
              }`}
            >
              {idx + 1}. {g.name}
            </button>
          ))}
        </div>
        <div className="h-2 rounded-full bg-beige dark:bg-slate-800 overflow-hidden">
          <div
            style={{ width: `${progressPct}%` }}
            className="h-full bg-gradient-to-r from-orange-500 to-emerald-500 transition-all duration-300"
          />
        </div>
      </div>

      <OptionGroupSelector
        groups={[activeGroup]}
        selectedOptionIds={selectedOptionIds}
        onChange={setSelectedOptionIds}
      />

      {product.nutrition_verified && product.nutrition_info && (
        <p className="text-xs text-muted dark:text-slate-400">
          Base nutrition: {product.nutrition_info.calories ?? '—'} kcal,{' '}
          {product.nutrition_info.protein_g ?? '—'}g protein (add-on option macros are not tracked
          separately).
        </p>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
        <div className="flex gap-2">
          <Button
            size="sm"
            variant="secondary"
            disabled={stepIdx === 0}
            onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
          >
            Previous
          </Button>
          {stepIdx < groups.length - 1 && (
            <Button
              size="sm"
              variant="secondary"
              onClick={() => setStepIdx((i) => Math.min(groups.length - 1, i + 1))}
            >
              Next Step
            </Button>
          )}
        </div>

        <button
          type="button"
          disabled={disabled || adding}
          onClick={handleAdd}
          className="inline-flex items-center gap-2 rounded-full store-btn-grad px-6 py-3 text-sm font-extrabold"
        >
          <ShoppingBag className="w-4 h-4" />
          {adding ? 'Adding...' : `Add Bowl • ${formatPaiseToINR(totalPaise)}`}
        </button>
      </div>
    </div>
  );
}

export function FaqAccordion({ faqs = [] }) {
  const [openId, setOpenId] = useState(null);

  if (!faqs || faqs.length === 0) {
    return (
      <div className="store-glass rounded-3xl p-6 text-center">
        <p className="text-sm font-bold text-navy dark:text-white">
          FAQ content not configured yet
        </p>
        <p className="text-xs text-muted dark:text-slate-400 mt-1">
          Published frequently asked questions from <code>homepage_faqs</code> will appear here.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {faqs.map((faq) => {
        const isOpen = openId === faq.id;
        return (
          <div key={faq.id} className="store-glass rounded-2xl overflow-hidden">
            <button
              type="button"
              aria-expanded={isOpen}
              onClick={() => setOpenId(isOpen ? null : faq.id)}
              className="w-full flex items-center justify-between gap-4 px-5 py-4 text-left font-bold text-sm text-navy dark:text-white"
            >
              <span>{faq.question}</span>
              <ChevronDown
                className={`w-4 h-4 shrink-0 transition-transform ${isOpen ? 'rotate-180' : ''}`}
              />
            </button>
            {isOpen && (
              <div className="px-5 pb-4 text-xs sm:text-sm text-body dark:text-slate-300 leading-relaxed">
                {faq.answer}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

export function NewsletterSection() {
  const [email, setEmail] = useState('');
  const [honeypot, setHoneypot] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [status, setStatus] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setStatus(null);
    if (!email.trim() || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim())) {
      setStatus({ ok: false, msg: 'Please enter a valid email address.' });
      return;
    }
    setSubmitting(true);
    try {
      const res = await subscribeNewsletter(email.trim(), honeypot);
      setStatus({ ok: true, msg: res?.message || 'Subscribed!' });
      setEmail('');
    } catch (err) {
      setStatus({ ok: false, msg: err.message || 'Unable to subscribe right now.' });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="store-glass rounded-[32px] p-6 sm:p-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
      <div className="max-w-lg space-y-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-brand-green dark:text-emerald-400">
          <Mail className="w-4 h-4" /> Freshora Updates
        </span>
        <h2 className="font-heading text-2xl sm:text-3xl font-extrabold text-navy dark:text-white">
          Seasonal Menu Drops &amp; Kitchen Notes
        </h2>
        <p className="text-xs sm:text-sm text-muted dark:text-slate-400">
          Get notified when new seasonal bowls and cold-pressed blends go live.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="w-full lg:max-w-md space-y-2">
        {/* Hidden honeypot against automated bots */}
        <input
          type="text"
          tabIndex={-1}
          autoComplete="off"
          value={honeypot}
          onChange={(e) => setHoneypot(e.target.value)}
          className="hidden"
          aria-hidden="true"
        />
        <div className="flex flex-col sm:flex-row gap-2.5">
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            aria-label="Email address for newsletter"
            className="flex-1 rounded-full border border-beige dark:border-slate-700 bg-white dark:bg-slate-900 px-4 py-3 text-sm text-navy dark:text-white outline-none focus:border-orange-500"
          />
          <button
            type="submit"
            disabled={submitting}
            className="rounded-full store-btn-grad px-6 py-3 text-sm font-extrabold shrink-0"
          >
            {submitting ? 'Joining...' : 'Subscribe'}
          </button>
        </div>
        {status && (
          <p
            role="status"
            className={`text-xs font-semibold ${
              status.ok ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
            }`}
          >
            {status.msg}
          </p>
        )}
      </form>
    </div>
  );
}
