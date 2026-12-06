import { useCallback, useEffect, useState } from 'react';
import { PauseCircle, PlayCircle, Plus } from 'lucide-react';
import { supabase } from '../../lib/supabase/client';
import {
  formatPaiseToINR,
  paiseToRupeesInput,
  rupeesInputToPaise,
} from '../../lib/formatting/formatters';
import { recordActivityLog } from '../../lib/activityLog';
import { PERMISSIONS } from '../../lib/permissions/permissions';
import { useAuth } from '../auth/AuthContext';
import { useToast } from '../../components/ui/ToastContext';
import { DataTable } from '../../components/tables/DataTable';
import {
  Badge,
  Button,
  Card,
  ErrorState,
  LoadingState,
  Modal,
  PageHeader,
  StatusBadge,
} from '../../components/ui/Primitives';
import { Checkbox, Field, Input, Select } from '../../components/forms/FormFields';

const EMPTY_ZONE = {
  id: null,
  name: '',
  zone_type: 'locality',
  feeRupees: '0.00',
  minOrderRupees: '0.00',
  freeAboveRupees: '',
  estimated_minutes_text: '',
  is_active: false,
};

const EMPTY_SLOT = {
  id: null,
  label: '',
  start_time: '12:00',
  end_time: '14:00',
  cutoff_minutes_before: 60,
  max_capacity: '',
  is_active: false,
};

export function DeliveryPage() {
  const { user, can } = useAuth();
  const toast = useToast();
  const canManageDelivery = can(PERMISSIONS.DELIVERY_MANAGE);
  const canPause = can(PERMISSIONS.DELIVERY_PAUSE) || canManageDelivery;

  const [pauseState, setPauseState] = useState({ is_paused: false, pause_message: '' });
  const [deliveryConfig, setDeliveryConfig] = useState({ is_enabled: false, kitchen_address: '' });
  const [zones, setZones] = useState([]);
  const [slots, setSlots] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [zoneModal, setZoneModal] = useState(false);
  const [zoneForm, setZoneForm] = useState(EMPTY_ZONE);
  const [slotModal, setSlotModal] = useState(false);
  const [slotForm, setSlotForm] = useState(EMPTY_SLOT);
  const [saving, setSaving] = useState(false);

  const loadDelivery = useCallback(async () => {
    if (!supabase) return;
    setLoading(true);
    setError(null);
    try {
      const [settingsRes, zoneRes, slotRes] = await Promise.all([
        supabase
          .from('business_settings')
          .select('key, value')
          .in('key', ['order_pause', 'delivery_config']),
        supabase.from('delivery_zones').select('*').order('name'),
        supabase.from('delivery_slots').select('*').order('start_time'),
      ]);
      if (settingsRes.error) throw settingsRes.error;
      const pauseRow = settingsRes.data?.find((r) => r.key === 'order_pause')?.value || {};
      const delRow = settingsRes.data?.find((r) => r.key === 'delivery_config')?.value || {};
      setPauseState({
        is_paused: Boolean(pauseRow.is_paused),
        pause_message: pauseRow.pause_message || '',
      });
      setDeliveryConfig({
        is_enabled: Boolean(delRow.is_enabled),
        kitchen_address: delRow.kitchen_address || '',
      });
      setZones(zoneRes.data || []);
      setSlots(slotRes.data || []);
    } catch (err) {
      setError(err.message || 'Unable to load delivery configuration.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDelivery();
  }, [loadDelivery]);

  const handleTogglePause = async () => {
    setSaving(true);
    try {
      const nextPaused = !pauseState.is_paused;
      const nextVal = {
        is_paused: nextPaused,
        pause_message: pauseState.pause_message.trim() || null,
        paused_at: nextPaused ? new Date().toISOString() : null,
      };
      const { error: err } = await supabase
        .from('business_settings')
        .update({ value: nextVal, updated_by: user?.id })
        .eq('key', 'order_pause');
      if (err) throw err;
      await recordActivityLog({
        actorId: user?.id,
        actorEmail: user?.email,
        action: nextPaused ? 'pause_orders' : 'resume_orders',
        entityType: 'business_settings',
        entityId: 'order_pause',
        metadata: nextVal,
      });
      setPauseState((s) => ({ ...s, is_paused: nextPaused }));
      toast.success(nextPaused ? 'New orders paused.' : 'New orders resumed.');
    } catch (err) {
      toast.error(err.message || 'Failed to update order pause status.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveZone = async (e) => {
    e.preventDefault();
    if (!zoneForm.name.trim()) return;
    setSaving(true);
    try {
      const payload = {
        name: zoneForm.name.trim(),
        zone_type: zoneForm.zone_type,
        delivery_fee_paise: rupeesInputToPaise(zoneForm.feeRupees) ?? 0,
        min_order_paise: rupeesInputToPaise(zoneForm.minOrderRupees) ?? 0,
        free_delivery_above_paise:
          zoneForm.freeAboveRupees !== '' ? rupeesInputToPaise(zoneForm.freeAboveRupees) : null,
        estimated_minutes_text: zoneForm.estimated_minutes_text.trim(),
        is_active: Boolean(zoneForm.is_active),
      };
      if (zoneForm.id) {
        const { error: err } = await supabase
          .from('delivery_zones')
          .update(payload)
          .eq('id', zoneForm.id);
        if (err) throw err;
      } else {
        const { error: err } = await supabase.from('delivery_zones').insert(payload);
        if (err) throw err;
      }
      toast.success('Delivery zone saved.');
      setZoneModal(false);
      await loadDelivery();
    } catch (err) {
      toast.error(err.message || 'Failed to save delivery zone.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveSlot = async (e) => {
    e.preventDefault();
    if (!slotForm.label.trim()) return;
    setSaving(true);
    try {
      const payload = {
        label: slotForm.label.trim(),
        start_time: slotForm.start_time,
        end_time: slotForm.end_time,
        cutoff_minutes_before: Number(slotForm.cutoff_minutes_before) || 0,
        max_capacity: slotForm.max_capacity !== '' ? Number(slotForm.max_capacity) : null,
        is_active: Boolean(slotForm.is_active),
      };
      if (slotForm.id) {
        const { error: err } = await supabase
          .from('delivery_slots')
          .update(payload)
          .eq('id', slotForm.id);
        if (err) throw err;
      } else {
        const { error: err } = await supabase.from('delivery_slots').insert(payload);
        if (err) throw err;
      }
      toast.success('Pre-order delivery slot saved.');
      setSlotModal(false);
      await loadDelivery();
    } catch (err) {
      toast.error(err.message || 'Failed to save delivery slot.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <LoadingState />;
  if (error) return <ErrorState message={error} onRetry={loadDelivery} />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Delivery Settings & Order Pause"
        description="Configure local Mangaluru serviceability zones, pre-order slots, and emergency order pause controls. Do not activate unverified areas."
      />

      {!deliveryConfig.is_enabled && (
        <div className="rounded-2xl border border-yellow bg-yellow-pale/60 p-4 text-sm text-navy">
          <strong>Delivery Serviceability Unconfigured:</strong> Kitchen address and approved 5 km
          delivery rules are not yet finalized (<code>delivery_config.is_enabled = false</code>).
          Configure verified kitchen details in Business Settings before enabling zones.
        </div>
      )}

      <Card
        title="Global Order Intake Control"
        subtitle="Temporarily pause new incoming orders without corrupting already accepted orders."
      >
        <div className="flex flex-col sm:flex-row sm:items-end gap-4">
          <div className="flex-1">
            <Field id="pause-msg" label="Customer-Facing Pause Message (optional)">
              <Input
                id="pause-msg"
                placeholder="e.g. Kitchen is temporarily at full capacity. Reopening at 4:00 PM IST."
                value={pauseState.pause_message}
                onChange={(e) =>
                  setPauseState((s) => ({ ...s, pause_message: e.target.value }))
                }
                disabled={!canPause}
              />
            </Field>
          </div>
          {canPause && (
            <Button
              variant={pauseState.is_paused ? 'accent' : 'danger'}
              onClick={handleTogglePause}
              loading={saving}
            >
              {pauseState.is_paused ? (
                <>
                  <PlayCircle className="w-4 h-4" aria-hidden="true" />
                  Resume Orders
                </>
              ) : (
                <>
                  <PauseCircle className="w-4 h-4" aria-hidden="true" />
                  Pause All New Orders
                </>
              )}
            </Button>
          )}
        </div>
      </Card>

      <Card
        title="Delivery Zones"
        subtitle="Intended ~5 km radius from kitchen (Hampankatta, Kadri, Bejai, Kankanady only when verified)"
        actions={
          canManageDelivery && (
            <Button
              size="sm"
              onClick={() => {
                setZoneForm(EMPTY_ZONE);
                setZoneModal(true);
              }}
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              Add Zone
            </Button>
          )
        }
      >
        <DataTable
          rows={zones}
          emptyTitle="No delivery zones configured"
          emptyDescription="Add delivery zones only after kitchen location, fees, and serviceability rules are approved."
          columns={[
            { key: 'name', label: 'Zone Name' },
            {
              key: 'zone_type',
              label: 'Type',
              render: (r) => <Badge tone="info">{r.zone_type}</Badge>,
            },
            {
              key: 'delivery_fee_paise',
              label: 'Fee / Min Order',
              render: (r) =>
                `${formatPaiseToINR(r.delivery_fee_paise)} (Min ${formatPaiseToINR(r.min_order_paise)})`,
            },
            {
              key: 'is_active',
              label: 'Status',
              render: (r) => <StatusBadge status={r.is_active ? 'active' : 'inactive'} />,
            },
            ...(canManageDelivery
              ? [
                  {
                    key: 'actions',
                    label: 'Actions',
                    render: (r) => (
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => {
                          setZoneForm({
                            id: r.id,
                            name: r.name,
                            zone_type: r.zone_type,
                            feeRupees: paiseToRupeesInput(r.delivery_fee_paise),
                            minOrderRupees: paiseToRupeesInput(r.min_order_paise),
                            freeAboveRupees:
                              r.free_delivery_above_paise !== null
                                ? paiseToRupeesInput(r.free_delivery_above_paise)
                                : '',
                            estimated_minutes_text: r.estimated_minutes_text || '',
                            is_active: r.is_active,
                          });
                          setZoneModal(true);
                        }}
                      >
                        Edit
                      </Button>
                    ),
                  },
                ]
              : []),
          ]}
        />
      </Card>

      <Card
        title="Scheduled Pre-Order Slots"
        subtitle="Time windows, cutoff rules, and daily slot capacity"
        actions={
          canManageDelivery && (
            <Button
              size="sm"
              onClick={() => {
                setSlotForm(EMPTY_SLOT);
                setSlotModal(true);
              }}
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              Add Slot
            </Button>
          )
        }
      >
        <DataTable
          rows={slots}
          emptyTitle="No pre-order slots configured"
          emptyDescription="Add delivery slots once operating hours, cutoffs, and capacities are approved."
          columns={[
            { key: 'label', label: 'Slot Label' },
            {
              key: 'window',
              label: 'Window',
              render: (r) => `${r.start_time} – ${r.end_time}`,
            },
            {
              key: 'cutoff',
              label: 'Cutoff / Capacity',
              render: (r) =>
                `${r.cutoff_minutes_before} min before • Max ${r.max_capacity || 'Unlimited'}`,
            },
            {
              key: 'is_active',
              label: 'Status',
              render: (r) => <StatusBadge status={r.is_active ? 'active' : 'inactive'} />,
            },
            ...(canManageDelivery
              ? [
                  {
                    key: 'actions',
                    label: 'Actions',
                    render: (r) => (
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => {
                          setSlotForm({
                            ...r,
                            max_capacity: r.max_capacity ?? '',
                          });
                          setSlotModal(true);
                        }}
                      >
                        Edit
                      </Button>
                    ),
                  },
                ]
              : []),
          ]}
        />
      </Card>

      {/* Zone Modal */}
      <Modal
        open={zoneModal}
        onClose={() => setZoneModal(false)}
        title={zoneForm.id ? 'Edit Delivery Zone' : 'Add Delivery Zone'}
      >
        <form onSubmit={handleSaveZone} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field id="zn-name" label="Zone Name" required>
              <Input
                id="zn-name"
                value={zoneForm.name}
                onChange={(e) => setZoneForm((f) => ({ ...f, name: e.target.value }))}
              />
            </Field>
            <Field id="zn-type" label="Zone Model">
              <Select
                id="zn-type"
                value={zoneForm.zone_type}
                onChange={(e) => setZoneForm((f) => ({ ...f, zone_type: e.target.value }))}
              >
                <option value="locality">Locality</option>
                <option value="radius">Distance Radius</option>
                <option value="pincode">PIN Code</option>
              </Select>
            </Field>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Field id="zn-fee" label="Delivery Fee (₹)">
              <Input
                id="zn-fee"
                type="number"
                step="0.01"
                min="0"
                value={zoneForm.feeRupees}
                onChange={(e) => setZoneForm((f) => ({ ...f, feeRupees: e.target.value }))}
              />
            </Field>
            <Field id="zn-min" label="Min Order (₹)">
              <Input
                id="zn-min"
                type="number"
                step="0.01"
                min="0"
                value={zoneForm.minOrderRupees}
                onChange={(e) => setZoneForm((f) => ({ ...f, minOrderRupees: e.target.value }))}
              />
            </Field>
            <Field id="zn-free" label="Free Above (₹)">
              <Input
                id="zn-free"
                type="number"
                step="0.01"
                min="0"
                value={zoneForm.freeAboveRupees}
                onChange={(e) => setZoneForm((f) => ({ ...f, freeAboveRupees: e.target.value }))}
              />
            </Field>
          </div>
          <Field id="zn-eta" label="Estimated Delivery Window">
            <Input
              id="zn-eta"
              placeholder="e.g. 30–45 mins"
              value={zoneForm.estimated_minutes_text}
              onChange={(e) =>
                setZoneForm((f) => ({ ...f, estimated_minutes_text: e.target.value }))
              }
            />
          </Field>
          <Checkbox
            id="zn-active"
            label="Zone Active"
            checked={zoneForm.is_active}
            onChange={(e) => setZoneForm((f) => ({ ...f, is_active: e.target.checked }))}
          />
          <div className="flex justify-end gap-3 pt-4 border-t border-beige">
            <Button variant="secondary" onClick={() => setZoneModal(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              Save Zone
            </Button>
          </div>
        </form>
      </Modal>

      {/* Slot Modal */}
      <Modal
        open={slotModal}
        onClose={() => setSlotModal(false)}
        title={slotForm.id ? 'Edit Pre-Order Slot' : 'Add Pre-Order Slot'}
      >
        <form onSubmit={handleSaveSlot} className="space-y-4">
          <Field id="sl-label" label="Slot Label" required>
            <Input
              id="sl-label"
              placeholder="Lunch Window (12:00 PM – 2:00 PM)"
              value={slotForm.label}
              onChange={(e) => setSlotForm((f) => ({ ...f, label: e.target.value }))}
            />
          </Field>
          <div className="grid grid-cols-2 gap-4">
            <Field id="sl-start" label="Start Time" required>
              <Input
                id="sl-start"
                type="time"
                value={slotForm.start_time}
                onChange={(e) => setSlotForm((f) => ({ ...f, start_time: e.target.value }))}
              />
            </Field>
            <Field id="sl-end" label="End Time" required>
              <Input
                id="sl-end"
                type="time"
                value={slotForm.end_time}
                onChange={(e) => setSlotForm((f) => ({ ...f, end_time: e.target.value }))}
              />
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Field id="sl-cutoff" label="Cutoff (minutes before)">
              <Input
                id="sl-cutoff"
                type="number"
                min="0"
                value={slotForm.cutoff_minutes_before}
                onChange={(e) =>
                  setSlotForm((f) => ({ ...f, cutoff_minutes_before: e.target.value }))
                }
              />
            </Field>
            <Field id="sl-cap" label="Max Orders Capacity">
              <Input
                id="sl-cap"
                type="number"
                min="1"
                placeholder="Unlimited"
                value={slotForm.max_capacity}
                onChange={(e) => setSlotForm((f) => ({ ...f, max_capacity: e.target.value }))}
              />
            </Field>
          </div>
          <Checkbox
            id="sl-active"
            label="Slot Active"
            checked={slotForm.is_active}
            onChange={(e) => setSlotForm((f) => ({ ...f, is_active: e.target.checked }))}
          />
          <div className="flex justify-end gap-3 pt-4 border-t border-beige">
            <Button variant="secondary" onClick={() => setSlotModal(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              Save Slot
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
