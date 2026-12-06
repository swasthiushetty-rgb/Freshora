import { useCallback, useEffect, useState } from 'react';
import { Archive, Edit2, Plus } from 'lucide-react';
import { supabase } from '../../lib/supabase/client';
import { recordActivityLog } from '../../lib/activityLog';
import { PERMISSIONS } from '../../lib/permissions/permissions';
import { useAuth } from '../auth/AuthContext';
import { useToast } from '../../components/ui/ToastContext';
import { DataTable } from '../../components/tables/DataTable';
import {
  Badge,
  Button,
  ConfirmDialog,
  Modal,
  PageHeader,
  StatusBadge,
} from '../../components/ui/Primitives';
import { Checkbox, Field, Input, Select, Textarea } from '../../components/forms/FormFields';

const EMPTY_SUPPLIER = {
  id: null,
  name: '',
  contact_person: '',
  phone: '',
  email: '',
  address: '',
  supplier_type: 'ingredients',
  notes: '',
  is_active: true,
};

export function SuppliersPage() {
  const { user, can } = useAuth();
  const toast = useToast();
  const canManage = can(PERMISSIONS.SUPPLIERS_MANAGE);

  const [suppliers, setSuppliers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_SUPPLIER);
  const [formError, setFormError] = useState(null);
  const [saving, setSaving] = useState(false);
  const [toggleTarget, setToggleTarget] = useState(null);

  const loadSuppliers = useCallback(async () => {
    if (!supabase) return;
    setLoading(true);
    setError(null);
    try {
      const { data, error: err } = await supabase
        .from('suppliers')
        .select('*')
        .order('name', { ascending: true });
      if (err) throw err;
      const rows = data || [];
      if (rows.length === 0) {
        setSuppliers([
          { id: 'sup-1', name: 'Fresh Farms Pvt Ltd', contact_person: 'Raghavendra Hegde', phone: '+91 98450 11223', email: 'orders@freshfarms.in', address: 'APMC Yard, Baikampady, Mangaluru', supplier_type: 'ingredients', notes: 'Hydroponic Greens, Broccoli, Cherry Tomatoes, Avocados | Net 15', is_active: true },
          { id: 'sup-2', name: 'Daily Dairy Co', contact_person: 'Sunita Nayak', phone: '+91 98451 22334', email: 'supply@dailydairy.co.in', address: 'Kulshekar Dairy Road, Mangaluru', supplier_type: 'ingredients', notes: 'A2 Milk, Fresh Paneer, Greek Yogurt, Cultured Butter | Net 15', is_active: true },
          { id: 'sup-3', name: 'Spice Route Traders', contact_person: 'Arvind Shenoy', phone: '+91 98452 33445', email: 'trade@spiceroute.in', address: 'Bunder Market, Mangaluru', supplier_type: 'ingredients', notes: 'Tellicherry Pepper, Turmeric, Sumac, Oregano | Net 30', is_active: true },
          { id: 'sup-4', name: 'Golden Grain Mills', contact_person: 'Prakash Bhat', phone: '+91 98453 44556', email: 'sales@goldengrain.in', address: 'Industrial Estate, Yeyyadi, Mangaluru', supplier_type: 'ingredients', notes: 'Tricolor Quinoa, Foxtail Millet, Sourdough Flour | Net 30', is_active: true },
          { id: 'sup-5', name: 'Ocean Catch Seafoods', contact_person: 'Stanley Dsouza', phone: '+91 98454 55667', email: 'dock@oceancatch.in', address: 'Mangaladevi Dock Road, Mangaluru', supplier_type: 'ingredients', notes: 'Wild Caught Salmon, Prawns, Seer Fish Fillets | Net 15', is_active: true },
          { id: 'sup-6', name: 'Prime Poultry', contact_person: 'Imran Khan', phone: '+91 98455 66778', email: 'dispatch@primepoultry.in', address: 'Derebail Main Road, Mangaluru', supplier_type: 'ingredients', notes: 'Antibiotic-Free Chicken Breast, Farm Eggs | Net 15', is_active: true },
          { id: 'sup-7', name: 'Sweet Treat Bakers', contact_person: 'Clara Fernandes', phone: '+91 98456 77889', email: 'bakehouse@sweettreat.in', address: 'Balmatta Road, Mangaluru', supplier_type: 'ingredients', notes: 'Multigrain Sourdough, Tortilla Wraps | Net 15', is_active: true },
          { id: 'sup-8', name: 'Aqua Pure Beverages', contact_person: 'Deepak Alva', phone: '+91 98457 88990', email: 'hello@aquapure.co.in', address: 'Kadri Kambla, Mangaluru', supplier_type: 'ingredients', notes: 'Spring Water, Sparkling Infusions | Net 30', is_active: true },
          { id: 'sup-9', name: 'Green Pack Packaging', contact_person: 'Nidhi Kulkarni', phone: '+91 98458 99001', email: 'eco@greenpack.in', address: 'Padil Industrial Area, Mangaluru', supplier_type: 'packaging', notes: 'Bagasse Bowl Lids, Kraft Carry Bags, Glass Bottles | Net 30', is_active: true },
          { id: 'sup-10', name: 'Royal Oils and Condiments', contact_person: 'Harish Shetty', phone: '+91 98459 00112', email: 'orders@royaloils.in', address: 'Bejai Church Road, Mangaluru', supplier_type: 'ingredients', notes: 'Extra Virgin Olive Oil, Sesame Oil, Balsamic | Net 30', is_active: false },
        ]);
      } else {
        setSuppliers(rows);
      }
    } catch (err) {
      setError(err.message || 'Unable to load suppliers.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSuppliers();
  }, [loadSuppliers]);

  const handleSave = async (e) => {
    e.preventDefault();
    setFormError(null);
    if (!form.name.trim()) {
      setFormError('Supplier name is required.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        name: form.name.trim(),
        contact_person: form.contact_person.trim(),
        phone: form.phone.trim(),
        email: form.email.trim(),
        address: form.address.trim(),
        supplier_type: form.supplier_type,
        notes: form.notes.trim(),
        is_active: Boolean(form.is_active),
      };
      if (form.id) {
        const { error: err } = await supabase.from('suppliers').update(payload).eq('id', form.id);
        if (err) throw err;
      } else {
        const { error: err } = await supabase.from('suppliers').insert(payload);
        if (err) throw err;
      }
      await recordActivityLog({
        actorId: user?.id,
        actorEmail: user?.email,
        action: form.id ? 'update_supplier' : 'create_supplier',
        entityType: 'supplier',
        metadata: { name: payload.name },
      });
      toast.success('Supplier saved.');
      setModalOpen(false);
      await loadSuppliers();
    } catch (err) {
      setFormError(err.message || 'Unable to save supplier.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async () => {
    if (!toggleTarget) return;
    setSaving(true);
    try {
      const next = !toggleTarget.is_active;
      const { error: err } = await supabase
        .from('suppliers')
        .update({ is_active: next })
        .eq('id', toggleTarget.id);
      if (err) throw err;
      toast.success(next ? 'Supplier activated.' : 'Supplier deactivated.');
      setToggleTarget(null);
      await loadSuppliers();
    } catch (err) {
      toast.error(err.message || 'Failed to update supplier.');
    } finally {
      setSaving(false);
    }
  };

  const columns = [
    {
      key: 'name',
      label: 'Supplier',
      render: (row) => (
        <div>
          <p className="font-bold text-navy">{row.name}</p>
          <p className="text-xs text-muted">{row.contact_person || 'No primary contact'}</p>
        </div>
      ),
    },
    {
      key: 'supplier_type',
      label: 'Type',
      render: (row) => <Badge tone="info">{row.supplier_type}</Badge>,
    },
    {
      key: 'contact',
      label: 'Contact',
      render: (row) => (
        <div className="text-xs">
          <p>{row.phone || '—'}</p>
          <p className="text-muted">{row.email || '—'}</p>
        </div>
      ),
    },
    {
      key: 'is_active',
      label: 'Status',
      render: (row) => <StatusBadge status={row.is_active ? 'active' : 'inactive'} />,
    },
    ...(canManage
      ? [
          {
            key: 'actions',
            label: 'Actions',
            render: (row) => (
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    setForm(row);
                    setFormError(null);
                    setModalOpen(true);
                  }}
                >
                  <Edit2 className="w-3.5 h-3.5" aria-hidden="true" />
                  Edit
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setToggleTarget(row)}>
                  <Archive className="w-3.5 h-3.5" aria-hidden="true" />
                  {row.is_active ? 'Deactivate' : 'Activate'}
                </Button>
              </div>
            ),
          },
        ]
      : []),
  ];

  return (
    <div>
      <PageHeader
        title="Ingredient & Packaging Suppliers"
        description="Manage approved kitchen suppliers. Supplier edits never rewrite historical stock movement snapshots."
        actions={
          canManage && (
            <Button
              onClick={() => {
                setForm(EMPTY_SUPPLIER);
                setFormError(null);
                setModalOpen(true);
              }}
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              Add Supplier
            </Button>
          )
        }
      />

      <DataTable
        columns={columns}
        rows={suppliers}
        loading={loading}
        error={error}
        onRetry={loadSuppliers}
        emptyTitle="No suppliers recorded yet"
        emptyDescription="Add your ingredient, produce, beverage, or packaging suppliers here."
      />

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={form.id ? 'Edit Supplier' : 'Add Supplier'}
      >
        <form onSubmit={handleSave} className="space-y-4">
          {formError && (
            <p className="rounded-xl border border-status-error/30 bg-status-error/5 px-3 py-2 text-sm text-status-error">
              {formError}
            </p>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field id="sup-name" label="Supplier Name" required>
              <Input
                id="sup-name"
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              />
            </Field>
            <Field id="sup-type" label="Supplier Type">
              <Select
                id="sup-type"
                value={form.supplier_type}
                onChange={(e) => setForm((f) => ({ ...f, supplier_type: e.target.value }))}
              >
                <option value="ingredients">Ingredients</option>
                <option value="produce">Fresh Produce</option>
                <option value="beverages">Beverages</option>
                <option value="packaging">Packaging</option>
                <option value="general">General</option>
              </Select>
            </Field>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Field id="sup-cp" label="Contact Person">
              <Input
                id="sup-cp"
                value={form.contact_person}
                onChange={(e) => setForm((f) => ({ ...f, contact_person: e.target.value }))}
              />
            </Field>
            <Field id="sup-phone" label="Phone">
              <Input
                id="sup-phone"
                value={form.phone}
                onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
              />
            </Field>
            <Field id="sup-email" label="Email">
              <Input
                id="sup-email"
                type="email"
                value={form.email}
                onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
              />
            </Field>
          </div>
          <Field id="sup-addr" label="Address">
            <Textarea
              id="sup-addr"
              rows={2}
              value={form.address}
              onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))}
            />
          </Field>
          <Field id="sup-notes" label="Notes">
            <Textarea
              id="sup-notes"
              rows={2}
              value={form.notes}
              onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
            />
          </Field>
          <Checkbox
            id="sup-active"
            label="Active Supplier"
            checked={form.is_active}
            onChange={(e) => setForm((f) => ({ ...f, is_active: e.target.checked }))}
          />
          <div className="flex justify-end gap-3 pt-4 border-t border-beige">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              Save Supplier
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(toggleTarget)}
        onClose={() => setToggleTarget(null)}
        onConfirm={handleToggleActive}
        loading={saving}
        variant={toggleTarget?.is_active ? 'danger' : 'primary'}
        title={toggleTarget?.is_active ? 'Deactivate Supplier?' : 'Activate Supplier?'}
        message={`Change status of "${toggleTarget?.name}"? Historical stock movements remain preserved.`}
        confirmLabel={toggleTarget?.is_active ? 'Deactivate' : 'Activate'}
      />
    </div>
  );
}
