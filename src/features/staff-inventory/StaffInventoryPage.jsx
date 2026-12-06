import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, ArrowUpDown } from 'lucide-react';
import { supabase } from '../../lib/supabase/client';
import { formatISTDateTime } from '../../lib/formatting/formatters';
import { PERMISSIONS } from '../../lib/permissions/permissions';
import { useStaffAuth } from '../staff-auth/StaffAuthContext';
import { useToast } from '../../components/ui/ToastContext';
import { DataTable } from '../../components/tables/DataTable';
import { Badge, Button, Modal, PageHeader, StatusBadge } from '../../components/ui/Primitives';
import { Field, Input, Select } from '../../components/forms/FormFields';

export function StaffInventoryPage() {
  const { can } = useStaffAuth();
  const toast = useToast();

  const canViewInv = can(PERMISSIONS.INVENTORY_VIEW) || can(PERMISSIONS.INVENTORY_ADJUST);
  const canAdjust = can(PERMISSIONS.INVENTORY_ADJUST);
  const canWaste = canAdjust || can(PERMISSIONS.INVENTORY_RECORD_WASTE);
  const canSoldOut = can(PERMISSIONS.PRODUCTS_UPDATE_SOLD_OUT) || can(PERMISSIONS.PRODUCTS_MANAGE);
  const canViewProducts = canSoldOut || can(PERMISSIONS.PRODUCTS_VIEW_OPERATIONAL);

  const [tab, setTab] = useState(canViewInv ? 'inventory' : 'availability');
  const [items, setItems] = useState([]);
  const [movements, setMovements] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Stock modal
  const [adjustTarget, setAdjustTarget] = useState(null);
  const [movementType, setMovementType] = useState('waste');
  const [qty, setQty] = useState('');
  const [reason, setReason] = useState('');

  // Sold-out modal (requires reason)
  const [soldTarget, setSoldTarget] = useState(null);
  const [soldReason, setSoldReason] = useState('');
  const [saving, setSaving] = useState(false);

  const loadAll = useCallback(async () => {
    if (!supabase) return;
    setLoading(true);
    setError(null);
    try {
      const promises = [];
      if (canViewInv) {
        promises.push(
          supabase
            .from('inventory_items')
            .select('*, units_of_measure(code)')
            .eq('is_active', true)
            .order('name')
            .then(({ data, error: e }) => {
              if (e) throw e;
              setItems(data || []);
            }),
          supabase
            .from('stock_movements')
            .select('*, inventory_items(name)')
            .order('created_at', { ascending: false })
            .limit(60)
            .then(({ data, error: e }) => {
              if (e) throw e;
              setMovements(data || []);
            })
        );
      }
      if (canViewProducts) {
        promises.push(
          supabase
            .from('products')
            .select('id, name, status, is_sold_out, dietary_type')
            .eq('status', 'active')
            .order('name')
            .then(({ data, error: e }) => {
              if (e) throw e;
              setProducts(data || []);
            })
        );
      }
      await Promise.all(promises);
    } catch (err) {
      setError(err.message || 'Unable to load operational stock data.');
    } finally {
      setLoading(false);
    }
  }, [canViewInv, canViewProducts]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleAdjust = async (e) => {
    e.preventDefault();
    const num = Number(qty);
    if (!Number.isFinite(num) || num === 0 || !reason.trim()) {
      toast.error('Non-zero quantity and audit reason are required.');
      return;
    }
    const delta =
      movementType === 'waste' || movementType === 'consumption'
        ? -Math.abs(num)
        : movementType === 'received'
          ? Math.abs(num)
          : num;

    setSaving(true);
    try {
      const { error: err } = await supabase.rpc('adjust_inventory_stock', {
        p_inventory_item_id: adjustTarget.id,
        p_movement_type: movementType,
        p_quantity_delta: delta,
        p_reason: reason.trim(),
      });
      if (err) throw err;
      toast.success('Stock balance updated atomically.');
      setAdjustTarget(null);
      setQty('');
      setReason('');
      await loadAll();
    } catch (err) {
      toast.error(err.message || 'Stock adjustment failed.');
    } finally {
      setSaving(false);
    }
  };

  const handleSoldOut = async (e) => {
    e.preventDefault();
    if (!soldReason.trim()) {
      toast.error('Reason is required for product availability changes.');
      return;
    }
    setSaving(true);
    try {
      const { error: err } = await supabase.rpc('staff_toggle_product_sold_out', {
        p_product_id: soldTarget.id,
        p_is_sold_out: !soldTarget.is_sold_out,
        p_reason: soldReason.trim(),
      });
      if (err) throw err;
      toast.success(
        soldTarget.is_sold_out ? `${soldTarget.name} marked Available.` : `${soldTarget.name} marked Sold Out.`
      );
      setSoldTarget(null);
      setSoldReason('');
      await loadAll();
    } catch (err) {
      toast.error(err.message || 'Availability update failed.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title="Stock & Product Availability"
        description="Operational stock tracking and reason-audited sold-out controls. Product pricing, images, and descriptions remain admin-only."
      />

      <div className="flex flex-wrap gap-2">
        {canViewInv && (
          <>
            <Button
              size="sm"
              variant={tab === 'inventory' ? 'primary' : 'secondary'}
              onClick={() => setTab('inventory')}
            >
              Inventory ({items.length})
            </Button>
            <Button
              size="sm"
              variant={tab === 'movements' ? 'primary' : 'secondary'}
              onClick={() => setTab('movements')}
            >
              Movements ({movements.length})
            </Button>
          </>
        )}
        {canViewProducts && (
          <Button
            size="sm"
            variant={tab === 'availability' ? 'primary' : 'secondary'}
            onClick={() => setTab('availability')}
          >
            Menu Sold-Out Controls ({products.length})
          </Button>
        )}
      </div>

      {tab === 'inventory' && canViewInv && (
        <DataTable
          rows={items}
          loading={loading}
          error={error}
          onRetry={loadAll}
          emptyTitle="No active inventory items"
          columns={[
            { key: 'name', label: 'Item' },
            {
              key: 'quantity',
              label: 'Balance',
              render: (r) => (
                <div className="flex items-center gap-2">
                  <span className="font-bold text-navy">
                    {r.quantity} {r.units_of_measure?.code || ''}
                  </span>
                  {Number(r.quantity) <= Number(r.low_stock_threshold) && (
                    <Badge tone="danger">
                      <AlertTriangle className="w-3 h-3" aria-hidden="true" />
                      Low
                    </Badge>
                  )}
                </div>
              ),
            },
            ...((canAdjust || canWaste)
              ? [
                  {
                    key: 'actions',
                    label: 'Actions',
                    render: (r) => (
                      <Button
                        size="sm"
                        variant="accent"
                        onClick={() => {
                          setAdjustTarget(r);
                          setMovementType(canAdjust ? 'received' : 'waste');
                          setQty('');
                          setReason('');
                        }}
                      >
                        <ArrowUpDown className="w-3.5 h-3.5" aria-hidden="true" />
                        Adjust / Waste
                      </Button>
                    ),
                  },
                ]
              : []),
          ]}
        />
      )}

      {tab === 'movements' && canViewInv && (
        <DataTable
          rows={movements}
          loading={loading}
          error={error}
          onRetry={loadAll}
          emptyTitle="No movements recorded"
          columns={[
            { key: 'created_at', label: 'IST Time', render: (r) => formatISTDateTime(r.created_at) },
            { key: 'item', label: 'Item', render: (r) => r.inventory_items?.name },
            { key: 'movement_type', label: 'Type', render: (r) => <Badge tone="info">{r.movement_type}</Badge> },
            { key: 'quantity_delta', label: 'Delta' },
            { key: 'balance_after', label: 'Balance' },
            { key: 'reason', label: 'Reason' },
          ]}
        />
      )}

      {tab === 'availability' && canViewProducts && (
        <DataTable
          rows={products}
          loading={loading}
          error={error}
          onRetry={loadAll}
          emptyTitle="No active menu products"
          columns={[
            { key: 'name', label: 'Product' },
            {
              key: 'is_sold_out',
              label: 'Availability',
              render: (r) => (
                <StatusBadge
                  status={r.is_sold_out ? 'sold_out' : 'active'}
                  label={r.is_sold_out ? 'Sold Out' : 'Available'}
                />
              ),
            },
            ...(canSoldOut
              ? [
                  {
                    key: 'actions',
                    label: 'Actions',
                    render: (r) => (
                      <Button
                        size="sm"
                        variant={r.is_sold_out ? 'accent' : 'secondary'}
                        onClick={() => {
                          setSoldTarget(r);
                          setSoldReason('');
                        }}
                      >
                        {r.is_sold_out ? 'Mark Available' : 'Mark Sold Out'}
                      </Button>
                    ),
                  },
                ]
              : []),
          ]}
        />
      )}

      <Modal
        open={Boolean(adjustTarget)}
        onClose={() => setAdjustTarget(null)}
        title={`Atomic Stock Update — ${adjustTarget?.name || ''}`}
      >
        <form onSubmit={handleAdjust} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field id="si-type" label="Movement Type">
              <Select
                id="si-type"
                value={movementType}
                onChange={(e) => setMovementType(e.target.value)}
              >
                {canAdjust && <option value="received">Received (+)</option>}
                <option value="waste">Waste (-)</option>
                {canAdjust && <option value="consumption">Consumption (-)</option>}
                {canAdjust && <option value="adjustment">Adjustment (+/-)</option>}
              </Select>
            </Field>
            <Field id="si-qty" label="Quantity" required>
              <Input
                id="si-qty"
                type="number"
                step="0.001"
                value={qty}
                onChange={(e) => setQty(e.target.value)}
              />
            </Field>
          </div>
          <Field id="si-reason" label="Mandatory Audit Reason" required>
            <Input
              id="si-reason"
              placeholder="e.g. Spoilage check or morning stock restock"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </Field>
          <div className="flex justify-end gap-3 pt-4 border-t border-beige">
            <Button variant="secondary" onClick={() => setAdjustTarget(null)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              Confirm Movement
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(soldTarget)}
        onClose={() => setSoldTarget(null)}
        title={`${soldTarget?.is_sold_out ? 'Restore' : 'Mark Sold Out'} — ${soldTarget?.name || ''}`}
      >
        <form onSubmit={handleSoldOut} className="space-y-4">
          <Field id="so-prod-reason" label="Reason (audited in activity log)" required>
            <Input
              id="so-prod-reason"
              placeholder="e.g. Out of fresh avocado batch"
              value={soldReason}
              onChange={(e) => setSoldReason(e.target.value)}
            />
          </Field>
          <div className="flex justify-end gap-3 pt-4 border-t border-beige">
            <Button variant="secondary" onClick={() => setSoldTarget(null)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              Confirm Availability Change
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
