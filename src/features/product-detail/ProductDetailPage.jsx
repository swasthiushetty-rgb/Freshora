import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Heart, Minus, Plus, ShoppingBag, Star } from 'lucide-react';
import { useDocumentMeta } from '../../lib/seo/useDocumentMeta';
import { formatISTDate, formatPaiseToINR } from '../../lib/formatting/formatters';
import {
  computeLineEstimatePaise,
  getEffectiveUnitPricePaise,
  isProductPurchasable,
} from '../../lib/pricing/pricingHelpers';
import { recordRecentlyViewed } from '../../lib/pricing/storefrontState';
import {
  fetchActiveCategories,
  fetchApprovedReviews,
  fetchProductBySlug,
  fetchProductRelations,
  fetchPublishedProducts,
} from '../../services/catalogService';
import { useCart } from '../cart/CartContext';
import { useWishlist } from '../wishlist/WishlistContext';
import { useToast } from '../../components/ui/ToastContext';
import {
  AllergenNotice,
  DietaryBadge,
  PriceDisplay,
  ProductCard,
} from '../../components/customer/ProductCard';
import { NutritionSummary } from '../../components/customer/StorefrontWidgets';
import { OptionGroupSelector } from '../../components/customer/OptionGroupSelector';
import { Button, EmptyState, ErrorState, LoadingState } from '../../components/ui/Primitives';

export function ProductDetailPage() {
  const { slug } = useParams();
  const { addItem } = useCart();
  const { isWishlisted, toggleWishlist } = useWishlist();
  const toast = useToast();

  const [product, setProduct] = useState(null);
  const [category, setCategory] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [relatedProducts, setRelatedProducts] = useState([]);
  const [fbtProducts, setFbtProducts] = useState([]);
  const [activeImgIdx, setActiveImgIdx] = useState(0);
  const [selectedOptionIds, setSelectedOptionIds] = useState([]);
  const [quantity, setQuantity] = useState(1);
  const [loading, setLoading] = useState(true);
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState(null);
  const [validationMsg, setValidationMsg] = useState(null);

  const loadProduct = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [prod, cats] = await Promise.all([
        fetchProductBySlug(slug),
        fetchActiveCategories(),
      ]);
      if (!prod) {
        setProduct(null);
        setLoading(false);
        return;
      }
      setProduct(prod);
      recordRecentlyViewed(prod.id);
      setCategory(cats.find((c) => c.id === prod.category_id) || null);
      const [revs, rels, allProds] = await Promise.all([
        fetchApprovedReviews(prod.id).catch(() => []),
        fetchProductRelations(prod.id).catch(() => ({ related: [], frequentlyBoughtTogether: [] })),
        fetchPublishedProducts().catch(() => []),
      ]);
      setReviews(revs);
      const fallbackRelated =
        rels.related.length > 0
          ? rels.related
          : allProds.filter((p) => p.id !== prod.id && p.category_id === prod.category_id).slice(0, 4);
      setRelatedProducts(fallbackRelated);
      setFbtProducts(rels.frequentlyBoughtTogether || []);

      // Pre-select is_default options + first available option for single-select required groups
      const defaults = [];
      (prod.product_option_group_links || []).forEach((link) => {
        const g = link.product_option_groups;
        if (!g?.is_active) return;
        const activeOpts = (g.product_options || [])
          .filter((o) => o.is_active && !o.is_sold_out)
          .sort((a, b) => (a.display_order || 0) - (b.display_order || 0));
        const explicitlyDefault = activeOpts.filter((o) => o.is_default);
        if (explicitlyDefault.length > 0) {
          explicitlyDefault.forEach((o) => defaults.push(o.id));
        } else if (g.is_required && g.selection_type === 'single' && activeOpts[0]) {
          defaults.push(activeOpts[0].id);
        }
      });
      setSelectedOptionIds([...new Set(defaults)]);
    } catch (err) {
      setError(err.message || 'Unable to load product.');
    } finally {
      setLoading(false);
    }
  }, [slug]);

  useEffect(() => {
    loadProduct();
  }, [loadProduct]);

  useDocumentMeta({
    title: product?.name || 'Product Details',
    description: product?.short_description || product?.description || undefined,
    structuredData: product
      ? {
          '@context': 'https://schema.org',
          '@type': 'Product',
          name: product.name,
          description: product.short_description || product.description || undefined,
          offers: {
            '@type': 'Offer',
            priceCurrency: 'INR',
            price: (getEffectiveUnitPricePaise(product) / 100).toFixed(2),
            availability: product.is_sold_out
              ? 'https://schema.org/OutOfStock'
              : 'https://schema.org/InStock',
          },
        }
      : null,
  });

  const [imgError, setImgError] = useState(false);

  const images = useMemo(() => {
    const list = Array.isArray(product?.product_images) ? [...product.product_images] : [];
    const normalized = list
      .sort((a, b) => {
        if (a.is_primary !== b.is_primary) return a.is_primary ? -1 : 1;
        return (a.display_order || 0) - (b.display_order || 0);
      })
      .map((img) => {
        let resolvedUrl = img.public_url || img.image_url || img.url || '';
        if (!resolvedUrl && img.storage_path && supabase) {
          const { data: pub } = supabase.storage
            .from('product-images')
            .getPublicUrl(img.storage_path);
          resolvedUrl = pub?.publicUrl || '';
        }
        return { ...img, public_url: resolvedUrl };
      })
      .filter((img) => Boolean(img.public_url));

    if (normalized.length === 0 && product?.image_url) {
      normalized.push({
        id: 'primary-fallback',
        public_url: product.image_url,
        alt_text: product.name,
        is_primary: true,
      });
    }
    return normalized;
  }, [product]);

  useEffect(() => {
    setImgError(false);
  }, [activeImgIdx, slug]);

  const optionGroups = useMemo(() => {
    if (!product?.product_option_group_links) return [];
    return [...product.product_option_group_links]
      .sort((a, b) => (a.display_order || 0) - (b.display_order || 0))
      .map((l) => l.product_option_groups)
      .filter((g) => g && g.is_active);
  }, [product]);

  const selectedOptions = useMemo(() => {
    const all = optionGroups.flatMap((g) => g.product_options || []);
    return all.filter((o) => selectedOptionIds.includes(o.id));
  }, [optionGroups, selectedOptionIds]);

  const estimatedTotalPaise = product
    ? computeLineEstimatePaise(
        getEffectiveUnitPricePaise(product),
        selectedOptions,
        quantity,
        optionGroups
      )
    : 0;

  const handleAddToCart = async () => {
    setValidationMsg(null);
    for (const grp of optionGroups) {
      const grpOptIds = (grp.product_options || []).map((o) => o.id);
      const count = selectedOptionIds.filter((id) => grpOptIds.includes(id)).length;
      if (grp.is_required && count < Math.max(1, grp.min_selections)) {
        setValidationMsg(`Please choose at least ${Math.max(1, grp.min_selections)} option for ${grp.name}.`);
        return;
      }
      if (count < grp.min_selections || count > grp.max_selections) {
        setValidationMsg(`Please select between ${grp.min_selections} and ${grp.max_selections} options for ${grp.name}.`);
        return;
      }
    }

    setAdding(true);
    try {
      await addItem({
        productId: product.id,
        optionIds: selectedOptionIds,
        quantity,
      });
      toast.success(`${product.name} added to cart.`);
    } catch (err) {
      toast.error(err.message || 'Unable to add item to cart.');
    } finally {
      setAdding(false);
    }
  };

  if (loading) return <LoadingState message="Loading dish details..." />;
  if (error) return <div className="max-w-[1200px] mx-auto p-6"><ErrorState message={error} onRetry={loadProduct} /></div>;
  if (!product) {
    return (
      <div className="max-w-[1200px] mx-auto px-4 py-12">
        <EmptyState
          title="Product not found"
          description="This item may have been archived or removed from the active menu."
          action={<Link to="/menu" className="text-sm font-bold text-navy underline">Return to Menu</Link>}
        />
      </div>
    );
  }

  const { ok: purchasable, reason } = isProductPurchasable(product, category);
  const avgRating =
    reviews.length > 0
      ? (reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length).toFixed(1)
      : null;

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-12">
      <nav aria-label="Breadcrumb" className="text-xs text-muted flex items-center gap-2">
        <Link to="/" className="hover:text-navy">Home</Link>
        <span>/</span>
        <Link to="/menu" className="hover:text-navy">Menu</Link>
        {category && (
          <>
            <span>/</span>
            <Link to={`/category/${category.slug}`} className="hover:text-navy">{category.name}</Link>
          </>
        )}
        <span>/</span>
        <span className="text-navy font-semibold">{product.name}</span>
      </nav>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12">
        {/* Image Gallery */}
        <div className="lg:col-span-6 space-y-3">
          <div className="aspect-[4/3] w-full overflow-hidden rounded-3xl border border-beige bg-white">
            {images[activeImgIdx] && !imgError ? (
              <img
                src={images[activeImgIdx].public_url}
                alt={images[activeImgIdx].alt_text || product.name}
                onError={() => setImgError(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center bg-peach/40 text-muted font-bold">
                Product photo coming soon
              </div>
            )}
          </div>
          {images.length > 1 && (
            <div className="flex gap-3 overflow-x-auto pb-1">
              {images.map((img, idx) => (
                <button
                  key={img.id}
                  type="button"
                  onClick={() => setActiveImgIdx(idx)}
                  aria-label={`View image ${idx + 1}`}
                  className={`h-20 w-20 rounded-2xl overflow-hidden border-2 shrink-0 ${
                    idx === activeImgIdx ? 'border-navy' : 'border-beige'
                  }`}
                >
                  <img src={img.public_url} alt={img.alt_text || product.name} className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Details & Customization */}
        <div className="lg:col-span-6 space-y-5">
          <div className="flex flex-wrap items-center gap-2.5">
            <DietaryBadge type={product.dietary_type} />
            {product.portion_size && (
              <span className="rounded-full bg-white border border-beige px-3 py-0.5 text-xs font-semibold text-navy">
                {product.portion_size}
              </span>
            )}
            {avgRating && (
              <span className="inline-flex items-center gap-1 rounded-full bg-yellow-pale px-2.5 py-0.5 text-xs font-bold text-navy">
                <Star className="w-3.5 h-3.5 fill-yellow text-yellow" aria-hidden="true" />
                {avgRating} ({reviews.length})
              </span>
            )}
          </div>

          <h1 className="font-heading text-3xl sm:text-4xl font-extrabold text-navy">
            {product.name}
          </h1>

          <PriceDisplay product={product} size="lg" />

          <p className="text-sm sm:text-base text-body leading-relaxed">
            {product.description || product.short_description}
          </p>

          {product.ingredients?.length > 0 && (
            <div className="rounded-2xl border border-beige bg-white p-4 text-sm space-y-1">
              <p className="font-bold text-navy text-xs uppercase tracking-wide">Ingredients</p>
              <p className="text-body">{product.ingredients.join(', ')}</p>
            </div>
          )}

          <AllergenNotice
            allergens={product.allergens}
            verified={product.allergen_verified}
            note={product.allergen_note}
          />

          <NutritionSummary product={product} />

          <OptionGroupSelector
            groups={optionGroups}
            selectedOptionIds={selectedOptionIds}
            onChange={(next) => {
              setSelectedOptionIds(next);
              setValidationMsg(null);
            }}
          />

          {validationMsg && (
            <p role="alert" className="text-sm font-semibold text-status-error">
              {validationMsg}
            </p>
          )}

          {/* Add to cart bar */}
          <div className="rounded-2xl border border-beige bg-white p-4 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="inline-flex items-center rounded-full border border-beige bg-cream">
                <button
                  type="button"
                  aria-label="Decrease quantity"
                  disabled={quantity <= 1}
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  className="p-2.5 text-navy disabled:opacity-40"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <span className="px-3 text-sm font-extrabold text-navy">{quantity}</span>
                <button
                  type="button"
                  aria-label="Increase quantity"
                  onClick={() => setQuantity((q) => Math.min(50, q + 1))}
                  className="p-2.5 text-navy"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
              <button
                type="button"
                aria-label="Toggle wishlist"
                onClick={async () => {
                  const added = await toggleWishlist(product.id);
                  toast.info(added ? 'Saved to wishlist.' : 'Removed from wishlist.');
                }}
                className="rounded-full border border-beige p-3 text-navy hover:bg-peach/40"
              >
                <Heart
                  className={`w-4 h-4 ${
                    isWishlisted(product.id) ? 'fill-status-error text-status-error' : ''
                  }`}
                />
              </button>
            </div>

            <Button
              variant={purchasable ? 'accent' : 'secondary'}
              size="lg"
              disabled={!purchasable || adding}
              loading={adding}
              onClick={handleAddToCart}
            >
              <ShoppingBag className="w-4 h-4" aria-hidden="true" />
              {purchasable
                ? `Add to Cart • ${formatPaiseToINR(estimatedTotalPaise)}`
                : reason}
            </Button>
          </div>
        </div>
      </div>

      {/* Frequently Bought Together */}
      {fbtProducts.length > 0 && (
        <section className="pt-8 border-t border-beige space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-heading text-2xl font-extrabold text-navy">
                Frequently Bought Together
              </h2>
              <p className="text-xs text-muted mt-0.5">
                Pairs well with {product.name} from the Freshora kitchen.
              </p>
            </div>
            {purchasable && (
              <Button
                size="sm"
                variant="accent"
                onClick={async () => {
                  try {
                    await addItem({ productId: product.id, optionIds: selectedOptionIds, quantity: 1 });
                    for (const rel of fbtProducts) {
                      if (!rel.is_sold_out && !rel.is_customizable) {
                        await addItem({ productId: rel.id, optionIds: [], quantity: 1 });
                      }
                    }
                    toast.success('Paired items added to cart.');
                  } catch (err) {
                    toast.error(err.message || 'Could not add paired items.');
                  }
                }}
              >
                <Plus className="w-4 h-4" /> Add Bundle Items
              </Button>
            )}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {fbtProducts.map((rel) => (
              <ProductCard key={rel.id} product={rel} variant="tile" />
            ))}
          </div>
        </section>
      )}

      {/* Related Products */}
      {relatedProducts.length > 0 && (
        <section className="pt-8 border-t border-beige space-y-4">
          <h2 className="font-heading text-2xl font-extrabold text-navy">
            You May Also Enjoy
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {relatedProducts.map((rel) => (
              <ProductCard key={rel.id} product={rel} variant="tile" />
            ))}
          </div>
        </section>
      )}

      {/* Approved Customer Reviews */}
      <section className="pt-8 border-t border-beige">
        <h2 className="font-heading text-2xl font-extrabold text-navy mb-4">
          Customer Reviews ({reviews.length})
        </h2>
        {reviews.length === 0 ? (
          <EmptyState
            title="No approved reviews yet"
            description="Verified customers who receive this dish can submit a review from their Order History."
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {reviews.map((rev) => (
              <article key={rev.id} className="rounded-2xl border border-beige bg-white p-5 space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1 text-yellow">
                    {Array.from({ length: rev.rating }).map((_, idx) => (
                      <Star key={idx} className="w-4 h-4 fill-yellow" aria-hidden="true" />
                    ))}
                    <span className="sr-only">{rev.rating} out of 5 stars</span>
                  </div>
                  <span className="text-xs text-muted">{formatISTDate(rev.created_at)}</span>
                </div>
                {rev.title && <h3 className="font-bold text-navy text-sm">{rev.title}</h3>}
                <p className="text-sm text-body">{rev.comment}</p>
                {rev.is_verified_purchase && (
                  <p className="text-[11px] font-bold text-brand-green">Verified Purchase</p>
                )}
                {rev.admin_reply && (
                  <div className="mt-2 rounded-xl bg-cream p-3 text-xs text-navy">
                    <strong>Freshora Reply:</strong> {rev.admin_reply}
                  </div>
                )}
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
