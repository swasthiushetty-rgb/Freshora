import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, ChefHat, RefreshCw } from 'lucide-react';
import { supabase } from '../../lib/supabase/client';
import { formatISTDateTime } from '../../lib/formatting/formatters';
import { PERMISSIONS } from '../../lib/permissions/permissions';
import { useStaffAuth } from '../staff-auth/StaffAuthContext';
import { useToast } from '../../components/ui/ToastContext';
import {
  Badge,
  Button,
  EmptyState,
  ErrorState,
  LoadingState,
  PageHeader,
  StatusBadge,
} from '../../components/ui/Primitives';

export function KitchenQueuePage() {
  const { can } = useStaffAuth();
  const toast = useToast();
  const canStart = can(PERMISSIONS.KITCHEN_PREP_START) || can(PERMISSIONS.ORDERS_UPDATE_PREP);
  const canComplete = can(PERMISSIONS.KITCHEN_PREP_COMPLETE) || can(PERMISSIONS.ORDERS_MARK_READY);

  const [queue, setQueue] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [busyId, setBusyId] = useState(null);

  const loadQueue = useCallback(async () => {
    if (!supabase) return;
    setLoading(true);
    setError(null);
    try {
      const { data, error: err } = await supabase.rpc('get_staff_orders_queue', { p_mode: 'kitchen' });
      if (err) throw err;
      setQueue(data || []);
    } catch (err) {
      setError(err.message || 'Unable to load kitchen queue.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadQueue();
  }, [loadQueue]);

  const handleMove = async (orderId, toStatus) => {
    setBusyId(orderId);
    try {
      const { error: err } = await supabase.rpc('staff_transition_order_status', {
        p_order_id: orderId,
        p_to_status: toStatus,
        p_note: `Kitchen moved order to ${toStatus}.`,
      });
      if (err) throw err;
      toast.success(`Order moved to ${toStatus}.`);
      await loadQueue();
    } catch (err) {
      toast.error(err.message || 'Could not update preparation status.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div>
      <PageHeader
        title="Kitchen Preparation Queue"
        description="Shows active accepted, preparing, and ready orders with item customizations and verified allergens only. Customer PII and payment totals are hidden."
        actions={
          <Button variant="secondary" size="sm" onClick={loadQueue} disabled={loading}>
            <RefreshCw className="w-4 h-4" aria-hidden="true" />
            Refresh Queue
          </Button>
        }
      />

      {loading && <LoadingState message="Loading kitchen tickets..." />}
      {!loading && error && <ErrorState message={error} onRetry={loadQueue} />}
      {!loading && !error && queue.length === 0 && (
        <EmptyState
          title="Kitchen queue is clear"
          description="Accepted orders ready for preparation will appear here."
        />
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
        {queue.map((ord) => (
          <article
            key={ord.id}
            className="rounded-3xl border border-beige bg-white p-5 flex flex-col justify-between gap-4 shadow-sm"
          >
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-mono text-lg font-extrabold text-navy">{ord.order_number}</p>
                  <p className="text-xs text-muted">{formatISTDateTime(ord.created_at)}</p>
                </div>
                <StatusBadge status={ord.status} />
              </div>

              {ord.order_type === 'scheduled' && (
                <Badge tone="info">Scheduled: {formatISTDateTime(ord.scheduled_for)}</Badge>
              )}

              <ul className="divide-y divide-beige border-t border-b border-beige py-1 text-sm">
                {(ord.items || []).map((item) => (
                  <li key={item.id} className="py-2 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-navy">
                        {item.quantity} × {item.product_name_snapshot}
                      </span>
                      {item.dietary_type_snapshot && (
                        <Badge tone={item.dietary_type_snapshot === 'non_veg' ? 'non_veg' : 'veg'}>
                          {item.dietary_type_snapshot.replace('_', '-')}
                        </Badge>
                      )}
                    </div>
                    {item.options?.length > 0 && (
                      <p className="text-xs text-body">
                        {item.options.map((o) => `${o.group}: ${o.name}`).join(' • ')}
                      </p>
                    )}
                    {item.combo_items_snapshot?.length > 0 && (
                      <p className="text-xs text-muted">
                        Combo items:{' '}
                        {item.combo_items_snapshot
                          .map((ci) => `${ci.quantity}× ${ci.name}`)
                          .join(', ')}
                      </p>
                    )}
                    {item.prep_notes && (
                      <p className="text-xs text-navy bg-cream rounded px-2 py-0.5">
                        Recipe Note: {item.prep_notes}
                      </p>
                    )}
                    {item.allergens?.length > 0 && (
                      <p className="text-xs font-bold text-status-error flex items-center gap-1">
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        Allergens: {item.allergens.join(', ')}
                        {item.allergen_note ? ` (${item.allergen_note})` : ''}
                      </p>
                    )}
                    {item.allergen_verified === false && (!item.allergens || item.allergens.length === 0) && (
                      <p className="text-[11px] font-semibold text-amber-700">
                        Allergens: Not yet verified
                      </p>
                    )}
                  </li>
                ))}
              </ul>

              {ord.staff_prep_notes && (
                <p className="rounded-xl bg-yellow-pale/60 px-3 py-2 text-xs text-navy">
                  <strong>Prep Note:</strong> {ord.staff_prep_notes}
                </p>
              )}
            </div>

            <div className="pt-1 flex flex-wrap gap-2">
              {ord.status === 'accepted' && canStart && (
                <Button
                  size="lg"
                  className="w-full"
                  loading={busyId === ord.id}
                  onClick={() => handleMove(ord.id, 'preparing')}
                >
                  <ChefHat className="w-4 h-4" aria-hidden="true" />
                  Start Preparing
                </Button>
              )}
              {ord.status === 'preparing' && canComplete && (
                <Button
                  size="lg"
                  variant="accent"
                  className="w-full"
                  loading={busyId === ord.id}
                  onClick={() => handleMove(ord.id, 'ready')}
                >
                  <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                  Mark Ready for Handoff
                </Button>
              )}
              {ord.status === 'ready' && (
                <p className="text-xs font-bold text-status-success w-full text-center py-2">
                  Ready for dispatch / pickup
                </p>
              )}
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
