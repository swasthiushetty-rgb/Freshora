import { useCallback, useEffect, useState } from 'react';
import { Edit2, Plus, Trash2 } from 'lucide-react';
import { supabase } from '../../lib/supabase/client';
import {
  formatPaiseToINR,
  paiseToRupeesInput,
  rupeesInputToPaise,
  slugify,
} from '../../lib/formatting/formatters';
import { recordActivityLog } from '../../lib/activityLog';
import { useAuth } from '../auth/AuthContext';
import { useToast } from '../../components/ui/ToastContext';
import { DataTable } from '../../components/tables/DataTable';
import { Button, Modal, StatusBadge } from '../../components/ui/Primitives';
import { Checkbox, Field, Input, Select, Textarea } from '../../components/forms/FormFields';
import { ImageUploader } from '../../components/forms/ImageUploader';

const EMPTY_COMBO = {
  id: null,
  name: '',
  slug: '',
  description: '',
  image_url: '',
  storage_path: '',
  priceRupees: '',
  display_order: 0,
  is_active: true,
};

export function MealCombosPanel({ products = [], canManage = false }) {
  const { user } = useAuth();
  const toast = useToast();

  const [combos, setCombos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_COMBO);
  const [items, setItems] = useState([]);
  const [pickProductId, setPickProductId] = useState('');
  const [formError, setFormError] = useState(null);
  const [saving, setSaving] = useState(false);

  const loadCombos = useCallback(async () => {
    if (!supabase) return;
    setLoading(true);
    setError(null);
    try {
      const { data, error: err } = await supabase
        .from('meal_combos')
        .select('*, meal_combo_items(product_id, quantity, display_order)')
        .order('display_order', { ascending: true })
        .order('created_at', { ascending: false });
      if (err) throw err;
      setCombos(data || []);
    } catch (err) {
      setError(err.message || 'Unable to load meal combos.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCombos();
  }, [loadCombos]);

  const productNameMap = {};
  products.forEach((p) => {
    productNameMap[p.id] = p.name;
  });

  const openCreate = () => {
    setForm(EMPTY_COMBO);
    setItems([]);
    setPickProductId(products[0]?.id || '');
    setFormError(null);
    setModalOpen(true);
  };

  const openEdit = (combo) => {
    setForm({
      id: combo.id,
      name: combo.name,
      slug: combo.slug,
      description: combo.description || '',
      image_url: combo.image_url || '',
      storage_path: combo.storage_path || '',
      priceRupees: paiseToRupeesInput(combo.combo_price_paise),
      display_order: combo.display_order ?? 0,
      is_active: Boolean(combo.is_active),
    });
    setItems(
      [...(combo.meal_combo_items || [])]
        .sort((a, b) => (a.display_order || 0) - (b.display_order || 0))
        .map((i) => ({ product_id: i.product_id, quantity: i.quantity || 1 }))
    );
    setPickProductId(products[0]?.id || '');
    setFormError(null);
    setModalOpen(true);
  };

  const handleAddItem = () => {
    if (!pickProductId) return;
    setItems((prev) => {
      const idx = prev.findIndex((i) => i.product_id === pickProductId);
      if (idx >= 0) {
        return prev.map((it, i) => (i === idx ? { ...it, quantity: Math.min(20, it.quantity + 1) } : it));
      }
      return [...prev, { product_id: pickProductId, quantity: 1 }];
    });
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setFormError(null);
    const name = form.name.trim();
    const slug = slugify(form.slug || name);
    const pricePaise = rupeesInputToPaise(form.priceRupees);
    if (!name || !slug || pricePaise === null || pricePaise < 0) {
      setFormError('Combo name, slug, and non-negative INR bundle price are required.');
      return;
    }
    if (items.length === 0) {
      setFormError('Include at least one product inside the meal combo.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        name,
        slug,
        description: form.description.trim(),
        image_url: form.image_url || null,
        storage_path: form.storage_path || null,
        combo_price_paise: pricePaise,
        display_order: Number(form.display_order) || 0,
        is_active: Boolean(form.is_active),
      };

      let comboId = form.id;
      if (comboId) {
        const { error: upErr } = await supabase.from('meal_combos').update(payload).eq('id', comboId);
        if (upErr) throw upErr;
      } else {
        const { data: ins, error: insErr } = await supabase
          .from('meal_combos')
          .insert(payload)
          .select('id')
          .single();
        if (insErr) throw insErr;
        comboId = ins.id;
      }

      const { error: delErr } = await supabase.from('meal_combo_items').delete().eq('combo_id', comboId);
      if (delErr) throw delErr;

      const itemRows = items.map((it, idx) => ({
        combo_id: comboId,
        product_id: it.product_id,
        quantity: Math.max(1, Math.min(20, Number(it.quantity) || 1)),
        display_order: idx,
      }));
      const { error: itemErr } = await supabase.from('meal_combo_items').insert(itemRows);
      if (itemErr) throw itemErr;

      await recordActivityLog({
        actorId: user?.id,
        actorEmail: user?.email,
        action: form.id ? 'update_meal_combo' : 'create_meal_combo',
        entityType: 'meal_combo',
        entityId: comboId,
        metadata: { name, combo_price_paise: pricePaise },
      });
      toast.success(form.id ? 'Meal combo updated.' : 'Meal combo created.');
      setModalOpen(false);
      await loadCombos();
    } catch (err) {
      setFormError(err.message || 'Unable to save meal combo.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted">
          Bundle existing menu products at an approved combo price. Item availability is revalidated live at checkout.
        </p>
        {canManage && (
          <Button onClick={openCreate}>
            <Plus className="w-4 h-4" aria-hidden="true" /> New Meal Combo
          </Button>
        )}
      </div>

      <DataTable
        loading={loading}
        error={error}
        onRetry={loadCombos}
        rows={combos}
        emptyTitle="No meal combos configured"
        emptyDescription="Create bundled meal deals from existing active products."
        columns={[
          {
            key: 'name',
            label: 'Combo',
            render: (row) => (
              <div className="flex items-center gap-3">
                {row.image_url ? (
                  <img
                    src={row.image_url}
                    alt={row.name}
                    className="h-12 w-12 rounded-xl object-cover border border-beige"
                  />
                ) : (
                  <div className="h-12 w-12 rounded-xl bg-peach flex items-center justify-center text-xs font-bold text-navy">
                    COMBO
                  </div>
                )}
                <div>
                  <p className="font-bold text-navy">{row.name}</p>
                  <p className="text-xs text-muted">
                    {(row.meal_combo_items || [])
                      .map((i) => `${i.quantity}× ${productNameMap[i.product_id] || 'Item'}`)
                      .join(', ') || 'No items'}
                  </p>
                </div>
              </div>
            ),
          },
          {
            key: 'combo_price_paise',
            label: 'Bundle Price',
            render: (row) => (
              <span className="font-bold text-navy">{formatPaiseToINR(row.combo_price_paise)}</span>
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
                    <Button size="sm" variant="secondary" onClick={() => openEdit(row)}>
                      <Edit2 className="w-3.5 h-3.5" aria-hidden="true" /> Edit
                    </Button>
                  ),
                },
              ]
            : []),
        ]}
      />

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={form.id ? `Edit Combo — ${form.name}` : 'Create Meal Combo'}
        size="lg"
      >
        <form onSubmit={handleSave} className="space-y-4">
          {formError && (
            <p className="rounded-xl border border-status-error/30 bg-status-error/5 px-3 py-2 text-sm text-status-error">
              {formError}
            </p>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Field id="cmb-name" label="Combo Name" required>
              <Input
                id="cmb-name"
                value={form.name}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    name: e.target.value,
                    slug: f.id ? f.slug : slugify(e.target.value),
                  }))
                }
              />
            </Field>
            <Field id="cmb-slug" label="Slug" required>
              <Input
                id="cmb-slug"
                value={form.slug}
                onChange={(e) => setForm((f) => ({ ...f, slug: e.target.value }))}
              />
            </Field>
            <Field id="cmb-price" label="Combo Price (₹)" required>
              <Input
                id="cmb-price"
                type="number"
                step="0.01"
                min="0"
                value={form.priceRupees}
                onChange={(e) => setForm((f) => ({ ...f, priceRupees: e.target.value }))}
              />
            </Field>
          </div>

          <Field id="cmb-desc" label="Description">
            <Textarea
              id="cmb-desc"
              value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
            />
          </Field>

          <div className="space-y-2">
            <p className="text-xs font-bold uppercase tracking-wide text-navy">Combo Image</p>
            {form.image_url && (
              <img
                src={form.image_url}
                alt={form.name || 'Combo'}
                className="h-20 w-20 rounded-xl object-cover border border-beige"
              />
            )}
            <ImageUploader
              folder="combos"
              label={form.image_url ? 'Replace Image' : 'Upload Image'}
              onUploaded={({ storage_path, public_url }) =>
                setForm((f) => ({ ...f, storage_path, image_url: public_url }))
              }
            />
          </div>

          <div className="rounded-xl border border-beige p-4 space-y-3">
            <p className="text-xs font-bold uppercase tracking-wide text-navy">Included Products</p>
            <div className="flex flex-wrap gap-2">
              <Select
                className="flex-1 min-w-[200px]"
                value={pickProductId}
                onChange={(e) => setPickProductId(e.target.value)}
                aria-label="Pick product to include"
              >
                {products
                  .filter((p) => p.status !== 'archived')
                  .map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({formatPaiseToINR(p.price_paise)})
                    </option>
                  ))}
              </Select>
              <Button type="button" size="sm" variant="secondary" onClick={handleAddItem}>
                <Plus className="w-4 h-4" /> Add Item
              </Button>
            </div>
            {items.length > 0 && (
              <div className="space-y-2 pt-1">
                {items.map((it, idx) => (
                  <div key={it.product_id} className="flex items-center justify-between gap-3 rounded-lg bg-cream px-3 py-2 text-sm">
                    <span className="font-semibold text-navy">
                      {productNameMap[it.product_id] || it.product_id}
                    </span>
                    <div className="flex items-center gap-2">
                      <Input
                        type="number"
                        min="1"
                        max="20"
                        className="w-20 py-1 text-xs"
                        value={it.quantity}
                        onChange={(e) =>
                          setItems((prev) =>
                            prev.map((row, i) =>
                              i === idx ? { ...row, quantity: Number(e.target.value) || 1 } : row
                            )
                          )
                        }
                      />
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => setItems((prev) => prev.filter((_, i) => i !== idx))}
                        aria-label="Remove combo item"
                      >
                        <Trash2 className="w-4 h-4 text-status-error" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
            <Checkbox
              id="cmb-active"
              label="Active on Storefront"
              checked={form.is_active}
              onChange={(e) => setForm((f) => ({ ...f, is_active: e.target.checked }))}
            />
            <Field id="cmb-order" label="Display Order" className="w-32">
              <Input
                id="cmb-order"
                type="number"
                value={form.display_order}
                onChange={(e) => setForm((f) => ({ ...f, display_order: e.target.value }))}
              />
            </Field>
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-beige">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              {form.id ? 'Save Combo' : 'Create Combo'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
