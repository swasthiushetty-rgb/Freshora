
import { useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import {
  SlidersHorizontal,
  X,
  Leaf,
  Search,
  ArrowRight,
  Truck,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';

import { useDocumentMeta } from '../../lib/seo/useDocumentMeta';
import { getEffectiveUnitPricePaise } from '../../lib/pricing/pricingHelpers';

import {
  fetchActiveCategories,
  fetchPublishedProducts,
} from '../../services/catalogService';

import { ProductCard } from '../../components/customer/ProductCard';
import { ProductGridSkeleton } from '../../components/customer/CustomerSkeletons';
import {
  CompareModal,
  CompareTrayBar,
  QuickViewModal,
} from '../../components/customer/StorefrontWidgets';
import { useStorefrontConfig } from '../../components/customer/CustomerLayout';

import {
  Button,
  EmptyState,
  ErrorState,
} from '../../components/ui/Primitives';

import {
  Checkbox,
  Input,
  Select,
} from '../../components/forms/FormFields';

const PAGE_SIZE = 12;

export function MenuPage({ mode = 'menu' }) {
  const { slug: categorySlug } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const { banners } = useStorefrontConfig();

  const [categories, setCategories] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [quickViewProduct, setQuickViewProduct] = useState(null);
  const [compareIds, setCompareIds] = useState([]);
  const [compareOpen, setCompareOpen] = useState(false);

  const q = searchParams.get('q') || '';
  const selectedSub = searchParams.get('sub') || 'all';
  const dietary = searchParams.get('dietary') || 'all';
  const excludeAllergen = searchParams.get('excludeAllergen') || '';
  const availableOnly = searchParams.get('available') === '1';
  const sort = searchParams.get('sort') || 'default';
  const page = Math.max(1, Number(searchParams.get('page') || 1));

  const updateParam = (key, value) => {
    const next = new URLSearchParams(searchParams);

    if (
      !value ||
      value === 'all' ||
      value === 'default' ||
      value === '0'
    ) {
      next.delete(key);
    } else {
      next.set(key, String(value));
    }

    if (key !== 'page') {
      next.delete('page');
    }

    setSearchParams(next, { replace: true });
  };

  // Load categories and published products from Supabase
  useEffect(() => {
    let active = true;

    async function load() {
      setLoading(true);
      setError(null);

      try {
        const [cats, prods] = await Promise.all([
          fetchActiveCategories(),
          fetchPublishedProducts(),
        ]);

        if (!active) return;

        setCategories(cats);
        setProducts(prods);
      } catch (err) {
        if (!active) return;

        setError(err.message || 'Unable to load menu catalog.');
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    load();

    return () => {
      active = false;
    };
  }, []);

  const currentCategory = useMemo(
    () =>
      categorySlug
        ? categories.find((c) => c.slug === categorySlug)
        : null,
    [categories, categorySlug]
  );

  useDocumentMeta({
    title:
      mode === 'search'
        ? q
          ? `Search: ${q}`
          : 'Search Menu'
        : currentCategory
          ? currentCategory.name
          : 'Our Menu',

    description:
      currentCategory?.description ||
      'Browse freshly prepared salads, bowls, wraps, soups, smoothies, and fresh juices at Freshora.',
  });

  const parentCategories = useMemo(
    () => categories.filter((c) => !c.parent_id),
    [categories]
  );

  const subcategories = useMemo(() => {
    if (!currentCategory) {
      return categories.filter((c) => Boolean(c.parent_id));
    }

    return categories.filter(
      (c) => c.parent_id === currentCategory.id
    );
  }, [categories, currentCategory]);

  const catMap = useMemo(() => {
    const map = {};

    categories.forEach((c) => {
      map[c.id] = c;
    });

    return map;
  }, [categories]);

  const allDisclosedAllergens = useMemo(() => {
    const set = new Set();

    products.forEach((p) => {
      (p.allergens || []).forEach((a) => set.add(a));
    });

    return [...set].sort();
  }, [products]);

  // Search, category, dietary and price filters
  const filteredProducts = useMemo(() => {
    const needle = q.trim().toLowerCase();

    const list = products.filter((p) => {
      if (currentCategory) {
        if (currentCategory.parent_id) {
          if (p.subcategory_id !== currentCategory.id) {
            return false;
          }
        } else if (p.category_id !== currentCategory.id) {
          return false;
        }
      }

      if (
        selectedSub !== 'all' &&
        p.subcategory_id !== selectedSub
      ) {
        return false;
      }

      if (
        dietary !== 'all' &&
        p.dietary_type !== dietary
      ) {
        return false;
      }

      if (availableOnly && p.is_sold_out) {
        return false;
      }

      if (
        excludeAllergen &&
        (p.allergens || []).some(
          (a) =>
            a.toLowerCase() === excludeAllergen.toLowerCase()
        )
      ) {
        return false;
      }

      if (needle) {
        const hay = `
          ${p.name}
          ${p.short_description || ''}
          ${p.description || ''}
          ${(p.ingredients || []).join(' ')}
        `.toLowerCase();

        if (!hay.includes(needle)) {
          return false;
        }
      }

      return true;
    });

    if (sort === 'name_asc') {
      return [...list].sort((a, b) =>
        a.name.localeCompare(b.name)
      );
    }

    if (sort === 'price_asc') {
      return [...list].sort(
        (a, b) =>
          getEffectiveUnitPricePaise(a) -
          getEffectiveUnitPricePaise(b)
      );
    }

    if (sort === 'price_desc') {
      return [...list].sort(
        (a, b) =>
          getEffectiveUnitPricePaise(b) -
          getEffectiveUnitPricePaise(a)
      );
    }

    return list;
  }, [
    products,
    currentCategory,
    selectedSub,
    dietary,
    availableOnly,
    excludeAllergen,
    q,
    sort,
  ]);

  const totalPages = Math.max(
    1,
    Math.ceil(filteredProducts.length / PAGE_SIZE)
  );

  const pagedProducts = filteredProducts.slice(
    (page - 1) * PAGE_SIZE,
    page * PAGE_SIZE
  );

  // Filter controls shared by desktop and mobile
  const filterControls = (
    <div className="space-y-6">

      {/* Search */}
      <div>
        <label
          htmlFor="menu-search"
          className="block text-xs font-bold uppercase tracking-wide text-[#245438] mb-2"
        >
          Search Dishes
        </label>

        <div className="relative">
          <Input
            id="menu-search"
            type="search"
            placeholder="Name, ingredient..."
            value={q}
            onChange={(e) => updateParam('q', e.target.value)}
          />

          <Search
            className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#65836D] pointer-events-none"
          />
        </div>
      </div>

      {/* Subcategory */}
      {subcategories.length > 0 && (
        <div>
          <label
            htmlFor="menu-sub"
            className="block text-xs font-bold uppercase tracking-wide text-[#245438] mb-2"
          >
            Subcategory
          </label>

          <Select
            id="menu-sub"
            value={selectedSub}
            onChange={(e) =>
              updateParam('sub', e.target.value)
            }
          >
            <option value="all">All Types</option>

            {subcategories.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </Select>
        </div>
      )}

      {/* Dietary preference */}
      <div>
        <label
          htmlFor="menu-diet"
          className="block text-xs font-bold uppercase tracking-wide text-[#245438] mb-2"
        >
          Dietary Preference
        </label>

        <Select
          id="menu-diet"
          value={dietary}
          onChange={(e) =>
            updateParam('dietary', e.target.value)
          }
        >
          <option value="all">All</option>
          <option value="veg">Veg</option>
          <option value="vegan">Vegan</option>
          <option value="egg">Eggetarian</option>
          <option value="non_veg">Non-Veg</option>
        </Select>
      </div>

      {/* Allergen filter */}
      {allDisclosedAllergens.length > 0 && (
        <div>
          <label
            htmlFor="menu-alg"
            className="block text-xs font-bold uppercase tracking-wide text-[#245438] mb-2"
          >
            Exclude Disclosed Allergen
          </label>

          <Select
            id="menu-alg"
            value={excludeAllergen}
            onChange={(e) =>
              updateParam('excludeAllergen', e.target.value)
            }
          >
            <option value="">No exclusion</option>

            {allDisclosedAllergens.map((a) => (
              <option key={a} value={a}>
                Exclude {a}
              </option>
            ))}
          </Select>

          <p className="mt-2 text-[11px] leading-relaxed text-[#788579]">
            Based on verified disclosures only; missing values do
            not imply allergen-free.
          </p>
        </div>
      )}

      {/* Availability */}
      <div className="pt-2 border-t border-[#E8E8D9]">
        <Checkbox
          id="menu-avail"
          label="In stock / Available only"
          checked={availableOnly}
          onChange={(e) =>
            updateParam(
              'available',
              e.target.checked ? '1' : '0'
            )
          }
        />
      </div>

      <button
        type="button"
        onClick={() => setSearchParams({})}
        className="text-sm font-semibold text-[#2D693D] hover:text-[#E99B13] transition-colors"
      >
        Clear all filters
      </button>
    </div>
  );

  return (
    <main className="min-h-screen bg-[#FAF9F1]">

      {/* HERO SECTION */}
      <section className="relative overflow-hidden bg-gradient-to-r from-[#F5F2DF] via-[#F8F6E9] to-[#E8EEDB]">

        <div className="max-w-[1450px] mx-auto px-5 sm:px-8 lg:px-12 py-10 lg:py-12">

          <div className="grid grid-cols-1 lg:grid-cols-2 items-center gap-8">

            <div className="relative z-10">

              <div className="inline-flex items-center gap-2 rounded-full bg-[#E3EEDB] px-4 py-2 text-xs font-bold text-[#28613A] mb-5">
                <Leaf className="w-4 h-4" />
                FRESHNESS, NATURALLY
              </div>

              <h1 className="font-heading text-4xl sm:text-5xl lg:text-6xl font-extrabold text-[#214A2C] leading-[1.12]">
                {currentCategory
                  ? currentCategory.name
                  : mode === 'search'
                    ? 'Find Your Favourite'
                    : 'Our Menu'}
                <span className="block text-[#71934B]">
                  Fresh & Delicious
                </span>
              </h1>

              <p className="mt-5 max-w-xl text-base sm:text-lg text-[#64745D] leading-relaxed">
                {currentCategory?.description ||
                  'Explore freshly prepared meals and beverages. Discover delicious choices made for a healthier lifestyle.'}
              </p>

              <div className="flex flex-wrap gap-3 mt-7">

                <a
                  href="#menu-products"
                  className="inline-flex items-center gap-2 rounded-full bg-[#F3A712] hover:bg-[#E99500] text-[#172C19] px-7 py-3.5 font-bold text-sm shadow-md transition-all hover:-translate-y-0.5"
                >
                  Explore Menu
                  <ArrowRight className="w-4 h-4" />
                </a>

                <Link
                  to="/offers"
                  className="inline-flex items-center gap-2 rounded-full border border-[#B7C6A6] bg-white/70 hover:bg-white text-[#285238] px-6 py-3.5 font-bold text-sm transition-all"
                >
                  View Offers
                </Link>

              </div>

              <div className="flex flex-wrap gap-6 mt-8">

                <div className="flex items-center gap-2">
                  <span className="w-9 h-9 rounded-full bg-white flex items-center justify-center text-[#2E6C3C]">
                    <Leaf className="w-5 h-5" />
                  </span>
                  <span className="text-xs font-semibold text-[#39573B]">
                    Fresh Choices
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <span className="w-9 h-9 rounded-full bg-white flex items-center justify-center text-[#2E6C3C]">
                    <Truck className="w-5 h-5" />
                  </span>
                  <span className="text-xs font-semibold text-[#39573B]">
                    Fast Delivery
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <span className="w-9 h-9 rounded-full bg-white flex items-center justify-center text-[#2E6C3C]">
                    <ShieldCheck className="w-5 h-5" />
                  </span>
                  <span className="text-xs font-semibold text-[#39573B]">
                    Secure Shopping
                  </span>
                </div>

              </div>
            </div>

            <div className="relative">
              <div className="absolute inset-4 rounded-full bg-[#DCE9C8] blur-3xl opacity-70" />

              {currentCategory?.banner_url || banners?.[0]?.image_url ? (
                <img
                  src={currentCategory?.banner_url || banners?.[0]?.image_url}
                  alt={currentCategory?.name || banners?.[0]?.alt_text || 'Freshora menu'}
                  className="relative w-full h-[260px] sm:h-[340px] lg:h-[370px] object-cover rounded-[32px] shadow-xl"
                />
              ) : (
                <img
                  src="/images/hero-fresh-bowls.jpg"
                  alt={currentCategory?.name || 'Freshora freshly prepared bowls and juices'}
                  className="relative w-full h-[260px] sm:h-[340px] lg:h-[370px] object-cover rounded-[32px] shadow-xl"
                />
              )}

              <div className="absolute bottom-5 left-5 rounded-2xl bg-white/90 backdrop-blur-sm px-5 py-3 shadow-lg">
                <p className="text-xs font-semibold text-[#78916B]">
                  FRESHORA SPECIAL
                </p>
                <p className="font-heading text-lg font-extrabold text-[#245438]">
                  Eat Healthy, Live Better
                </p>
              </div>

            </div>

          </div>
        </div>
      </section>

      {/* MAIN MENU CONTENT */}
      <section className="max-w-[1450px] mx-auto px-5 sm:px-8 lg:px-12 py-10">

        {/* CATEGORY HEADING */}
        <div className="text-center mb-7">
          <div className="inline-flex items-center justify-center gap-2 text-[#789B4D]">
            <Leaf className="w-5 h-5" />
            <span className="text-xs uppercase tracking-[0.22em] font-bold">
              Discover Freshness
            </span>
            <Leaf className="w-5 h-5" />
          </div>

          <h2 className="font-heading text-3xl sm:text-4xl font-extrabold text-[#23472C] mt-2">
            Shop by Category
          </h2>

          <p className="text-sm text-[#788579] mt-2">
            Explore our delicious range of fresh and healthy choices
          </p>
        </div>

        {/* CATEGORY PILLS */}
        {parentCategories.length > 0 && (
          <div className="flex items-center gap-3 overflow-x-auto pb-4 mb-7">

            <Link
              to="/menu"
              className={`shrink-0 rounded-full px-6 py-3 text-sm font-bold transition-all ${
                !currentCategory
                  ? 'bg-[#245A32] text-white shadow-md'
                  : 'bg-white border border-[#E5E7D9] text-[#36583B] hover:bg-[#EAF0E2]'
              }`}
            >
              All Categories
            </Link>

            {parentCategories.map((c) => (
              <Link
                key={c.id}
                to={`/category/${c.slug}`}
                className={`shrink-0 rounded-full px-6 py-3 text-sm font-bold transition-all ${
                  currentCategory?.id === c.id
                    ? 'bg-[#245A32] text-white shadow-md'
                    : 'bg-white border border-[#E5E7D9] text-[#36583B] hover:bg-[#EAF0E2]'
                }`}
              >
                {c.name}
              </Link>
            ))}

          </div>
        )}

        {/* FILTER AND PRODUCTS */}
        <div
          id="menu-products"
          className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start"
        >

          {/* DESKTOP FILTER SIDEBAR */}
          <aside className="hidden lg:block lg:col-span-3">
            <div className="rounded-[24px] border border-[#EAE8D9] bg-white p-6 shadow-sm sticky top-24">

              <div className="flex items-center gap-3 border-b border-[#EEEEDF] pb-4 mb-5">
                <SlidersHorizontal className="w-5 h-5 text-[#347045]" />

                <h2 className="font-heading text-xl font-extrabold text-[#244B30]">
                  Filters
                </h2>
              </div>

              {filterControls}

            </div>
          </aside>

          {/* PRODUCT AREA */}
          <div className="lg:col-span-9 min-w-0">

            {/* PRODUCT TOOLBAR */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">

              <div>
                <h2 className="font-heading text-2xl font-extrabold text-[#244B30]">
                  {currentCategory?.name ||
                    (mode === 'search' ? 'Search Results' : 'Fresh Picks For You')}
                </h2>

                <p
                  className="text-sm text-[#829080] mt-1"
                  aria-live="polite"
                >
                  Showing {filteredProducts.length} product(s)
                </p>
              </div>

              <div className="flex items-center gap-3">

                <Button
                  variant="secondary"
                  size="sm"
                  className="lg:hidden"
                  onClick={() => setMobileFiltersOpen(true)}
                >
                  <SlidersHorizontal className="w-4 h-4" />
                  Filters
                </Button>

                <div className="min-w-[170px]">
                  <Select
                    aria-label="Sort products"
                    value={sort}
                    onChange={(e) =>
                      updateParam('sort', e.target.value)
                    }
                  >
                    <option value="default">Sort: Featured</option>
                    <option value="price_asc">Price: Low to High</option>
                    <option value="price_desc">Price: High to Low</option>
                    <option value="name_asc">Name: A to Z</option>
                  </Select>
                </div>

              </div>
            </div>

            {/* CATEGORY PAUSED NOTICE */}
            {currentCategory?.is_paused && (
              <div className="mb-5 rounded-xl bg-red-50 border border-red-100 px-4 py-3 text-sm font-semibold text-red-700">
                This category is temporarily paused for new orders.
              </div>
            )}

            {/* LOADING */}
            {loading && (
              <ProductGridSkeleton count={8} />
            )}

            {/* ERROR */}
            {!loading && error && (
              <ErrorState message={error} />
            )}

            {/* EMPTY */}
            {!loading && !error && pagedProducts.length === 0 && (
              <div className="rounded-3xl bg-white border border-[#EAE8D9] p-8">
                <EmptyState
                  title="No matching dishes found"
                  description="Try clearing a filter or check back once more dishes are published."
                  action={
                    <Button
                      variant="secondary"
                      onClick={() => setSearchParams({})}
                    >
                      Reset Filters
                    </Button>
                  }
                />
              </div>
            )}

            {/* PRODUCT GRID */}
            {!loading && !error && pagedProducts.length > 0 && (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-5">

                  {pagedProducts.map((prod) => (
                    <div
                      key={prod.id}
                      className="min-w-0 rounded-[22px] bg-white border border-[#ECE9DB] shadow-sm hover:shadow-lg hover:-translate-y-1 transition-all duration-300 overflow-hidden"
                    >
                      <ProductCard
                        product={prod}
                        category={catMap[prod.category_id]}
                        variant="tile"
                        onQuickView={setQuickViewProduct}
                        isCompared={compareIds.includes(prod.id)}
                        onToggleCompare={(p) =>
                          setCompareIds((prev) =>
                            prev.includes(p.id)
                              ? prev.filter((id) => id !== p.id)
                              : prev.length >= 3
                                ? prev
                                : [...prev, p.id]
                          )
                        }
                      />
                    </div>
                  ))}

                </div>

                {/* PAGINATION */}
                {totalPages > 1 && (
                  <div className="mt-10 flex items-center justify-center gap-3">

                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={page <= 1}
                      onClick={() =>
                        updateParam('page', page - 1)
                      }
                    >
                      Previous
                    </Button>

                    <span className="text-sm font-bold text-[#31563A] px-3">
                      Page {page} of {totalPages}
                    </span>

                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={page >= totalPages}
                      onClick={() =>
                        updateParam('page', page + 1)
                      }
                    >
                      Next
                    </Button>

                  </div>
                )}
              </>
            )}

          </div>
        </div>

        {/* PROMOTIONAL BANNER */}
        <section className="mt-12 relative overflow-hidden rounded-[26px] bg-gradient-to-r from-[#183C22] via-[#24562E] to-[#376D37] min-h-[190px] flex items-center">

          <div className="relative z-10 p-7 sm:p-10 max-w-2xl">

            <span className="inline-flex items-center gap-2 rounded-full bg-[#F6C54A] text-[#263B1D] px-4 py-1.5 text-xs font-extrabold mb-4">
              <Sparkles className="w-4 h-4" />
              SPECIAL OFFER
            </span>

            <h2 className="font-heading text-3xl sm:text-4xl font-extrabold text-white">
              Fresh Choices.
              <span className="text-[#F7D66D]"> Great Deals!</span>
            </h2>

            <p className="text-sm sm:text-base text-green-100 mt-2">
              Discover something delicious and make every meal special.
            </p>

            <Link
              to="/offers"
              className="inline-flex items-center gap-2 mt-5 rounded-full bg-[#F5B51B] hover:bg-[#FFC83D] text-[#1E3B21] px-6 py-3 text-sm font-extrabold transition-all"
            >
              Explore Offers
              <ArrowRight className="w-4 h-4" />
            </Link>

          </div>

          <div className="hidden md:block absolute right-0 top-0 h-full w-[43%]">
            <img
              src="/images/kitchen-craft-juices.jpg"
              alt="Fresh cold-pressed juices and vegetable wraps"
              loading="lazy"
              className="w-full h-full object-cover opacity-90"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-[#24562E] via-[#24562E]/35 to-transparent" />
          </div>

        </section>

      </section>

      {/* MOBILE FILTER DRAWER */}
      {mobileFiltersOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden flex"
          role="dialog"
          aria-modal="true"
          aria-label="Menu Filters"
        >

          <div
            className="fixed inset-0 bg-[#142C1B]/60 backdrop-blur-sm"
            onClick={() => setMobileFiltersOpen(false)}
          />

          <div className="relative z-10 ml-auto w-80 max-w-[90vw] h-full bg-[#FAF9F1] p-6 overflow-y-auto shadow-2xl">

            <div className="flex items-center justify-between pb-5 border-b border-[#E5E5D8] mb-6">

              <div>
                <p className="text-xs font-bold uppercase tracking-widest text-[#71934B]">
                  FRESHORA
                </p>

                <h2 className="font-heading text-xl font-extrabold text-[#244B30]">
                  Filters
                </h2>
              </div>

              <button
                type="button"
                onClick={() => setMobileFiltersOpen(false)}
                aria-label="Close filters"
                className="w-9 h-9 rounded-full bg-white flex items-center justify-center hover:bg-[#E8EEDB]"
              >
                <X className="w-5 h-5 text-[#244B30]" />
              </button>

            </div>

            {filterControls}

            <Button
              className="w-full mt-7"
              onClick={() => setMobileFiltersOpen(false)}
            >
              Apply Filters
            </Button>

          </div>
        </div>
      )}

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
    </main>
  );
}
