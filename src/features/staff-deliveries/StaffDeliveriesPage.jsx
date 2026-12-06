import { useCallback, useEffect, useState } from 'react';
import { RefreshCw, Truck } from 'lucide-react';
import { supabase } from '../../lib/supabase/client';
import { formatISTDateTime } from '../../lib/formatting/formatters';
import { PERMISSIONS } from '../../lib/permissions/permissions';
import { useStaffAuth } from '../staff-auth/StaffAuthContext';
import { useToast } from '../../components/ui/ToastContext';
import {
  Button,
  EmptyState,
  ErrorState,
  LoadingState,
  Modal,
  PageHeader,
  StatusBadge,
} from '../../components/ui/Primitives';
import { Field, Input, Select } from '../../components/forms/FormFields';

export function StaffDeliveriesPage() {
  const { can } = useStaffAuth();
  const toast = useToast();
  const canUpdate = can(PERMISSIONS.DELIVERY_UPDATE_STATUS);

  const [deliveries, setDeliveries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [activeTarget, setActiveTarget] = useState(null);
  const [status, setStatus] = useState('picked_up');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);

  const loadDeliveries = useCallback(async () => {
    if (!supabase) return;
    setLoading(true);
    setError(null);
    try {
      const { data, error: err } = await supabase.rpc('get_staff_deliveries');
      if (err) throw err;
      setDeliveries(data || []);
    } catch (err) {
      setError(err.message || 'Unable to load assigned deliveries.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDeliveries();
  }, [loadDeliveries]);

  const handleUpdate = async (e) => {
    e.preventDefault();
    if (!activeTarget) return;
    setSaving(true);
    try {
      const { error: err } = await supabase.rpc('staff_update_delivery_status', {
        p_assignment_id: activeTarget.assignment_id,
        p_status: status,
        p_note: note.trim(),
      });
      if (err) throw err;
      toast.success(`Delivery marked ${status.replace('_', ' ')}.`);
      setActiveTarget(null);
      setNote('');
      await loadDeliveries();
    } catch (err) {
      toast.error(err.message || 'Delivery update failed.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="My Assigned Deliveries"
        description="Displays only deliveries assigned to you with minimum recipient details needed for handoff."
        actions={
          <Button variant="secondary" size="sm" onClick={loadDeliveries} disabled={loading}>
            <RefreshCw className="w-4 h-4" aria-hidden="true" />
            Refresh
          </Button>
        }
      />

      {loading && <LoadingState />}
      {!loading && error && <ErrorState message={error} onRetry={loadDeliveries} />}
      {!loading && !error && deliveries.length === 0 && (
        <EmptyState
          title="No assigned deliveries"
          description="Deliveries assigned to you by a Supervisor or Order Manager will appear here."
        />
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {deliveries.map((d) => (
          <article
            key={d.assignment_id}
            className="rounded-3xl border border-beige bg-white p-5 space-y-3 shadow-sm"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="font-mono text-lg font-extrabold text-navy">{d.order_number}</p>
                <p className="text-xs text-muted">Assigned: {formatISTDateTime(d.assigned_at)}</p>
              </div>
              <StatusBadge status={d.delivery_status} />
            </div>

            {d.address ? (
              <div className="rounded-2xl bg-cream border border-beige p-3.5 text-sm space-y-1">
                <p className="font-bold text-navy">{d.recipient_name || 'Recipient'}</p>
                <p className="text-body">
                  {d.address.line1}
                  {d.address.area ? `, ${d.address.area}` : ''} {d.address.pincode || ''}
                </p>
                {d.recipient_phone && (
                  <p className="text-xs text-muted">Contact: {d.recipient_phone}</p>
                )}
              </div>
            ) : (
              <p className="text-xs text-muted">Address view restricted for your role.</p>
            )}

            {d.attempt_note && (
              <p className="text-xs text-body">
                <strong>Note:</strong> {d.attempt_note}
              </p>
            )}

            {canUpdate && d.delivery_status !== 'delivered' && (
              <Button
                size="lg"
                variant="accent"
                className="w-full"
                onClick={() => {
                  setActiveTarget(d);
                  setStatus(d.delivery_status === 'assigned' ? 'picked_up' : 'delivered');
                  setNote('');
                }}
              >
                <Truck className="w-4 h-4" aria-hidden="true" />
                Update Delivery Status
              </Button>
            )}
          </article>
        ))}
      </div>

      <Modal
        open={Boolean(activeTarget)}
        onClose={() => setActiveTarget(null)}
        title={`Update Delivery — ${activeTarget?.order_number || ''}`}
      >
        <form onSubmit={handleUpdate} className="space-y-4">
          <Field id="dl-status" label="New Status">
            <Select id="dl-status" value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="picked_up">Picked Up</option>
              <option value="delivered">Delivered</option>
              <option value="failed_attempt">Failed Attempt</option>
            </Select>
          </Field>
          <Field
            id="dl-note"
            label="Delivery Note"
            required={status === 'failed_attempt'}
          >
            <Input
              id="dl-note"
              placeholder="e.g. Left with security or customer unreachable"
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </Field>
          <div className="flex justify-end gap-3 pt-4 border-t border-beige">
            <Button variant="secondary" onClick={() => setActiveTarget(null)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              Confirm Delivery Status
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
