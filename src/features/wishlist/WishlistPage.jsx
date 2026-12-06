import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useDocumentMeta } from '../../lib/seo/useDocumentMeta';
import { fetchActiveCategories, fetchPublishedProducts } from '../../services/catalogService';
import { useWishlist } from './WishlistContext';
import { ProductCard } from '../../components/customer/ProductCard';
import { EmptyState, ErrorState, LoadingState } from '../../components/ui/Primitives';

export function WishlistPage() {
  useDocumentMeta({ title: 'My Wishlist' });
  const { productIds } = useWishlist();
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    Promise.all([fetchPublishedProducts(), fetchActiveCategories()])
      .then(([prods, cats]) => {
        setProducts(prods);
        setCategories(cats);
      })
      .catch((err) => setError(err.message || 'Unable to load saved items.'))
      .finally(() => setLoading(false));
  }, []);

  const catMap = {};
  categories.forEach((c) => {
    catMap[c.id] = c;
  });
  const savedProducts = products.filter((p) => productIds.includes(p.id));

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <h1 className="font-heading text-3xl font-extrabold text-navy mb-2">Saved Wishlist</h1>
      <p className="text-sm text-muted mb-6">
        Your saved Freshora meals and beverages. Sign in to sync across devices.
      </p>

      {loading && <LoadingState />}
      {!loading && error && <ErrorState message={error} />}
      {!loading && !error && savedProducts.length === 0 && (
        <EmptyState
          title="No saved items yet"
          description="Tap the heart icon on any dish to save it here."
          action={
            <Link
              to="/menu"
              className="inline-flex rounded-full bg-yellow px-6 py-3 text-sm font-extrabold text-navy"
            >
              Explore Menu
            </Link>
          }
        />
      )}
      {!loading && !error && savedProducts.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {savedProducts.map((p) => (
            <ProductCard key={p.id} product={p} category={catMap[p.category_id]} variant="tile" />
          ))}
        </div>
      )}
    </div>
  );
}
