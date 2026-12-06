import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { RefreshCw } from 'lucide-react';
import { supabase } from '../../lib/supabase/client';
import { formatISTDateTime } from '../../lib/formatting/formatters';
import { PERMISSIONS } from '../../lib/permissions/permissions';
import { useStaffAuth } from '../staff-auth/StaffAuthContext';
import { useToast } from '../../components/ui/ToastContext';
import { DataTable } from '../../components/tables/DataTable';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  LoadingState,
  PageHeader,
  StatusBadge,
} from '../../components/ui/Primitives';
import { Field, Input, Select, Textarea } from '../../components/forms/FormFields';

function getStaffAllowedTargets(currentStatus, can) {
  const candidates = [];
  if (currentStatus === 'pending') {
    if (can(PERMISSIONS.ORDERS_ACCEPT)) candidates.push('accepted');
    if (can(PERMISSIONS.ORDERS_CANCEL)) candidates.push('rejected', 'cancelled');
  } else if (currentStatus === 'accepted') {
    if (can(PERMISSIONS.ORDERS_UPDATE_PREP) || can(PERMISSIONS.KITCHEN_PREP_START)) {
      candidates.push('preparing');
    }
    if (can(PERMISSIONS.ORDERS_CANCEL)) candidates.push('cancelled');
  } else if (currentStatus === 'preparing') {
    if (can(PERMISSIONS.ORDERS_MARK_READY) || can(PERMISSIONS.KITCHEN_PREP_COMPLETE)) {
      candidates.push('ready');
    }
    if (can(PERMISSIONS.ORDERS_CANCEL)) candidates.push('cancelled');
  } else if (currentStatus === 'ready') {
    if (can(PERMISSIONS.DELIVERY_UPDATE_STATUS)) candidates.push('out_for_delivery', 'delivered');
    if (can(PERMISSIONS.ORDERS_CANCEL)) candidates.push('cancelled');
  } else if (currentStatus === 'out_for_delivery') {
    if (can(PERMISSIONS.DELIVERY_UPDATE_STATUS)) candidates.push('delivered');
    if (can(PERMISSIONS.ORDERS_CANCEL)) candidates.push('cancelled');
  }
  return [...new Set(candidates)];
}

export function StaffOrdersPage() {
  const [orders, setOrders] = useState([]);
  const [statusFilter, setStatusFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadQueue = useCallback(async () => {
    if (!supabase) return;
    setLoading(true);
    setError(null);
    try {
      const { data, error: err } = await supabase.rpc('get_staff_orders_queue', { p_mode: 'orders' });
      if (err) throw err;
      setOrders(data || []);
    } catch (err) {
      setError(err.message || 'Unable to load permitted order queue.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadQueue();
  }, [loadQueue]);

  const filtered =
    statusFilter === 'all' ? orders : orders.filter((o) => o.status === statusFilter);

  return (
    <div>
      <PageHeader
        title="Staff Order Queue"
        description="Shows only orders assigned to you or in your permitted operational queue. Payment totals and admin notes remain hidden."
        actions={
          <div className="flex items-center gap-2">
            <Select
              aria-label="Filter by order status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-44"
            >
              <option value="all">All Permitted</option>
              {['pending', 'accepted', 'preparing', 'ready', 'out_for_delivery', 'delivered', 'cancelled'].map(
                (s) => (
                  <option key={s} value={s}>
                    {s.replace(/_/g, ' ')}
                  </option>
                )
              )}
            </Select>
            <Button variant="secondary" size="sm" onClick={loadQueue} disabled={loading}>
              <RefreshCw className="w-4 h-4" aria-hidden="true" />
              Refresh
            </Button>
          </div>
        }
      />

      <DataTable
        rows={filtered}
        loading={loading}
        error={error}
        onRetry={loadQueue}
        emptyTitle="No orders in your queue"
        emptyDescription="Orders assigned to you or matching your queue permissions will appear here."
        columns={[
          {
            key: 'order_number',
            label: 'Order Ref',
            render: (r) => (
              <div>
                <p className="font-mono font-extrabold text-navy">{r.order_number}</p>
                <p className="text-xs text-muted">{formatISTDateTime(r.created_at)}</p>
              </div>
            ),
          },
          {
            key: 'customer_name',
            label: 'Recipient',
            render: (r) => r.customer_name || 'Restricted',
          },
          {
            key: 'order_type',
            label: 'Schedule',
            render: (r) =>
              r.order_type === 'scheduled' ? (
                <Badge tone="info">Scheduled: {formatISTDateTime(r.scheduled_for)}</Badge>
              ) : (
                <Badge tone="neutral">Immediate</Badge>
              ),
          },
          {
            key: 'status',
            label: 'Status',
            render: (r) => <StatusBadge status={r.status} />,
          },
          {
            key: 'actions',
            label: 'Actions',
            render: (r) => (
              <Link
                to={`/staff/orders/${r.id}`}
                className="inline-flex items-center justify-center rounded-full bg-navy px-4 py-2 text-xs font-bold text-white min-h-[38px]"
              >
                Open
              </Link>
            ),
          },
        ]}
      />
    </div>
  );
}

export function StaffOrderDetailPage() {
  const { orderId } = useParams();
  const { can } = useStaffAuth();
  const toast = useToast();

  const [order, setOrder] = useState(null);
  const [staffList, setStaffList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [targetStatus, setTargetStatus] = useState('');
  const [note, setNote] = useState('');
  const [reason, setReason] = useState('');
  const [prepNote, setPrepNote] = useState('');
  const [assignStaffId, setAssignStaffId] = useState('');
  const [assignDeliveryId, setAssignDeliveryId] = useState('');
  const [saving, setSaving] = useState(false);

  const loadOrder = useCallback(async () => {
    if (!supabase) return;
    setLoading(true);
    setError(null);
    try {
      const { data, error: err } = await supabase.rpc('get_staff_order_detail', {
        p_order_id: orderId,
      });
      if (err) throw err;
      setOrder(data);
      setPrepNote(data?.staff_prep_notes || '');
      const allowed = data ? getStaffAllowedTargets(data.status, can) : [];
      setTargetStatus(allowed[0] || '');

      if (can(PERMISSIONS.ORDERS_ASSIGN)) {
        const { data: profs } = await supabase
          .from('profiles')
          .select('id, full_name, email')
          .eq('is_active', true);
        setStaffList(profs || []);
      }
    } catch (err) {
      setError(err.message || 'Unable to load order detail.');
    } finally {
      setLoading(false);
    }
  }, [orderId, can]);

  useEffect(() => {
    loadOrder();
  }, [loadOrder]);

  const handleTransition = async (e) => {
    e.preventDefault();
    if (!targetStatus) return;
    setSaving(true);
    try {
      const { error: err } = await supabase.rpc('staff_transition_order_status', {
        p_order_id: order.id,
        p_to_status: targetStatus,
        p_note: note.trim() || null,
        p_reason: reason.trim() || null,
      });
      if (err) throw err;
      toast.success(`Order updated to ${targetStatus}.`);
      setNote('');
      setReason('');
      await loadOrder();
    } catch (err) {
      toast.error(err.message || 'Order status update failed.');
    } finally {
      setSaving(false);
    }
  };

  const handleSavePrepNote = async () => {
    setSaving(true);
    try {
      const { error: err } = await supabase.rpc('staff_add_order_prep_note', {
        p_order_id: order.id,
        p_note: prepNote,
      });
      if (err) throw err;
      toast.success('Staff preparation note saved.');
      await loadOrder();
    } catch (err) {
      toast.error(err.message || 'Failed to save prep note.');
    } finally {
      setSaving(false);
    }
  };

  const handleAssign = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const { error: err } = await supabase.rpc('staff_assign_order', {
        p_order_id: order.id,
        p_staff_user_id: assignStaffId || null,
        p_delivery_user_id: assignDeliveryId || null,
      });
      if (err) throw err;
      toast.success('Order assignment updated.');
      await loadOrder();
    } catch (err) {
      toast.error(err.message || 'Assignment failed.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <LoadingState />;
  if (error) return <ErrorState message={error} onRetry={loadOrder} />;
  if (!order) {
    return (
      <EmptyState
        title="Order not accessible"
        description="You do not have permission or assignment for this order."
      />
    );
  }

  const allowedTargets = getStaffAllowedTargets(order.status, can);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link to="/staff/orders" className="text-xs font-bold text-navy underline">
            &larr; Back to Order Queue
          </Link>
          <h1 className="text-2xl font-extrabold text-navy mt-1">Order {order.order_number}</h1>
          <p className="text-xs text-muted">
            {formatISTDateTime(order.created_at)}
            {order.customer_name ? ` • ${order.customer_name}` : ''}
            {order.customer_phone_masked ? ` (${order.customer_phone_masked})` : ''}
          </p>
        </div>
        <StatusBadge status={order.status} />
      </div>

      <Card title="Preparation Items & Verified Allergens">
        <ul className="divide-y divide-beige">
          {(order.items || []).map((item) => (
            <li key={item.id} className="py-3 space-y-1">
              <div className="flex items-center justify-between gap-2">
                <p className="font-bold text-navy">
                  {item.quantity} × {item.product_name_snapshot}
                </p>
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
                <p className="text-xs text-navy">
                  <strong>Recipe Prep Note:</strong> {item.prep_notes}
                </p>
              )}
              {item.allergens?.length > 0 && (
                <p className="text-xs font-bold text-status-error">
                  Verified Allergens: {item.allergens.join(', ')}
                  {item.allergen_note ? ` (${item.allergen_note})` : ''}
                </p>
              )}
              {item.allergen_verified === false && (!item.allergens || item.allergens.length === 0) && (
                <p className="text-xs text-amber-700">
                  Allergens: Not yet verified by Admin
                </p>
              )}
            </li>
          ))}
        </ul>
      </Card>

      {allowedTargets.length > 0 && (
        <Card title="Update Order Status">
          <form onSubmit={handleTransition} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field id="so-next" label="Permitted Next Status">
                <Select
                  id="so-next"
                  value={targetStatus}
                  onChange={(e) => setTargetStatus(e.target.value)}
                >
                  {allowedTargets.map((s) => (
                    <option key={s} value={s}>
                      {s.replace(/_/g, ' ')}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field id="so-note" label="Operational Note (optional)">
                <Input id="so-note" value={note} onChange={(e) => setNote(e.target.value)} />
              </Field>
            </div>
            {(targetStatus === 'cancelled' || targetStatus === 'rejected') && (
              <Field id="so-reason" label="Cancellation / Rejection Reason" required>
                <Input
                  id="so-reason"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                />
              </Field>
            )}
            <Button type="submit" size="lg" loading={saving}>
              Confirm Status Update
            </Button>
          </form>
        </Card>
      )}

      {can(PERMISSIONS.ORDERS_ADD_NOTE) && (
        <Card title="Staff Preparation Notes">
          <div className="space-y-3">
            <Textarea
              aria-label="Staff preparation notes"
              rows={2}
              value={prepNote}
              onChange={(e) => setPrepNote(e.target.value)}
            />
            <Button size="sm" variant="secondary" onClick={handleSavePrepNote} loading={saving}>
              Save Prep Note
            </Button>
          </div>
        </Card>
      )}

      {can(PERMISSIONS.ORDERS_ASSIGN) && (
        <Card title="Assign Staff / Delivery (Supervisor)">
          <form onSubmit={handleAssign} className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
            <Field id="as-staff" label="Assign Order/Kitchen Staff">
              <Select
                id="as-staff"
                value={assignStaffId}
                onChange={(e) => setAssignStaffId(e.target.value)}
              >
                <option value="">No change</option>
                {staffList.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.full_name || s.email}
                  </option>
                ))}
              </Select>
            </Field>
            <Field id="as-del" label="Assign Delivery Staff">
              <Select
                id="as-del"
                value={assignDeliveryId}
                onChange={(e) => setAssignDeliveryId(e.target.value)}
              >
                <option value="">No change</option>
                {staffList.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.full_name || s.email}
                  </option>
                ))}
              </Select>
            </Field>
            <Button type="submit" loading={saving}>
              Assign
            </Button>
          </form>
        </Card>
      )}

      <Card title="Status History">
        <ul className="space-y-2 text-xs">
          {(order.history || []).map((h, i) => (
            <li key={i} className="flex justify-between border-b border-beige pb-1">
              <span>
                <strong>{h.from_status || 'start'}</strong> &rarr; <strong>{h.to_status}</strong>
                {h.note ? ` — ${h.note}` : ''}
              </span>
              <span className="text-muted">{formatISTDateTime(h.created_at)}</span>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
