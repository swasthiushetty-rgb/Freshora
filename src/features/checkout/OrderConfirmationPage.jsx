import { Link, useLocation, useParams, useSearchParams } from 'react-router-dom';
import { CheckCircle2, Copy } from 'lucide-react';
import { useDocumentMeta } from '../../lib/seo/useDocumentMeta';
import { formatPaiseToINR } from '../../lib/formatting/formatters';
import { useToast } from '../../components/ui/ToastContext';
import { Button, StatusBadge } from '../../components/ui/Primitives';

export function OrderConfirmationPage() {
  useDocumentMeta({ title: 'Order Placed' });
  const { orderRef } = useParams();
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const toast = useToast();

  const result = location.state?.orderResult || null;
  const guestToken = result?.guest_tracking_token || searchParams.get('token');

  return (
    <div className="max-w-xl mx-auto px-4 py-12">
      <div className="rounded-3xl border border-beige bg-white p-7 sm:p-10 text-center space-y-5 shadow-sm">
        <div className="inline-flex rounded-full bg-status-success/10 p-3 text-status-success">
          <CheckCircle2 className="w-8 h-8" aria-hidden="true" />
        </div>
        <h1 className="font-heading text-3xl font-extrabold text-navy">Order Placed</h1>
        <p className="text-sm text-muted">
          Order Reference:{' '}
          <strong className="font-mono text-navy text-base">{orderRef}</strong>
        </p>

        <div className="flex justify-center gap-2">
          <StatusBadge status={result?.status || 'pending'} />
          <StatusBadge status={result?.payment_status || 'unpaid'} />
        </div>

        {result?.total_paise !== undefined && (
          <p className="text-lg font-extrabold text-navy">
            Order Total: {formatPaiseToINR(result.total_paise)}
          </p>
        )}

        <p className="text-xs text-muted">
          {result?.payment_status === 'paid'
            ? 'Payment received. Thank you! We are getting your order ready.'
            : result?.payment_status === 'cod_pending'
              ? 'Cash on Delivery: please pay when your order arrives.'
              : 'We have received your order.'}
        </p>

        {guestToken && (
          <div className="rounded-2xl border border-yellow bg-yellow-pale/50 p-4 text-left space-y-2 text-xs">
            <p className="font-bold text-navy">Save Your Private Guest Tracking Token</p>
            <p className="text-body">
              Because you checked out as a guest, use this order reference and token on the Track
              Order page. It cannot be retrieved later if lost.
            </p>
            <div className="flex items-center justify-between gap-2 rounded-xl bg-white border border-beige p-2.5 font-mono text-[11px] break-all">
              <span>{guestToken}</span>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => {
                  navigator.clipboard?.writeText(guestToken);
                  toast.success('Tracking token copied.');
                }}
              >
                <Copy className="w-3.5 h-3.5" aria-hidden="true" />
              </Button>
            </div>
            <Link
              to={`/track-order?order=${encodeURIComponent(orderRef)}&token=${encodeURIComponent(guestToken)}`}
              className="inline-block font-bold text-navy underline"
            >
              Open Guest Order Tracker &rarr;
            </Link>
          </div>
        )}

        <div className="flex flex-wrap justify-center gap-3 pt-2 print:hidden">
          <button
            type="button"
            onClick={() => window.print()}
            className="rounded-full bg-[#F6A81C] px-6 py-2.5 text-sm font-extrabold text-[#12365C] hover:bg-[#F6A81C]/90 transition-colors"
          >
            Download / Print Receipt (PDF)
          </button>
          <Link
            to={guestToken ? `/track-order?order=${encodeURIComponent(orderRef)}` : `/customer/orders/${encodeURIComponent(orderRef)}`}
            className="rounded-full bg-navy px-6 py-2.5 text-sm font-bold text-white"
          >
            Track Order
          </Link>
          <Link
            to="/menu"
            className="rounded-full border border-beige bg-cream px-6 py-2.5 text-sm font-bold text-navy"
          >
            Back to Menu
          </Link>
        </div>
      </div>
    </div>
  );
}