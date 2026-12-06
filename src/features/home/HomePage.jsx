import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  Leaf,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  ShieldCheck,
  Sparkles,
  Star,
  Tag,
  Utensils,
} from 'lucide-react';
import { useDocumentMeta } from '../../lib/seo/useDocumentMeta';
import { getRecentlyViewedIds } from '../../lib/pricing/storefrontState';
import { formatPaiseToINR } from '../../lib/formatting/formatters';
import { getEffectiveUnitPricePaise } from '../../lib/pricing/pricingHelpers';
import {
  fetchActiveCategories,
  fetchActiveCombos,
  fetchPublicOffers,
  fetchPublishedProducts,
  fetchRecentApprovedReviews,
} from '../../services/catalogService';
import { useStorefrontConfig } from '../../components/customer/CustomerLayout';
import { ProductCard } from '../../components/customer/ProductCard';
import { ProductGridSkeleton } from '../../components/customer/CustomerSkeletons';
import {
  ComboCard,
  CompareModal,
  CompareTrayBar,
  QuickViewModal,
} from '../../components/customer/StorefrontWidgets';
import { EmptyState, ErrorState } from '../../components/ui/Primitives';
import { resolveContact } from '../../config/storefront';

const CATEGORY_FALLBACK_IMAGES = [
  '/images/hero-fresh-bowls.jpg',
  '/images/kitchen-craft-juices.jpg',
  '/images/byob-harvest-spread.jpg',
  '/images/fresh-kitchen-bg.jpg',
];
const MAX_DISHES_PER_CATEGORY = 10;

function getPrimaryImage(prod) {
  const img =
    prod?.product_images?.find((i) => i.is_primary) || prod?.product_images?.[0] || null;
  return img?.public_url || prod?.image_url || null;
}

export function HomePage() {
  useDocumentMeta({
    title: 'Freshly Prepared Healthy Meals & Juices',
    description:
      'Discover freshly prepared salads, millet & rice bowls, wraps, soups, smoothies, and fresh juices from Freshora in Mangaluru.',
  });

  const { config, banners } = useStorefrontConfig();
  const [categories, setCategories] = useState([]);
  const [products, setProducts] = useState([]);
  const [combos, setCombos] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [offers, setOffers] = useState([]);
  const [selectedCatId, setSelectedCatId] = useState('all');
  const [quickViewProduct, setQuickViewProduct] = useState(null);
  const [compareIds, setCompareIds] = useState([]);
  const [compareOpen, setCompareOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [copiedCode, setCopiedCode] = useState('');
  const railRef = useRef(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError(null);
      try {
        const [cats, prods, activeCombos, recentRevs, publicOffers] = await Promise.all([
          fetchActiveCategories(),
          fetchPublishedProducts(),
          fetchActiveCombos(),
          fetchRecentApprovedReviews(4),
          fetchPublicOffers().catch((e) => {
            console.error('Offers failed to load:', e);
            return [];
          }),
        ]);
        if (!active) return;
        setCategories(cats);
        setProducts(prods);
        setCombos(activeCombos);
        setReviews(recentRevs);
        setOffers(Array.isArray(publicOffers) ? publicOffers : []);
      } catch (err) {
        if (!active) return;
        setError(err.message || 'Unable to load menu right now.');
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  const parentCategories = useMemo(
    () => categories.filter((c) => !c.parent_id && c.show_on_home),
    [categories]
  );

  const catMap = useMemo(() => {
    const map = {};
    categories.forEach((c) => {
      map[c.id] = c;
    });
    return map;
  }, [categories]);

  // Dish counts and a photo for each parent category (sub-categories roll up).
  const categoryStats = useMemo(() => {
    const stats = {};
    const rootOf = (id) => {
      let cur = catMap[id];
      while (cur?.parent_id && catMap[cur.parent_id]) cur = catMap[cur.parent_id];
      return cur?.id;
    };
    products.forEach((p) => {
      const root = rootOf(p.category_id);
      if (!root) return;
      if (!stats[root]) stats[root] = { count: 0, image: null };
      stats[root].count += 1;
      if (!stats[root].image) stats[root].image = getPrimaryImage(p);
    });
    return stats;
  }, [products, catMap]);

  const heroBanner = banners.find((b) => b.placement === 'home_hero');
  const promoBanner = banners.find((b) => b.placement === 'home_promo');

  const spotlightProduct = useMemo(() => {
    const withPhotos = products.filter((p) => Boolean(getPrimaryImage(p)));
    return withPhotos[0] || products[0] || null;
  }, [products]);

  // Up to 10 dishes for the chosen category (sub-categories included).
  const pickProducts = useMemo(() => {
    if (selectedCatId === 'all') {
      const featured = products.filter((p) => p.is_featured);
      const rest = products.filter((p) => !p.is_featured);
      return [...featured, ...rest].slice(0, MAX_DISHES_PER_CATEGORY);
    }
    const ids = new Set([selectedCatId]);
    categories.forEach((c) => {
      if (c.parent_id === selectedCatId) ids.add(c.id);
    });
    return products.filter((p) => ids.has(p.category_id)).slice(0, MAX_DISHES_PER_CATEGORY);
  }, [products, categories, selectedCatId]);

  const selectedCategory = selectedCatId === 'all' ? null : catMap[selectedCatId];
  const scrollRail = (dir) => {
    const el = railRef.current;
    if (el) el.scrollBy({ left: dir * el.clientWidth * 0.85, behavior: 'smooth' });
  };

  const signatureProducts = useMemo(
    () => products.filter((p) => p.is_bestseller).slice(0, 4),
    [products]
  );

  const newArrivals = useMemo(
    () =>
      [...products]
        .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
        .slice(0, 4),
    [products]
  );

  const recentlyViewedProducts = useMemo(() => {
    const ids = getRecentlyViewedIds();
    const map = {};
    products.forEach((p) => {
      map[p.id] = p;
    });
    return ids.map((id) => map[id]).filter(Boolean).slice(0, 4);
  }, [products]);

  const byobProduct = useMemo(
    () =>
      products.find(
        (p) =>
          p.is_customizable &&
          !p.is_sold_out &&
          (p.slug.includes('bowl') || p.name.toLowerCase().includes('bowl'))
      ),
    [products]
  );

  const toggleCompare = (p) => {
    setCompareIds((prev) =>
      prev.includes(p.id)
        ? prev.filter((id) => id !== p.id)
        : prev.length >= 3
          ? prev
          : [...prev, p.id]
    );
  };

  const copyCode = (code) => {
    try {
      navigator.clipboard?.writeText(code);
    } catch {
      /* clipboard not available */
    }
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(''), 1800);
  };

  const contact = resolveContact(config?.brand_profile || {});
  const deliveryEnabled = Boolean(config?.delivery_config?.is_enabled);
  const activeZones = config?.delivery_zones || [];
  const heroVisual = heroBanner?.image_url || '/images/hero-fresh-bowls.jpg';

  return (
    <div className="hp-page">
      {/* 1. Premium Hero */}
      <section className="hp-hero" style={{ '--hero-bg': "url('/images/fresh-kitchen-bg.jpg')" }}>
        <div aria-hidden="true" className="hp-hero__veil" />
        <div aria-hidden="true" className="hp-hero__orb hp-hero__orb--green" />
        <div aria-hidden="true" className="hp-hero__orb hp-hero__orb--gold" />

        <div className="hp-container hp-hero__grid">
          <div className="hp-hero__copy">
            <div className="hp-chip hp-reveal" style={{ '--d': '0ms' }}>
              <span className="hp-chip__dot" aria-hidden="true" />
              Mangaluru fresh kitchen
              <span className="hp-chip__sep" aria-hidden="true" />
              <span className="hp-chip__accent">Crafted daily</span>
            </div>

            <h1 className="hp-hero__title hp-reveal" style={{ '--d': '80ms' }}>
              {heroBanner?.title || (
                <>
                  Real ingredients.
                  <span className="hp-hero__title-serif">Vibrant bowls,</span>
                  made fresh.
                </>
              )}
            </h1>

            <p className="hp-hero__lead hp-reveal" style={{ '--d': '160ms' }}>
              {heroBanner?.subtitle ||
                'Salads, warm grain bowls, wraps, soups, smoothies and cold-pressed juices, prepared fresh to order in Mangaluru.'}
            </p>

            {parentCategories.length > 0 && (
              <div className="hp-pills hp-reveal" style={{ '--d': '220ms' }}>
                {parentCategories.slice(0, 6).map((cat) => (
                  <Link key={cat.id} to={`/category/${cat.slug}`} className="hp-pill">
                    <Leaf className="w-3.5 h-3.5" aria-hidden="true" />
                    {cat.name}
                  </Link>
                ))}
              </div>
            )}

            <div className="hp-hero__cta hp-reveal" style={{ '--d': '280ms' }}>
              <Link to={heroBanner?.cta_link || '/menu'} className="hp-btn hp-btn--gold">
                {heroBanner?.cta_label || 'Explore fresh menu'}
                <ArrowRight className="w-4 h-4 hp-btn__arrow" aria-hidden="true" />
              </Link>
              <Link
                to={byobProduct ? `/product/${byobProduct.slug}` : '/offers'}
                className="hp-btn hp-btn--navy"
              >
                {byobProduct ? 'Build your own bowl' : 'View store offers'}
              </Link>
            </div>

            <ul className="hp-trust hp-reveal" style={{ '--d': '340ms' }}>
              <li>
                <Clock className="w-4 h-4 text-brand-orange" aria-hidden="true" />
                Prepared fresh to order
              </li>
              <li>
                <Leaf className="w-4 h-4 text-brand-green" aria-hidden="true" />
                Wholesome daily prep
              </li>
              <li>
                <MapPin className="w-4 h-4 text-navy" aria-hidden="true" />
                {deliveryEnabled && activeZones.length > 0
                  ? `${activeZones.length} active delivery zones`
                  : 'Mangaluru, Karnataka'}
              </li>
            </ul>
          </div>

          <div className="hp-hero__visual hp-reveal" style={{ '--d': '200ms' }}>
            <div className="hp-frame">
              <div aria-hidden="true" className="hp-frame__glow" />
              <div className="hp-frame__img">
                <img
                  src={heroVisual}
                  alt={heroBanner?.alt_text || 'Freshora harvest bowl and green juice'}
                  width="1080"
                  height="810"
                  fetchPriority="high"
                />
                <div aria-hidden="true" className="hp-frame__shade" />
              </div>

              <div className="hp-float hp-float--tl animate-float-slow">
                <span className="hp-float__icon">
                  <Leaf className="w-5 h-5" aria-hidden="true" />
                </span>
                <div>
                  <p className="hp-float__kicker">Zero shortcuts</p>
                  <p className="hp-float__title">Wholesome daily prep</p>
                </div>
              </div>

              {spotlightProduct ? (
                <Link
                  to={`/product/${spotlightProduct.slug}`}
                  className="hp-float hp-float--br hp-float--link animate-float-delayed"
                >
                  <span className="hp-float__thumb">
                    {getPrimaryImage(spotlightProduct) ? (
                      <img src={getPrimaryImage(spotlightProduct)} alt="" />
                    ) : (
                      <Utensils className="w-5 h-5 text-navy" aria-hidden="true" />
                    )}
                  </span>
                  <div className="min-w-0">
                    <p className="hp-float__kicker hp-float__kicker--orange">On the menu now</p>
                    <p className="hp-float__title truncate">{spotlightProduct.name}</p>
                    <p className="hp-float__price">
                      {formatPaiseToINR(getEffectiveUnitPricePaise(spotlightProduct))}
                    </p>
                  </div>
                </Link>
              ) : (
                <Link to="/menu" className="hp-float hp-float--br hp-float--link animate-float-delayed">
                  <img src="/freshora-logo.png" alt="Freshora" className="h-9 w-auto shrink-0" />
                  <div>
                    <p className="hp-float__kicker hp-float__kicker--orange">Fresh menu</p>
                    <p className="hp-float__title">Salads, bowls, juices</p>
                  </div>
                </Link>
              )}
            </div>
          </div>
        </div>

        {/* Soft wave into the page */}
        <svg aria-hidden="true" className="hp-hero__wave" viewBox="0 0 1440 60" preserveAspectRatio="none">
          <path d="M0,30 C320,70 760,0 1100,32 C1260,46 1360,40 1440,28 L1440,60 L0,60 Z" fill="#FFF9F0" />
        </svg>
      </section>

      {/* 2. Explore by category (photo tiles) */}
      {parentCategories.length > 0 && (
        <section className="hp-container hp-section">
          <div className="hp-head">
            <div>
              <span className="hp-eyebrow hp-eyebrow--green">Curated menu families</span>
              <h2 className="hp-h2">
                Explore by <em>category</em>
              </h2>
            </div>
            <Link to="/menu" className="hp-link">
              See full menu <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </Link>
          </div>

          <div className="hp-cats">
            {parentCategories.map((cat, idx) => {
              const stat = categoryStats[cat.id];
              const count = stat?.count || 0;
              const img =
                cat.image_url ||
                stat?.image ||
                CATEGORY_FALLBACK_IMAGES[idx % CATEGORY_FALLBACK_IMAGES.length];
              return (
                <Link key={cat.id} to={`/category/${cat.slug}`} className="hp-cat">
                  <img
                    src={img}
                    alt=""
                    loading="lazy"
                    className="hp-cat__img"
                    onError={(e) => {
                      e.currentTarget.src =
                        CATEGORY_FALLBACK_IMAGES[idx % CATEGORY_FALLBACK_IMAGES.length];
                    }}
                  />
                  <span aria-hidden="true" className="hp-cat__shade" />
                  {cat.is_paused && <span className="hp-cat__badge">Paused</span>}
                  <div className="hp-cat__body">
                    <h3>{cat.name}</h3>
                    <p>
                      {count > 0
                        ? `${Math.min(count, MAX_DISHES_PER_CATEGORY)}${count > MAX_DISHES_PER_CATEGORY ? '+' : ''} dish${count === 1 ? '' : 'es'}`
                        : 'Explore selection'}
                    </p>
                  </div>
                  <span aria-hidden="true" className="hp-cat__go">
                    <ArrowRight className="w-4 h-4" />
                  </span>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      {/* 3. Fresh picks: up to 10 dishes per category */}
      <section className="hp-container hp-section">
        <div className="hp-panel">
          <div className="hp-head hp-head--tight">
            <div>
              <span className="hp-eyebrow hp-eyebrow--orange">Kitchen highlights</span>
              <h2 className="hp-h2">
                Our fresh <em>picks</em>
              </h2>
              <p className="hp-sub">
                {selectedCategory
                  ? `Up to ${MAX_DISHES_PER_CATEGORY} dishes from ${selectedCategory.name}, with live availability and prices.`
                  : 'Live availability and prices, straight from the kitchen.'}
              </p>
            </div>
            {pickProducts.length > 1 && (
              <div className="hp-rail-nav">
                <button type="button" onClick={() => scrollRail(-1)} aria-label="Scroll dishes left">
                  <ChevronLeft className="w-5 h-5" />
                </button>
                <button type="button" onClick={() => scrollRail(1)} aria-label="Scroll dishes right">
                  <ChevronRight className="w-5 h-5" />
                </button>
              </div>
            )}
          </div>

          {parentCategories.length > 0 && products.length > 0 && (
            <div className="hp-tabs" role="tablist" aria-label="Filter dishes by category">
              <button
                type="button"
                role="tab"
                aria-selected={selectedCatId === 'all'}
                onClick={() => setSelectedCatId('all')}
                className={`hp-tab ${selectedCatId === 'all' ? 'is-active' : ''}`}
              >
                All
              </button>
              {parentCategories.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  role="tab"
                  aria-selected={selectedCatId === c.id}
                  onClick={() => setSelectedCatId(c.id)}
                  className={`hp-tab ${selectedCatId === c.id ? 'is-active' : ''}`}
                >
                  {c.name}
                </button>
              ))}
            </div>
          )}

          {loading && <ProductGridSkeleton count={4} />}
          {!loading && error && <ErrorState message={error} />}
          {!loading && !error && products.length === 0 && (
            <EmptyState
              title="Fresh menu items are coming soon"
              description="No published products are live in the catalog yet. Once the Freshora team publishes approved dishes in the Admin Panel, they will appear here automatically."
            />
          )}
          {!loading && !error && products.length > 0 && pickProducts.length === 0 && (
            <EmptyState
              title="No dishes in this category yet"
              description="Try another category tab or browse the full menu."
            />
          )}
          {!loading && !error && pickProducts.length > 0 && (
            <>
              <div ref={railRef} className="hp-rail" key={selectedCatId}>
                {pickProducts.map((prod) => (
                  <div key={prod.id} className="hp-rail__item">
                    <ProductCard
                      product={prod}
                      category={catMap[prod.category_id]}
                      variant="tile"
                      onQuickView={setQuickViewProduct}
                      isCompared={compareIds.includes(prod.id)}
                      onToggleCompare={toggleCompare}
                    />
                  </div>
                ))}
              </div>
              <div className="hp-rail-foot">
                <Link
                  to={selectedCategory ? `/category/${selectedCategory.slug}` : '/menu'}
                  className="hp-link"
                >
                  {selectedCategory ? `See all ${selectedCategory.name}` : 'See full menu'}
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </Link>
              </div>
            </>
          )}
        </div>
      </section>

      {/* 3b. Offers & Coupons (always visible, right under the menu picks) */}
      <section className="hp-container hp-section" id="offers">
        <div className="hp-head">
          <div>
            <span className="hp-eyebrow hp-eyebrow--orange">Save more</span>
            <h2 className="hp-h2">
              Today&apos;s <em>offers</em>
            </h2>
          </div>
          <Link to="/offers" className="hp-link">
            View all offers <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </Link>
        </div>

        {offers.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {offers.slice(0, 6).map((offer) => (
              <div key={offer.id} className="hp-offer flex flex-col justify-between gap-4">
                <div className="space-y-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-1 text-xs font-extrabold text-navy border border-beige">
                    <Tag className="w-3.5 h-3.5 text-brand-orange" aria-hidden="true" />
                    {offer.discount_type === 'percentage'
                      ? `${offer.discount_value}% OFF`
                      : `${formatPaiseToINR(offer.discount_value)} OFF`}
                  </span>
                  <h3 className="font-heading text-xl font-extrabold text-navy font-mono">
                    {offer.code}
                  </h3>
                  <p className="text-xs sm:text-sm text-body">
                    {offer.description || 'Valid on eligible orders.'}
                  </p>
                  {offer.min_order_paise > 0 && (
                    <p className="text-xs text-muted">
                      Min order {formatPaiseToINR(offer.min_order_paise)}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => copyCode(offer.code)}
                  className="inline-flex items-center justify-center gap-2 rounded-full bg-navy px-5 py-2.5 text-xs font-bold text-white hover:bg-navy/90 min-h-[40px]"
                >
                  <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                  {copiedCode === offer.code ? 'Copied!' : 'Copy code'}
                </button>
              </div>
            ))}
          </div>
        ) : (
          <div className="hp-offer flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
            <div>
              <h3 className="font-heading text-xl font-extrabold text-navy">
                New offers are on the way
              </h3>
              <p className="text-sm text-body mt-1">
                Check back soon for Freshora coupons and combo deals.
              </p>
            </div>
            <Link
              to="/menu"
              className="inline-flex items-center gap-2 rounded-full bg-navy px-6 py-3 text-sm font-bold text-white hover:bg-navy/90 shrink-0"
            >
              Browse menu <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
          </div>
        )}
      </section>

      {/* 4. Interactive Build Your Own Bowl Studio Feature */}
      <section className="hp-container hp-section">
        <div className="hp-byob grid grid-cols-1 lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-7 p-7 sm:p-10 lg:p-12 flex flex-col justify-between space-y-6">
            <div className="space-y-4">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-yellow text-navy px-4 py-1.5 text-xs font-extrabold">
                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                {byobProduct ? 'Live Bowl Customizer' : 'Freshora Custom Craft'}
              </span>
              <h2 className="font-heading text-3xl sm:text-4xl lg:text-[42px] font-extrabold text-white leading-[1.1]">
                {promoBanner?.title || byobProduct?.name || (
                  <>
                    Build Your Own{' '}
                    <em className="font-serif italic font-semibold text-yellow">Harvest Bowl</em>
                  </>
                )}
              </h2>
              <p className="text-sm sm:text-base text-cream/85 max-w-xl leading-relaxed">
                {promoBanner?.subtitle ||
                  byobProduct?.short_description ||
                  'Choose a wholesome grain or greens base, pair with crisp vegetables and protein toppings, and finish with fresh house dressings — priced cleanly as you build.'}
              </p>
            </div>

            <div className="grid grid-cols-3 gap-3">
              {[
                { step: '01', title: 'Base', sub: 'Greens & quinoa' },
                { step: '02', title: 'Proteins', sub: 'Kitchen-fresh prep' },
                { step: '03', title: 'Finish', sub: 'Seeds & dressings' },
              ].map((card) => (
                <div key={card.step} className="hp-byob__step">
                  <p className="text-[11px] font-extrabold text-yellow">{card.step}</p>
                  <p className="font-heading text-sm font-extrabold text-white mt-0.5">
                    {card.title}
                  </p>
                  <p className="text-[11px] text-cream/75 mt-0.5">{card.sub}</p>
                </div>
              ))}
            </div>

            <div>
              <Link
                to={byobProduct ? `/product/${byobProduct.slug}` : promoBanner?.cta_link || '/menu'}
                className="inline-flex items-center gap-2 rounded-full bg-yellow hover:bg-yellow/90 px-7 py-3.5 text-sm font-extrabold text-navy shadow-md transition-transform hover:-translate-y-0.5 min-h-[46px]"
              >
                {promoBanner?.cta_label || (byobProduct ? 'Customize Your Bowl' : 'Explore Bowls')}
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
            </div>
          </div>

          <div className="lg:col-span-5 relative min-h-[260px] lg:min-h-full overflow-hidden">
            <img
              src={promoBanner?.image_url || '/images/byob-harvest-spread.jpg'}
              alt="Build Your Own Bowl fresh ingredients bar"
              loading="lazy"
              className="w-full h-full object-cover"
            />
            <div
              aria-hidden="true"
              className="hidden lg:block absolute inset-y-0 left-0 w-16 bg-gradient-to-r from-navy to-transparent"
            />
          </div>
        </div>
      </section>

      {/* 5. Signature Dishes (Bestsellers) */}
      {signatureProducts.length > 0 && (
        <section className="hp-container hp-section hp-band hp-band--peach">
          <div className="hp-head">
            <div>
              <span className="hp-eyebrow hp-eyebrow--green">House Favorites</span>
              <h2 className="hp-h2">Our Signature Dishes</h2>
            </div>
            <Link to="/menu" className="hp-link">
              Explore All &rarr;
            </Link>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {signatureProducts.map((prod) => (
              <ProductCard
                key={prod.id}
                product={prod}
                category={catMap[prod.category_id]}
                variant="tile"
                onQuickView={setQuickViewProduct}
                isCompared={compareIds.includes(prod.id)}
                onToggleCompare={toggleCompare}
              />
            ))}
          </div>
        </section>
      )}

      {/* 6. Meal Combos & Value Bundles */}
      {combos.length > 0 && (
        <section className="hp-container hp-section hp-band hp-band--gold">
          <div className="hp-head">
            <div>
              <span className="hp-eyebrow hp-eyebrow--orange">Better Together</span>
              <h2 className="hp-h2">Meal Combos &amp; Bundles</h2>
            </div>
            <Link to="/menu" className="hp-link">
              Explore Menu &rarr;
            </Link>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {combos.slice(0, 3).map((combo) => (
              <ComboCard key={combo.id} combo={combo} categories={categories} />
            ))}
          </div>
        </section>
      )}

      {/* 7. Editorial Kitchen Craft & Story Showcase */}
      <section className="hp-container hp-section">
        <div className="hp-craft grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
          <div className="lg:col-span-5">
            <div className="relative rounded-[32px] overflow-hidden border-4 border-white shadow-xl aspect-[4/3] bg-peach/30">
              <img
                src="/images/kitchen-craft-juices.jpg"
                alt="Fresh cold-pressed juices and sourdough vegetable wrap prepared daily"
                loading="lazy"
                className="w-full h-full object-cover"
              />
            </div>
          </div>

          <div className="lg:col-span-7 space-y-6">
            <div>
              <span className="hp-eyebrow hp-eyebrow--green">The Freshora Craft</span>
              <h2 className="hp-h2">
                Cold-Pressed Brightness &amp;{' '}
                <em className="font-serif italic font-semibold text-brand-orange">Honest</em> Prep
              </h2>
              <p className="text-sm sm:text-base text-body mt-2.5 leading-relaxed">
                From crisp greens to small-batch juices and wraps, every dish on Freshora follows
                a real kitchen recipe, is prepared to order, and is priced clearly in rupees.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="hp-feature">
                <span className="hp-feature__icon hp-feature__icon--green">
                  <Leaf className="w-5 h-5" aria-hidden="true" />
                </span>
                <h3>Real recipes</h3>
                <p>Every dish comes from a tested kitchen recipe, never a shortcut.</p>
              </div>
              <div className="hp-feature">
                <span className="hp-feature__icon hp-feature__icon--orange">
                  <Utensils className="w-5 h-5" aria-hidden="true" />
                </span>
                <h3>Made to order</h3>
                <p>Options stay in sync with what the kitchen actually has in stock.</p>
              </div>
              <div className="hp-feature">
                <span className="hp-feature__icon hp-feature__icon--navy">
                  <ShieldCheck className="w-5 h-5" aria-hidden="true" />
                </span>
                <h3>Clear INR totals</h3>
                <p>No surprise markups. Offers and totals are checked on the server.</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 8. Fresh Arrivals */}
      {newArrivals.length > 0 && (
        <section className="hp-container hp-section">
          <div className="hp-head">
            <div>
              <span className="hp-eyebrow hp-eyebrow--green">Just Added</span>
              <h2 className="hp-h2">Fresh Arrivals</h2>
            </div>
            <Link to="/menu" className="hp-link">
              View All &rarr;
            </Link>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {newArrivals.map((prod) => (
              <ProductCard
                key={prod.id}
                product={prod}
                category={catMap[prod.category_id]}
                variant="tile"
                onQuickView={setQuickViewProduct}
                isCompared={compareIds.includes(prod.id)}
                onToggleCompare={toggleCompare}
              />
            ))}
          </div>
        </section>
      )}

      {/* 9. Recently Viewed */}
      {recentlyViewedProducts.length > 0 && (
        <section className="hp-container hp-section">
          <div className="hp-head">
            <h2 className="hp-h2">
              Recently viewed <em>dishes</em>
            </h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {recentlyViewedProducts.map((prod) => (
              <ProductCard
                key={prod.id}
                product={prod}
                category={catMap[prod.category_id]}
                variant="tile"
                onQuickView={setQuickViewProduct}
              />
            ))}
          </div>
        </section>
      )}

      {/* 10. Verified Customer Reviews */}
      {reviews.length > 0 && (
        <section className="hp-container hp-section">
          <div className="mb-6">
            <span className="hp-eyebrow hp-eyebrow--orange">Verified Orders Only</span>
            <h2 className="hp-h2">From Freshora Customers</h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {reviews.map((rev) => (
              <article key={rev.id} className="hp-review space-y-2.5">
                <div className="flex items-center gap-1 text-yellow">
                  {Array.from({ length: rev.rating }).map((_, idx) => (
                    <Star key={idx} className="w-4 h-4 fill-yellow" aria-hidden="true" />
                  ))}
                </div>
                {rev.products?.slug && (
                  <Link
                    to={`/product/${rev.products.slug}`}
                    className="block text-xs font-extrabold text-navy hover:underline"
                  >
                    {rev.products.name}
                  </Link>
                )}
                {rev.title && <p className="text-sm font-bold text-navy">{rev.title}</p>}
                <p className="text-xs text-body line-clamp-3 leading-relaxed">{rev.comment}</p>
              </article>
            ))}
          </div>
        </section>
      )}

      {/* 11. Mangaluru Delivery Coverage Banner */}
      <section className="hp-container hp-section">
        <div className="hp-delivery flex flex-col sm:flex-row sm:items-center justify-between gap-5">
          <div className="flex items-start gap-4">
            <div className="rounded-2xl bg-white border border-beige p-3 text-navy shrink-0 shadow-2xs">
              <MapPin className="w-6 h-6 text-brand-orange" aria-hidden="true" />
            </div>
            <div>
              <h2 className="font-heading text-xl font-extrabold text-navy">
                Mangaluru Delivery Coverage
              </h2>
              {deliveryEnabled && activeZones.length > 0 ? (
                <p className="text-sm text-body mt-1">
                  Active delivery zones:{' '}
                  <strong className="text-navy">
                    {activeZones.map((z) => z.name).join(', ')}
                  </strong>
                  . Exact eligibility is verified at checkout.
                </p>
              ) : (
                <p className="text-sm text-muted mt-1">
                  Planned local home delivery in Mangaluru (~5 km around the kitchen). Delivery
                  availability and serviceable areas are currently pending final kitchen address
                  confirmation.
                </p>
              )}
            </div>
          </div>
          <Link
            to="/menu"
            className="rounded-full bg-navy px-6 py-3 text-sm font-extrabold text-white hover:bg-navy/90 shrink-0 text-center min-h-[44px] inline-flex items-center justify-center"
          >
            Browse Menu
          </Link>
        </div>
      </section>

      {/* 12. Contact */}
      <section className="hp-container hp-section" id="contact">
        <div className="hp-head">
          <div>
            <span className="hp-eyebrow hp-eyebrow--green">We&apos;re here to help</span>
            <h2 className="hp-h2">
              Get in <em>touch</em>
            </h2>
          </div>
          <Link to="/contact" className="hp-link">
            Contact &amp; support <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </Link>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {contact.phone && (
            <a href={`tel:${contact.phone.replace(/\s+/g, '')}`} className="hp-feature">
              <span className="hp-feature__icon hp-feature__icon--orange">
                <Phone className="w-5 h-5" aria-hidden="true" />
              </span>
              <h3>Call us</h3>
              <p>{contact.phone}</p>
            </a>
          )}
          {contact.whatsapp && (
            <a
              href={`https://wa.me/${contact.whatsapp}`}
              target="_blank"
              rel="noopener noreferrer"
              className="hp-feature"
            >
              <span className="hp-feature__icon hp-feature__icon--green">
                <MessageCircle className="w-5 h-5" aria-hidden="true" />
              </span>
              <h3>WhatsApp</h3>
              <p>Chat with us for orders &amp; support.</p>
            </a>
          )}
          {contact.email && (
            <a href={`mailto:${contact.email}`} className="hp-feature">
              <span className="hp-feature__icon hp-feature__icon--navy">
                <Mail className="w-5 h-5" aria-hidden="true" />
              </span>
              <h3>Email</h3>
              <p className="break-all">{contact.email}</p>
            </a>
          )}
          <div className="hp-feature">
            <span className="hp-feature__icon hp-feature__icon--green">
              <MapPin className="w-5 h-5" aria-hidden="true" />
            </span>
            <h3>Visit / deliver to</h3>
            <p>{contact.address}</p>
            {contact.hours && <p>{contact.hours}</p>}
          </div>
        </div>
      </section>

      <QuickViewModal
        product={quickViewProduct}
        category={quickViewProduct ? catMap[quickViewProduct.category_id] : null}
        onClose={() => setQuickViewProduct(null)}
      />

      <CompareTrayBar
        items={products.filter((p) => compareIds.includes(p.id))}
        onOpen={() => setCompareOpen(true)}
        onClear={() => setCompareIds([])}
      />

      <CompareModal
        open={compareOpen}
        onClose={() => setCompareOpen(false)}
        products={products.filter((p) => compareIds.includes(p.id))}
        onRemove={(id) => setCompareIds((prev) => prev.filter((x) => x !== id))}
      />
    </div>
  );
}