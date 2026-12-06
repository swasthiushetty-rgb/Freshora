import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, GitCompareArrows, Heart, Plus, SlidersHorizontal } from 'lucide-react';
import { formatPaiseToINR } from '../../lib/formatting/formatters';
import {
  getDiscountPercent,
  getEffectiveUnitPricePaise,
  isProductPurchasable,
  isPromoActive,
} from '../../lib/pricing/pricingHelpers';
import { useWishlist } from '../../features/wishlist/WishlistContext';
import { useCart } from '../../features/cart/CartContext';
import { useCustomerAuth } from '../../features/customer-auth/CustomerAuthContext';
import { useToast } from '../ui/ToastContext';

function PhotoPlaceholder({ className = '' }) {
  return (
    <div className={`hp-photo-fallback ${className}`} role="img" aria-label="Photo coming soon">
      <img src="/freshora-logo.png" alt="" />
      <span>Photo coming soon</span>
    </div>
  );
}

export function DietaryBadge({ type }) {
  if (!type) return null;

  const isNonVeg = type === 'non_veg';

  const label =
    type === 'non_veg'
      ? 'Non-Veg'
      : type === 'vegan'
        ? 'Vegan'
        : type === 'egg'
          ? 'Egg'
          : 'Veg';

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-bold ${
        isNonVeg
          ? 'border-status-error/40 bg-status-error/5 text-status-error'
          : 'border-brand-green/40 bg-brand-green/5 text-brand-green'
      }`}
    >
      <span
        className={`h-2 w-2 rounded-full ${
          isNonVeg ? 'bg-status-error' : 'bg-brand-green'
        }`}
        aria-hidden="true"
      />
      {label}
    </span>
  );
}

export function PriceDisplay({ product, size = 'md' }) {
  const effective = getEffectiveUnitPricePaise(product);
  const promo = isPromoActive(product);

  const strike = promo
    ? product.price_paise
    : product.mrp_paise > effective
      ? product.mrp_paise
      : null;

  const pct = strike ? getDiscountPercent(strike, effective) : 0;

  return (
    <div className="flex flex-wrap items-baseline gap-2">
      <span
        className={`font-heading font-extrabold text-navy ${
          size === 'lg' ? 'text-2xl' : 'text-base'
        }`}
      >
        {formatPaiseToINR(effective)}
      </span>

      {strike && (
        <span className="text-xs text-muted line-through">
          {formatPaiseToINR(strike)}
        </span>
      )}

      {pct > 0 && (
        <span className="rounded-full bg-yellow-pale px-2 py-0.5 text-[11px] font-bold text-navy">
          {pct}% OFF
        </span>
      )}
    </div>
  );
}

export function AllergenNotice({ allergens = [], verified = false, note = '' }) {
  if (!verified && (!allergens || allergens.length === 0)) {
    return (
      <div className="rounded-xl border border-yellow/50 bg-yellow-pale/50 px-3 py-2 text-xs text-navy">
        <strong>Allergen Notice:</strong> Allergen information has not yet been verified for this
        item. Contact support before ordering if you have severe food allergies.
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-beige bg-cream/80 px-3 py-2 text-xs text-body space-y-0.5">
      <p>
        <strong className="text-navy">Verified Allergens:</strong>{' '}
        {allergens && allergens.length > 0 ? allergens.join(', ') : 'None declared'}
      </p>
      {note && <p className="text-[11px] text-muted">{note}</p>}
    </div>
  );
}

export function ProductCard({
  product,
  category = null,
  variant = 'tile',
  onQuickView = null,
  isCompared = false,
  onToggleCompare = null,
}) {
  const { isWishlisted, toggleWishlist } = useWishlist();
  const { addItem } = useCart();
  const { isAuthenticated } = useCustomerAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const [imageFailed, setImageFailed] = useState(false);

  // Select the primary image first.
  const primaryImage =
    product.product_images?.find((image) => image.is_primary) ||
    product.product_images?.[0] ||
    null;

  // Use the product table image_url if no uploaded primary image exists.
  const imageUrl =
    primaryImage?.public_url ||
    product.image_url ||
    '';

  const imageAlt =
    primaryImage?.alt_text ||
    product.name ||
    'Freshora product';

  const { ok: purchasable, reason } = isProductPurchasable(
    product,
    category
  );

  const saved = isWishlisted(product.id);

  const needsCustomize =
    product.is_customizable ||
    (product.product_option_group_links?.length || 0) > 0;

  const handleQuickAdd = async () => {
    if (!purchasable) return;

    try {
      await addItem({
        productId: product.id,
        optionIds: [],
        quantity: 1,
      });

      if (!isAuthenticated) {
        toast.info('Please sign in to continue with your order.');
        navigate('/login?redirect=/cart&reason=order');
        return;
      }

      toast.success(`${product.name} added to cart.`);
    } catch (err) {
      toast.error(err.message || 'Could not add item to cart.');
    }
  };

  const handleWishlist = async () => {
    try {
      const added = await toggleWishlist(product.id);

      toast.info(
        added
          ? `${product.name} saved to wishlist.`
          : `${product.name} removed from wishlist.`
      );
    } catch (err) {
      toast.error(err.message || 'Could not update wishlist.');
    }
  };

  // ROW PRODUCT CARD
  if (variant === 'row') {
    return (
      <article className="flex items-center gap-4 rounded-2xl border border-beige bg-white p-3.5 hover:shadow-md transition-shadow">
        <Link
          to={`/product/${product.slug}`}
          className="shrink-0"
        >
          {imageUrl && !imageFailed ? (
            <img
              src={imageUrl}
              alt={imageAlt}
              loading="lazy"
              onError={() => setImageFailed(true)}
              className="h-20 w-20 rounded-xl object-cover bg-cream"
            />
          ) : (
            <PhotoPlaceholder className="h-20 w-20 rounded-xl hp-photo-fallback--sm" />
          )}
        </Link>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <DietaryBadge type={product.dietary_type} />

            {!purchasable && (
              <span className="rounded-full bg-status-error/10 px-2 py-0.5 text-[11px] font-bold text-status-error">
                {reason}
              </span>
            )}
          </div>

          <Link
            to={`/product/${product.slug}`}
            className="font-heading font-bold text-navy hover:underline line-clamp-1"
          >
            {product.name}
          </Link>

          <p className="text-xs text-muted line-clamp-1 mt-0.5">
            {product.short_description ||
              product.portion_size ||
              'Freshly prepared to order'}
          </p>
        </div>

        <div className="flex flex-col items-end gap-2 shrink-0">
          <PriceDisplay product={product} />

          {!purchasable ? (
            <span className="text-xs font-bold text-status-error">
              {reason}
            </span>
          ) : needsCustomize ? (
            <Link
              to={`/product/${product.slug}`}
              className="inline-flex items-center gap-1 rounded-full bg-navy px-3.5 py-2 text-xs font-bold text-white hover:bg-navy/90"
            >
              <SlidersHorizontal
                className="w-3.5 h-3.5"
                aria-hidden="true"
              />
              Customize
            </Link>
          ) : (
            <button
              type="button"
              onClick={handleQuickAdd}
              aria-label={`Add ${product.name} to cart`}
              className="inline-flex items-center justify-center rounded-full bg-yellow p-2.5 text-navy hover:bg-yellow/90 shadow-sm min-h-[40px] min-w-[40px]"
            >
              <Plus className="w-4 h-4" />
            </button>
          )}
        </div>
      </article>
    );
  }

  // TILE PRODUCT CARD
  return (
    <article className="hp-dish group flex flex-col justify-between">
      <div>
        <div className="hp-dish__media">
          <Link
            to={`/product/${product.slug}`}
            className="block w-full h-full"
          >
            {imageUrl && !imageFailed ? (
              <img
                src={imageUrl}
                alt={imageAlt}
                loading="lazy"
                onError={() => setImageFailed(true)}
                className="w-full h-full object-cover hp-dish__img"
              />
            ) : (
              <PhotoPlaceholder className="w-full h-full" />
            )}
          </Link>

          <div className="absolute top-2.5 right-2.5 flex items-center gap-1.5">
            {onQuickView && (
              <button
                type="button"
                onClick={() => onQuickView(product)}
                aria-label={`Quick view ${product.name}`}
                className="rounded-full bg-white/95 p-2 text-navy shadow-sm hover:bg-white"
              >
                <Eye className="w-4 h-4" />
              </button>
            )}
            {onToggleCompare && (
              <button
                type="button"
                onClick={() => onToggleCompare(product)}
                aria-label={`Compare ${product.name}`}
                className={`rounded-full p-2 shadow-sm ${
                  isCompared
                    ? 'bg-navy text-yellow'
                    : 'bg-white/95 text-navy hover:bg-white'
                }`}
              >
                <GitCompareArrows className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={handleWishlist}
              aria-label={
                saved
                  ? `Remove ${product.name} from wishlist`
                  : `Save ${product.name} to wishlist`
              }
              className="rounded-full bg-white/95 p-2 text-navy shadow-sm hover:bg-white"
            >
              <Heart
                className={`w-4 h-4 ${
                  saved
                    ? 'fill-status-error text-status-error'
                    : 'text-navy'
                }`}
              />
            </button>
          </div>

          {product.badges?.length > 0 && (
            <span className="absolute top-2.5 left-2.5 rounded-full bg-yellow px-2.5 py-0.5 text-[10px] font-extrabold text-navy shadow-sm">
              {product.badges[0]}
            </span>
          )}

          {!purchasable && (
            <span className="absolute bottom-2.5 left-2.5 rounded-full bg-navy/90 px-3 py-1 text-xs font-bold text-white">
              {reason}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 mb-1.5">
          <DietaryBadge type={product.dietary_type} />

          {product.portion_size && (
            <span className="text-[11px] font-medium text-muted">
              {product.portion_size}
            </span>
          )}
        </div>

        <Link
          to={`/product/${product.slug}`}
          className="font-heading text-base font-extrabold text-navy hover:underline line-clamp-2"
        >
          {product.name}
        </Link>

        {product.short_description && (
          <p className="text-xs text-muted line-clamp-2 mt-1">
            {product.short_description}
          </p>
        )}
      </div>

      <div className="hp-dish__foot">
        <PriceDisplay product={product} />

        {!purchasable ? (
          <span className="text-xs font-bold text-status-error">
            Unavailable
          </span>
        ) : needsCustomize ? (
          <Link
            to={`/product/${product.slug}`}
            className="inline-flex items-center gap-1.5 rounded-full bg-navy px-4 py-2 text-xs font-bold text-white hover:bg-navy/90 min-h-[40px]"
          >
            Customize
          </Link>
        ) : (
          <button
            type="button"
            onClick={handleQuickAdd}
            aria-label={`Add ${product.name} to cart`}
            className="inline-flex items-center gap-1.5 rounded-full bg-yellow px-4 py-2 text-xs font-extrabold text-navy hover:bg-yellow/90 min-h-[40px]"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            Add
          </button>
        )}
      </div>
    </article>
  );
}