import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { CheckCircle2, RotateCcw, Search, Star } from 'lucide-react';
import { supabase } from '../../lib/supabase/client';
import { useDocumentMeta } from '../../lib/seo/useDocumentMeta';
import { formatISTDateTime, formatPaiseToINR } from '../../lib/formatting/formatters';
import { useCart } from '../cart/CartContext';
import { useToast } from '../../components/ui/ToastContext';
import {
  Button,
  EmptyState,
  ErrorState,
  LoadingState,
  StatusBadge,
} from '../../components/ui/Primitives';
import { Field, Input, Select, Textarea } from '../../components/forms/FormFields';

const CUSTOMER_STATUS_LABELS = {
  pending: 'Order received (awaiting confirmation)',
  accepted: 'Accepted by Freshora kitchen',
  preparing: 'Freshly preparing your order',
  ready: 'Ready for dispatch',
  out_for_delivery: 'Out for delivery',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
  rejected: 'Unable to fulfill',
};

const TRACKER_STAGES = [
  { key: 'placed', label: 'ORDER PLACED' },
  { key: 'payment', label: 'PAYMENT CONFIRMED' },
  { key: 'accepted', label: 'ORDER ACCEPTED' },
  { key: 'preparing', label: 'PREPARING YOUR JUICE' },
  { key: 'ready', label: 'READY FOR PICKUP' },
  { key: 'out_for_delivery', label: 'OUT FOR DELIVERY' },
  { key: 'delivered', label: 'DELIVERED' },
];

function getStageIndex(status, paymentStatus) {
  const s = String(status || '').toLowerCase();
  if (s === 'delivered') return 6;
  if (s === 'out_for_delivery') return 5;
  if (s === 'ready') return 4;
  if (s === 'preparing') return 3;
  if (s === 'accepted' || s === 'confirmed') return 2;
  if (String(paymentStatus || '').toLowerCase() === 'paid') return 1;
  return 0;
}

function OrderStatusTimeline({ status, paymentStatus, history = [] }) {
  const currentIdx = getStageIndex(status, paymentStatus);
  return (
    <div className="rounded-2xl border border-beige bg-white p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-heading text-lg font-extrabold text-navy">Order Status</h2>
        <StatusBadge status={status} label={CUSTOMER_STATUS_LABELS[status] || status} />
      </div>
      <ol className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2 pt-1">
        {TRACKER_STAGES.map((stage, idx) => {
          const completed = idx < currentIdx;
          const current = idx === currentIdx;
          return (
            <li
              key={stage.key}
              className={`rounded-xl border p-2.5 text-[11px] font-bold flex items-center gap-1.5 ${
                current
                  ? 'border-[#F6A81C] bg-[#F6A81C]/15 text-[#12365C]'
                  : completed
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                    : 'border-beige bg-cream/40 text-muted'
              }`}
            >
              <CheckCircle2
                className={`w-3.5 h-3.5 shrink-0 ${
                  completed ? 'text-emerald-600' : current ? 'text-[#F6A81C]' : 'text-muted/50'
                }`}
                aria-hidden="true"
              />
              <span className="leading-tight">{stage.label}</span>
            </li>
          );
        })}
      </ol>
      {history.length === 0 ? (
        <p className="text-xs text-muted">Status timeline pending.</p>
      ) : (
        <ol className="space-y-3 border-l-2 border-yellow pl-4">
          {history.map((h, i) => (
            <li key={i} className="text-sm">
              <p className="font-bold text-navy">
                {CUSTOMER_STATUS_LABELS[h.to_status] || h.to_status}
              </p>
              <p className="text-xs text-muted">{formatISTDateTime(h.created_at)}</p>
              {h.note && <p className="text-xs text-body mt-0.5">{h.note}</p>}
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

export function OrderHistoryPage() {
  useDocumentMeta({ title: 'Order History' });
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!supabase) return;
    supabase
      .rpc('get_my_orders')
      .then(({ data, error: err }) => {
        if (err) throw err;
        setOrders(data || []);
      })
      .catch((err) => setError(err.message || 'Unable to load order history.'))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="max-w-[960px] mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div>
        <Link to="/account" className="text-xs font-bold text-navy underline">
          &larr; Back to Account
        </Link>
        <h1 className="font-heading text-3xl font-extrabold text-navy mt-1">Order History</h1>
      </div>

      {loading && <LoadingState />}
      {!loading && error && <ErrorState message={error} />}
      {!loading && !error && orders.length === 0 && (
        <EmptyState
          title="No orders yet"
          description="Your submitted Freshora orders will appear here."
          action={
            <Link to="/menu" className="inline-flex rounded-full bg-yellow px-6 py-2.5 text-sm font-extrabold text-navy">
              Explore Menu
            </Link>
          }
        />
      )}

      <div className="space-y-4">
        {orders.map((ord) => (
          <div
            key={ord.id}
            className="rounded-3xl border border-beige bg-white p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
          >
            <div className="space-y-1">
              <p className="font-mono font-extrabold text-navy">{ord.order_number}</p>
              <p className="text-xs text-muted">{formatISTDateTime(ord.created_at)}</p>
              <div className="flex flex-wrap gap-2 pt-1">
                <StatusBadge status={ord.status} />
                <StatusBadge status={ord.payment_status} />
              </div>
            </div>
            <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2">
              <p className="font-heading text-lg font-extrabold text-navy">
                {formatPaiseToINR(ord.total_paise)}
              </p>
              <Link
                to={`/account/orders/${encodeURIComponent(ord.order_number)}`}
                className="rounded-full bg-navy px-4 py-2 text-xs font-bold text-white"
              >
                Track &amp; Reorder
              </Link>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function OrderDetailTrackingPage() {
  const { orderRef } = useParams();
  useDocumentMeta({ title: `Order ${orderRef}` });
  const navigate = useNavigate();
  const { applyReorderItems } = useCart();
  const toast = useToast();

  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [reordering, setReordering] = useState(false);

  const [reviewProductId, setReviewProductId] = useState('');
  const [rating, setRating] = useState(5);
  const [reviewTitle, setReviewTitle] = useState('');
  const [reviewComment, setReviewComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  useEffect(() => {
    if (!supabase) return;
    supabase
      .rpc('get_my_order_detail', { p_order_number: orderRef })
      .then(({ data, error: err }) => {
        if (err) throw err;
        setOrder(data);
        if (data?.items?.[0]?.product_id) {
          setReviewProductId(data.items[0].product_id);
        }
      })
      .catch((err) => setError(err.message || 'Unable to load order details.'))
      .finally(() => setLoading(false));
  }, [orderRef]);

  useEffect(() => {
    if (!supabase || !order?.id) return undefined;
    const channel = supabase
      .channel(`order-track-${order.id}`)
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'orders',
          filter: `id=eq.${order.id}`,
        },
        (payload) => {
          if (payload?.new) {
            setOrder((prev) => (prev ? { ...prev, ...payload.new } : prev));
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [order?.id]);

  const handleReorder = async () => {
    if (!order?.items?.length) return;
    setReordering(true);
    try {
      await applyReorderItems(order.items);
      toast.success('Items added to your cart for price and availability review.');
      navigate('/cart');
    } catch (err) {
      toast.error(err.message || 'Could not reconstruct cart for reorder.');
    } finally {
      setReordering(false);
    }
  };

  const handleReviewSubmit = async (e) => {
    e.preventDefault();
    if (!reviewProductId || !order?.id) return;
    setSubmittingReview(true);
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      const { error: err } = await supabase.from('product_reviews').insert({
        product_id: reviewProductId,
        user_id: user.id,
        order_id: order.id,
        rating: Number(rating),
        title: reviewTitle.trim(),
        comment: reviewComment.trim(),
        status: 'pending',
      });
      if (err) throw err;
      toast.success('Review submitted for moderation!');
      setReviewTitle('');
      setReviewComment('');
    } catch (err) {
      toast.error(err.message || 'Unable to submit review (already reviewed or ineligible).');
    } finally {
      setSubmittingReview(false);
    }
  };

  if (loading) return <LoadingState />;
  if (error) return <div className="max-w-3xl mx-auto p-6"><ErrorState message={error} /></div>;
  if (!order) {
    return (
      <div className="max-w-3xl mx-auto p-8">
        <EmptyState title="Order not found" description="Verify your order reference." />
      </div>
    );
  }

  return (
    <div className="max-w-[900px] mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link to="/account/orders" className="text-xs font-bold text-navy underline">
            &larr; All Orders
          </Link>
          <h1 className="font-heading text-2xl sm:text-3xl font-extrabold text-navy mt-1">
            Order {order.order_number}
          </h1>
          <p className="text-xs text-muted">{formatISTDateTime(order.created_at)}</p>
        </div>
        <Button variant="accent" onClick={handleReorder} loading={reordering}>
          <RotateCcw className="w-4 h-4" aria-hidden="true" />
          Reorder to Cart (Review First)
        </Button>
      </div>

      <OrderStatusTimeline status={order.status} history={order.history || []} />

      <div className="rounded-2xl border border-beige bg-white p-5 space-y-4">
        <h2 className="font-heading text-lg font-extrabold text-navy">Ordered Items Snapshot</h2>
        <ul className="divide-y divide-beige text-sm">
          {(order.items || []).map((item) => (
            <li key={item.id} className="py-3 flex justify-between gap-3">
              <div>
                <p className="font-bold text-navy">
                  {item.quantity} × {item.product_name_snapshot}
                </p>
                {item.options?.length > 0 && (
                  <p className="text-xs text-muted">
                    {item.options.map((o) => `${o.option_group_name_snapshot}: ${o.option_name_snapshot}`).join(', ')}
                  </p>
                )}
              </div>
              <span className="font-bold text-navy">{formatPaiseToINR(item.line_total_paise)}</span>
            </li>
          ))}
        </ul>
        <div className="border-t border-beige pt-3 text-sm space-y-1">
          <div className="flex justify-between">
            <span className="text-muted">Subtotal</span>
            <span>{formatPaiseToINR(order.subtotal_paise)}</span>
          </div>
          {order.discount_paise > 0 && (
            <div className="flex justify-between text-status-success">
              <span>Discount</span>
              <span>-{formatPaiseToINR(order.discount_paise)}</span>
            </div>
          )}
          <div className="flex justify-between">
            <span className="text-muted">Delivery</span>
            <span>{formatPaiseToINR(order.delivery_fee_paise)}</span>
          </div>
          <div className="flex justify-between font-extrabold text-navy text-base pt-1">
            <span>Total</span>
            <span>{formatPaiseToINR(order.total_paise)}</span>
          </div>
        </div>
      </div>

      {order.status === 'delivered' && order.items?.length > 0 && (
        <form
          onSubmit={handleReviewSubmit}
          className="rounded-2xl border border-beige bg-white p-5 space-y-4"
        >
          <h2 className="font-heading text-lg font-extrabold text-navy flex items-center gap-2">
            <Star className="w-5 h-5 text-yellow fill-yellow" aria-hidden="true" />
            Rate Your Delivered Items
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field id="rev-prod" label="Dish">
              <Select
                id="rev-prod"
                value={reviewProductId}
                onChange={(e) => setReviewProductId(e.target.value)}
              >
                {order.items
                  .filter((i) => i.product_id)
                  .map((i) => (
                    <option key={i.id} value={i.product_id}>
                      {i.product_name_snapshot}
                    </option>
                  ))}
              </Select>
            </Field>
            <Field id="rev-rating" label="Rating (1–5)">
              <Select
                id="rev-rating"
                value={rating}
                onChange={(e) => setRating(e.target.value)}
              >
                {[5, 4, 3, 2, 1].map((n) => (
                  <option key={n} value={n}>
                    {n} Star{n > 1 ? 's' : ''}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
          <Field id="rev-title" label="Headline (optional)">
            <Input
              id="rev-title"
              value={reviewTitle}
              onChange={(e) => setReviewTitle(e.target.value)}
            />
          </Field>
          <Field id="rev-body" label="Your Review">
            <Textarea
              id="rev-body"
              rows={3}
              value={reviewComment}
              onChange={(e) => setReviewComment(e.target.value)}
            />
          </Field>
          <Button type="submit" loading={submittingReview}>
            Submit Review
          </Button>
        </form>
      )}
    </div>
  );
}

export function GuestTrackOrderPage() {
  useDocumentMeta({ title: 'Track Order' });
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [orderNumber, setOrderNumber] = useState(searchParams.get('order') || '');
  const [token] = useState(searchParams.get('token') || '');
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const performLookup = useCallback(
    async (ordNo, tok) => {
      const cleanId = String(ordNo || '').trim().toUpperCase();
      if (!cleanId) {
        setError('Please enter your Order ID');
        return;
      }
      if (!supabase) return;
      setLoading(true);
      setError(null);
      try {
        const {
          data: { user },
        } = await supabase.auth.getUser();

        if (user) {
          const { data: myOrder, error: myErr } = await supabase.rpc('get_my_order_detail', {
            p_order_number: cleanId,
          });
          if (!myErr && myOrder) {
            navigate(`/customer/orders/${encodeURIComponent(cleanId)}`);
            return;
          }
        }

        if (tok && tok.trim()) {
          const { data, error: err } = await supabase.rpc('get_guest_order_detail', {
            p_order_number: cleanId,
            p_tracking_token: tok.trim(),
          });
          if (err) throw err;
          if (data) {
            setOrder(data);
            return;
          }
        }

        setOrder(null);
        setError('Order not found. Please check your Order ID.');
      } catch (err) {
        setError(err.message || 'Order not found. Please check your Order ID.');
      } finally {
        setLoading(false);
      }
    },
    [navigate]
  );

  useEffect(() => {
    const qOrd = searchParams.get('order');
    const qTok = searchParams.get('token');
    if (qOrd && qTok) {
      performLookup(qOrd, qTok);
    }
  }, [searchParams, performLookup]);

  return (
    <div className="max-w-[800px] mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div>
        <h1 className="font-heading text-3xl font-extrabold text-navy">Track Order</h1>
        <p className="text-sm text-muted mt-1">
          Enter your order reference number to track your order. Signed-in customers can also view
          orders under{' '}
          <Link to="/customer/orders" className="font-bold text-navy underline">
            My Orders
          </Link>
          .
        </p>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          performLookup(orderNumber, token);
        }}
        className="rounded-3xl border border-beige bg-white p-6 space-y-4"
      >
        <div className="grid grid-cols-1 gap-4">
          <Field id="trk-ord" label="Order Reference" required>
            <Input
              id="trk-ord"
              placeholder="FRS-YYYYMMDD-XXXXXX"
              value={orderNumber}
              onChange={(e) => setOrderNumber(e.target.value)}
            />
          </Field>
        </div>
        <Button
          type="submit"
          loading={loading}
          disabled={loading}
          onClick={() => performLookup(orderNumber, token)}
        >
          <Search className="w-4 h-4" aria-hidden="true" />
          Check Status
        </Button>
      </form>

      {error && <ErrorState message={error} />}

      {order && (
        <div className="space-y-5">
          <OrderStatusTimeline status={order.status} history={order.history || []} />
          <div className="rounded-2xl border border-beige bg-white p-5 text-sm space-y-2">
            <p className="font-bold text-navy">
              Order {order.order_number} • Total {formatPaiseToINR(order.total_paise)}
            </p>
            <p className="text-xs text-muted">
              Delivery area: {order.delivery_area_summary?.area || 'Mangaluru'},{' '}
              {order.delivery_area_summary?.city || 'Mangaluru'}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
