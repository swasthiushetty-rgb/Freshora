import { useEffect, useState } from 'react';
import { Copy, Tag } from 'lucide-react';
import { useDocumentMeta } from '../../lib/seo/useDocumentMeta';
import { formatISTDateTime, formatPaiseToINR } from '../../lib/formatting/formatters';
import { fetchPublicOffers } from '../../services/catalogService';
import { useToast } from '../../components/ui/ToastContext';
import { Badge, Button, EmptyState, ErrorState, LoadingState } from '../../components/ui/Primitives';

export function OffersPage() {
  useDocumentMeta({
    title: 'Active Offers & Coupons',
    description: 'View valid promotional codes and meal offers currently available at Freshora.',
  });

  const toast = useToast();
  const [offers, setOffers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    fetchPublicOffers()
      .then((data) => setOffers(data || []))
      .catch((err) => setError(err.message || 'Unable to load offers.'))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <h1 className="font-heading text-3xl font-extrabold text-navy mb-2">Active Offers</h1>
      <p className="text-sm text-muted mb-8">
        Apply eligible codes at checkout. All discounts and limits are verified server-side.
      </p>

      {loading && <LoadingState />}
      {!loading && error && <ErrorState message={error} />}
      {!loading && !error && offers.length === 0 && (
        <EmptyState
          title="No active promotions right now"
          description="Check back soon for seasonal Freshora offers."
        />
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {offers.map((offer) => (
          <div
            key={offer.id}
            className="rounded-3xl border border-beige bg-white p-6 flex flex-col justify-between gap-4"
          >
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-mono font-extrabold text-lg text-navy bg-yellow-pale px-3 py-1 rounded-xl">
                  <Tag className="w-4 h-4" aria-hidden="true" />
                  {offer.code}
                </span>
                <Badge tone="success">
                  {offer.discount_type === 'percentage'
                    ? `${offer.discount_value}% OFF`
                    : `${formatPaiseToINR(offer.discount_value)} OFF`}
                </Badge>
              </div>
              <p className="text-sm text-body">{offer.description || 'Valid on eligible orders.'}</p>
              <p className="text-xs text-muted">
                Min order: {formatPaiseToINR(offer.min_order_paise)}
                {offer.max_discount_paise
                  ? ` • Max discount ${formatPaiseToINR(offer.max_discount_paise)}`
                  : ''}
                {offer.ends_at ? ` • Valid until ${formatISTDateTime(offer.ends_at)}` : ''}
              </p>
            </div>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                navigator.clipboard?.writeText(offer.code);
                toast.success(`Copied ${offer.code}`);
              }}
            >
              <Copy className="w-3.5 h-3.5" aria-hidden="true" />
              Copy Code
            </Button>
          </div>
        ))}
      </div>
    </div>
  );
}
