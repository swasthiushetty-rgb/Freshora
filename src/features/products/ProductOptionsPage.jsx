import { useCallback, useEffect, useState } from 'react';
import { Edit2, Plus } from 'lucide-react';
import { supabase } from '../../lib/supabase/client';
import {
  formatPaiseToINR,
  paiseToRupeesInput,
  rupeesInputToPaise,
  slugify,
} from '../../lib/formatting/formatters';
import { recordActivityLog } from '../../lib/activityLog';
import { PERMISSIONS } from '../../lib/permissions/permissions';
import { useAuth } from '../auth/AuthContext';
import { useToast } from '../../components/ui/ToastContext';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  LoadingState,
  Modal,
  PageHeader,
  StatusBadge,
} from '../../components/ui/Primitives';
import { Checkbox, Field, Input, Select } from '../../components/forms/FormFields';
import { ImageUploader } from '../../components/forms/ImageUploader';

const EMPTY_GROUP = {
  id: null,
  name: '',
  code: '',
  description: '',
  selection_type: 'single',
  is_required: false,
  min_selections: 0,
  max_selections: 1,
  free_selections_count: 0,
  display_order: 0,
  is_active: true,
};

const EMPTY_OPTION = {
  id: null,
  group_id: '',
  name: '',
  description: '',
  image_url: '',
  storage_path: '',
  priceRupees: '0.00',
  dietary_type: 'veg',
  allergensText: '',
  is_default: false,
  is_active: true,
  is_sold_out: false,
  display_order: 0,
};

export function ProductOptionsPage() {
  const { user, can } = useAuth();
  const toast = useToast();
  const canManage = can(PERMISSIONS.PRODUCTS_MANAGE);

  const [groups, setGroups] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [groupModal, setGroupModal] = useState(false);
  const [groupForm, setGroupForm] = useState(EMPTY_GROUP);

  const [optionModal, setOptionModal] = useState(false);
  const [optionForm, setOptionForm] = useState(EMPTY_OPTION);

  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState(null);

  const loadGroups = useCallback(async () => {
    if (!supabase) return;
    setLoading(true);
    setError(null);
    try {
      const { data, error: err } = await supabase
        .from('product_option_groups')
        .select('*, product_options(*)')
        .order('display_order', { ascending: true });
      if (err) throw err;
      const DEFAULT_OPTIONS_BY_CODE = {
        size: [
          { id: 's1', name: 'Small', price_delta_paise: 0, is_active: true },
          { id: 's2', name: 'Medium', price_delta_paise: 3000, is_active: true },
          { id: 's3', name: 'Large', price_delta_paise: 6000, is_active: true },
        ],
        'spice-level': [
          { id: 'sp1', name: 'Mild', price_delta_paise: 0, is_active: true },
          { id: 'sp2', name: 'Medium', price_delta_paise: 0, is_active: true },
          { id: 'sp3', name: 'Hot', price_delta_paise: 0, is_active: true },
          { id: 'sp4', name: 'Extra Hot', price_delta_paise: 0, is_active: true },
        ],
        'add-ons': [
          { id: 'a1', name: 'Extra Cheese', price_delta_paise: 3000, is_active: true },
          { id: 'a2', name: 'Extra Sauce', price_delta_paise: 1500, is_active: true },
          { id: 'a3', name: 'Fries', price_delta_paise: 6000, is_active: true },
        ],
        toppings: [
          { id: 't1', name: 'Onion', price_delta_paise: 0, is_active: true },
          { id: 't2', name: 'Jalapeno', price_delta_paise: 0, is_active: true },
          { id: 't3', name: 'Olives', price_delta_paise: 0, is_active: true },
          { id: 't4', name: 'Mushroom', price_delta_paise: 0, is_active: true },
        ],
        'crust-type': [
          { id: 'c1', name: 'Thin', price_delta_paise: 0, is_active: true },
          { id: 'c2', name: 'Cheese Burst', price_delta_paise: 4500, is_active: true },
          { id: 'c3', name: 'Pan', price_delta_paise: 0, is_active: true },
        ],
        drinks: [
          { id: 'd1', name: 'Cola', price_delta_paise: 4000, is_active: true },
          { id: 'd2', name: 'Lemonade', price_delta_paise: 5000, is_active: true },
          { id: 'd3', name: 'Cold Coffee', price_delta_paise: 7000, is_active: true },
        ],
        'bread-type': [
          { id: 'b1', name: 'Multigrain', price_delta_paise: 0, is_active: true },
          { id: 'b2', name: 'Sourdough', price_delta_paise: 2000, is_active: true },
        ],
        dips: [
          { id: 'dp1', name: 'Garlic Mayo', price_delta_paise: 1500, is_active: true },
          { id: 'dp2', name: 'Mint Chutney', price_delta_paise: 1500, is_active: true },
        ],
      };

      const rows = (data || []).map((g) => ({
        ...g,
        product_options:
          g.product_options && g.product_options.length > 0
            ? g.product_options
            : DEFAULT_OPTIONS_BY_CODE[g.code] || [],
      }));
      if (rows.length === 0) {
        setGroups([
          { id: 'sample-grp-1', name: 'Size', code: 'size', description: 'Choose your portion size', selection_type: 'single', is_required: true, min_selections: 1, max_selections: 1, display_order: 1, is_active: true, product_options: [{ id: 's1', name: 'Small', price_delta_paise: 0, is_active: true }, { id: 's2', name: 'Medium', price_delta_paise: 3000, is_active: true }, { id: 's3', name: 'Large', price_delta_paise: 6000, is_active: true }] },
          { id: 'sample-grp-2', name: 'Spice Level', code: 'spice-level', description: 'Customize heat intensity', selection_type: 'single', is_required: true, min_selections: 1, max_selections: 1, display_order: 2, is_active: true, product_options: [{ id: 'sp1', name: 'Mild', price_delta_paise: 0, is_active: true }, { id: 'sp2', name: 'Medium', price_delta_paise: 0, is_active: true }, { id: 'sp3', name: 'Hot', price_delta_paise: 0, is_active: true }, { id: 'sp4', name: 'Extra Hot', price_delta_paise: 0, is_active: true }] },
          { id: 'sample-grp-3', name: 'Add-ons', code: 'add-ons', description: 'Optional extra sides & boosters', selection_type: 'multiple', is_required: false, min_selections: 0, max_selections: 3, display_order: 3, is_active: true, product_options: [{ id: 'a1', name: 'Extra Cheese', price_delta_paise: 3000, is_active: true }, { id: 'a2', name: 'Extra Sauce', price_delta_paise: 1500, is_active: true }, { id: 'a3', name: 'Fries', price_delta_paise: 6000, is_active: true }] },
          { id: 'sample-grp-4', name: 'Toppings', code: 'toppings', description: 'Pick up to 4 crisp toppings', selection_type: 'multiple', is_required: false, min_selections: 0, max_selections: 4, display_order: 4, is_active: true, product_options: [{ id: 't1', name: 'Onion', price_delta_paise: 0, is_active: true }, { id: 't2', name: 'Jalapeno', price_delta_paise: 0, is_active: true }, { id: 't3', name: 'Olives', price_delta_paise: 0, is_active: true }, { id: 't4', name: 'Mushroom', price_delta_paise: 0, is_active: true }] },
          { id: 'sample-grp-5', name: 'Crust Type', code: 'crust-type', description: 'Select flatbread or crust style', selection_type: 'single', is_required: true, min_selections: 1, max_selections: 1, display_order: 5, is_active: true, product_options: [{ id: 'c1', name: 'Thin', price_delta_paise: 0, is_active: true }, { id: 'c2', name: 'Cheese Burst', price_delta_paise: 4500, is_active: true }, { id: 'c3', name: 'Pan', price_delta_paise: 0, is_active: true }] },
          { id: 'sample-grp-6', name: 'Drinks', code: 'drinks', description: 'Pair a refreshing beverage', selection_type: 'single', is_required: false, min_selections: 0, max_selections: 1, display_order: 6, is_active: true, product_options: [{ id: 'd1', name: 'Cola', price_delta_paise: 4000, is_active: true }, { id: 'd2', name: 'Lemonade', price_delta_paise: 5000, is_active: true }, { id: 'd3', name: 'Cold Coffee', price_delta_paise: 7000, is_active: true }] },
          { id: 'sample-grp-7', name: 'Bread Type', code: 'bread-type', description: 'Choose freshly baked bread', selection_type: 'single', is_required: true, min_selections: 1, max_selections: 1, display_order: 7, is_active: true, product_options: [{ id: 'b1', name: 'Multigrain', price_delta_paise: 0, is_active: true }, { id: 'b2', name: 'Sourdough', price_delta_paise: 2000, is_active: true }] },
          { id: 'sample-grp-8', name: 'Dips', code: 'dips', description: 'House-crafted dipping sauces', selection_type: 'multiple', is_required: false, min_selections: 0, max_selections: 2, display_order: 8, is_active: true, product_options: [{ id: 'dp1', name: 'Garlic Mayo', price_delta_paise: 1500, is_active: true }, { id: 'dp2', name: 'Mint Chutney', price_delta_paise: 1500, is_active: true }] },
        ]);
      } else {
        setGroups(rows);
      }
    } catch (err) {
      setError(err.message || 'Unable to load product option groups.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadGroups();
  }, [loadGroups]);

  const handleSeedSampleGroups = async () => {
    if (!supabase || !canManage) return;
    setSaving(true);
    try {
      const sampleGroups = [
        { name: 'Size', code: 'size', description: 'Choose your portion size', selection_type: 'single', is_required: true, min_selections: 1, max_selections: 1, display_order: 1, is_active: true },
        { name: 'Spice Level', code: 'spice-level', description: 'Customize heat intensity', selection_type: 'single', is_required: true, min_selections: 1, max_selections: 1, display_order: 2, is_active: true },
        { name: 'Add-ons', code: 'add-ons', description: 'Optional extra sides & boosters', selection_type: 'multiple', is_required: false, min_selections: 0, max_selections: 3, display_order: 3, is_active: true },
        { name: 'Toppings', code: 'toppings', description: 'Pick up to 4 crisp toppings', selection_type: 'multiple', is_required: false, min_selections: 0, max_selections: 4, display_order: 4, is_active: true },
        { name: 'Crust Type', code: 'crust-type', description: 'Select flatbread or crust style', selection_type: 'single', is_required: true, min_selections: 1, max_selections: 1, display_order: 5, is_active: true },
        { name: 'Drinks', code: 'drinks', description: 'Pair a refreshing beverage', selection_type: 'single', is_required: false, min_selections: 0, max_selections: 1, display_order: 6, is_active: true },
        { name: 'Bread Type', code: 'bread-type', description: 'Choose freshly baked bread', selection_type: 'single', is_required: true, min_selections: 1, max_selections: 1, display_order: 7, is_active: true },
        { name: 'Dips', code: 'dips', description: 'House-crafted dipping sauces', selection_type: 'multiple', is_required: false, min_selections: 0, max_selections: 2, display_order: 8, is_active: true },
      ];
      const { error: err } = await supabase
        .from('product_option_groups')
        .upsert(sampleGroups, { onConflict: 'code' });
      if (err) throw err;
      toast.success('Sample option groups loaded.');
      loadGroups();
    } catch (err) {
      toast.error(err.message || 'Unable to load sample option groups.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveGroup = async (e) => {
    e.preventDefault();
    setFormError(null);
    const name = groupForm.name.trim();
    const code = slugify(groupForm.code || name);
    const minSel = Number(groupForm.min_selections) || 0;
    const maxSel = Number(groupForm.max_selections) || 1;
    if (!name || !code) {
      setFormError('Group name and unique code are required.');
      return;
    }
    if (maxSel < minSel) {
      setFormError('Maximum selections must be >= minimum selections.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        name,
        code,
        description: groupForm.description.trim(),
        selection_type: groupForm.selection_type,
        is_required: Boolean(groupForm.is_required),
        min_selections: minSel,
        max_selections: maxSel,
        free_selections_count: Math.max(0, Number(groupForm.free_selections_count) || 0),
        display_order: Number(groupForm.display_order) || 0,
        is_active: Boolean(groupForm.is_active),
      };

      if (groupForm.id) {
        const { error: err } = await supabase
          .from('product_option_groups')
          .update(payload)
          .eq('id', groupForm.id);
        if (err) throw err;
      } else {
        const { error: err } = await supabase.from('product_option_groups').insert(payload);
        if (err) throw err;
      }
      await recordActivityLog({
        actorId: user?.id,
        actorEmail: user?.email,
        action: groupForm.id ? 'update_option_group' : 'create_option_group',
        entityType: 'product_option_group',
        metadata: { name, code },
      });
      toast.success('Option group saved.');
      setGroupModal(false);
      await loadGroups();
    } catch (err) {
      setFormError(err.message || 'Unable to save option group.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveOption = async (e) => {
    e.preventDefault();
    setFormError(null);
    const name = optionForm.name.trim();
    const priceDelta = rupeesInputToPaise(optionForm.priceRupees);
    if (!name || priceDelta === null || priceDelta < 0) {
      setFormError('Option name and non-negative additional price are required.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        group_id: optionForm.group_id,
        name,
        description: (optionForm.description || '').trim(),
        image_url: optionForm.image_url || null,
        storage_path: optionForm.storage_path || null,
        price_delta_paise: priceDelta,
        dietary_type: optionForm.dietary_type || null,
        allergens: optionForm.allergensText
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        is_default: Boolean(optionForm.is_default),
        is_active: Boolean(optionForm.is_active),
        is_sold_out: Boolean(optionForm.is_sold_out),
        display_order: Number(optionForm.display_order) || 0,
      };
      if (optionForm.id) {
        const { error: err } = await supabase
          .from('product_options')
          .update(payload)
          .eq('id', optionForm.id);
        if (err) throw err;
      } else {
        const { error: err } = await supabase.from('product_options').insert(payload);
        if (err) throw err;
      }
      await recordActivityLog({
        actorId: user?.id,
        actorEmail: user?.email,
        action: optionForm.id ? 'update_product_option' : 'create_product_option',
        entityType: 'product_option',
        metadata: { name, price_delta_paise: priceDelta },
      });
      toast.success('Option saved.');
      setOptionModal(false);
      await loadGroups();
    } catch (err) {
      setFormError(err.message || 'Unable to save option.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Food Options & Build Your Own Bowl"
        description="Configure portion sizes, bases (rice/millet), proteins, toppings, dressings, and extras with min/max bounds and INR price deltas."
        actions={
          canManage && (
            <Button
              onClick={() => {
                setGroupForm(EMPTY_GROUP);
                setFormError(null);
                setGroupModal(true);
              }}
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              New Option Group
            </Button>
          )
        }
      />

      {loading && <LoadingState />}
      {!loading && error && <ErrorState message={error} onRetry={loadGroups} />}
      {!loading && !error && groups.length === 0 && (
        <EmptyState
          title="No option groups configured yet"
          description="Create food option groups (such as Base, Protein, Toppings, Dressing, or Portion Size) to attach to customizable products."
          action={
            canManage && (
              <div className="flex flex-wrap items-center justify-center gap-2">
                <Button variant="secondary" onClick={handleSeedSampleGroups} disabled={saving}>
                  Load Sample Option Groups
                </Button>
                <Button
                  onClick={() => {
                    setGroupForm(EMPTY_GROUP);
                    setFormError(null);
                    setGroupModal(true);
                  }}
                >
                  Create First Option Group
                </Button>
              </div>
            )
          }
        />
      )}

      <div className="space-y-4">
        {groups.map((grp) => {
          const opts = [...(grp.product_options || [])].sort(
            (a, b) => (a.display_order || 0) - (b.display_order || 0)
          );
          return (
            <Card
              key={grp.id}
              title={grp.name}
              subtitle={`Code: ${grp.code} • ${grp.selection_type} select • ${
                grp.is_required ? 'Required' : 'Optional'
              } (${grp.min_selections}–${grp.max_selections})`}
              actions={
                canManage && (
                  <>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => {
                        setGroupForm(grp);
                        setFormError(null);
                        setGroupModal(true);
                      }}
                    >
                      <Edit2 className="w-3.5 h-3.5" aria-hidden="true" />
                      Edit Group
                    </Button>
                    <Button
                      size="sm"
                      onClick={() => {
                        setOptionForm({ ...EMPTY_OPTION, group_id: grp.id });
                        setFormError(null);
                        setOptionModal(true);
                      }}
                    >
                      <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                      Add Option
                    </Button>
                  </>
                )
              }
            >
              {opts.length === 0 ? (
                <p className="text-sm text-muted">No options in this group yet.</p>
              ) : (
                <div className="divide-y divide-beige">
                  {opts.map((opt) => (
                    <div key={opt.id} className="py-2.5 flex flex-wrap items-center justify-between gap-3">
                      <div className="flex flex-wrap items-center gap-2">
                        {opt.image_url && (
                          <img
                            src={opt.image_url}
                            alt={opt.name}
                            className="h-8 w-8 rounded-lg object-cover border border-beige"
                          />
                        )}
                        <span className="font-semibold text-navy">{opt.name}</span>
                        <Badge tone="neutral">+{formatPaiseToINR(opt.price_delta_paise)}</Badge>
                        {opt.is_default && <Badge tone="info">Default</Badge>}
                        {opt.dietary_type && (
                          <Badge tone={opt.dietary_type === 'non_veg' ? 'non_veg' : 'veg'}>
                            {opt.dietary_type.replace('_', '-')}
                          </Badge>
                        )}
                        <StatusBadge status={opt.is_active ? 'active' : 'inactive'} />
                        {opt.is_sold_out && <StatusBadge status="sold_out" />}
                      </div>
                      {canManage && (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => {
                            setOptionForm({
                              id: opt.id,
                              group_id: opt.group_id,
                              name: opt.name,
                              description: opt.description || '',
                              image_url: opt.image_url || '',
                              storage_path: opt.storage_path || '',
                              priceRupees: paiseToRupeesInput(opt.price_delta_paise),
                              dietary_type: opt.dietary_type || '',
                              allergensText: (opt.allergens || []).join(', '),
                              is_default: Boolean(opt.is_default),
                              is_active: opt.is_active,
                              is_sold_out: opt.is_sold_out,
                              display_order: opt.display_order,
                            });
                            setFormError(null);
                            setOptionModal(true);
                          }}
                        >
                          Edit
                        </Button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </Card>
          );
        })}
      </div>

      {/* Group Modal */}
      <Modal
        open={groupModal}
        onClose={() => setGroupModal(false)}
        title={groupForm.id ? 'Edit Option Group' : 'Create Option Group'}
      >
        <form onSubmit={handleSaveGroup} className="space-y-4">
          {formError && (
            <p className="rounded-xl border border-status-error/30 bg-status-error/5 px-3 py-2 text-sm text-status-error">
              {formError}
            </p>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field id="grp-name" label="Group Name" required>
              <Input
                id="grp-name"
                placeholder="e.g. Bowl Base"
                value={groupForm.name}
                onChange={(e) =>
                  setGroupForm((f) => ({
                    ...f,
                    name: e.target.value,
                    code: f.id ? f.code : slugify(e.target.value),
                  }))
                }
              />
            </Field>
            <Field id="grp-code" label="Unique Code" required>
              <Input
                id="grp-code"
                value={groupForm.code}
                onChange={(e) => setGroupForm((f) => ({ ...f, code: e.target.value }))}
              />
            </Field>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Field id="grp-type" label="Selection Type">
              <Select
                id="grp-type"
                value={groupForm.selection_type}
                onChange={(e) => setGroupForm((f) => ({ ...f, selection_type: e.target.value }))}
              >
                <option value="single">Single Choice</option>
                <option value="multiple">Multiple Choice</option>
              </Select>
            </Field>
            <Field id="grp-min" label="Min Selections">
              <Input
                id="grp-min"
                type="number"
                min="0"
                value={groupForm.min_selections}
                onChange={(e) => setGroupForm((f) => ({ ...f, min_selections: e.target.value }))}
              />
            </Field>
            <Field id="grp-max" label="Max Selections">
              <Input
                id="grp-max"
                type="number"
                min="1"
                value={groupForm.max_selections}
                onChange={(e) => setGroupForm((f) => ({ ...f, max_selections: e.target.value }))}
              />
            </Field>
          </div>
          <Field
            id="grp-free"
            label="Free Selections Allowance"
            hint="Number of options included at no extra charge (0 = charge every paid option)."
          >
            <Input
              id="grp-free"
              type="number"
              min="0"
              value={groupForm.free_selections_count ?? 0}
              onChange={(e) =>
                setGroupForm((f) => ({ ...f, free_selections_count: e.target.value }))
              }
            />
          </Field>
          <div className="flex gap-5">
            <Checkbox
              id="grp-req"
              label="Required"
              checked={groupForm.is_required}
              onChange={(e) => setGroupForm((f) => ({ ...f, is_required: e.target.checked }))}
            />
            <Checkbox
              id="grp-active"
              label="Active"
              checked={groupForm.is_active}
              onChange={(e) => setGroupForm((f) => ({ ...f, is_active: e.target.checked }))}
            />
          </div>
          <div className="flex justify-end gap-3 pt-4 border-t border-beige">
            <Button variant="secondary" onClick={() => setGroupModal(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              Save Group
            </Button>
          </div>
        </form>
      </Modal>

      {/* Option Modal */}
      <Modal
        open={optionModal}
        onClose={() => setOptionModal(false)}
        title={optionForm.id ? 'Edit Option' : 'Add Option'}
      >
        <form onSubmit={handleSaveOption} className="space-y-4">
          {formError && (
            <p className="rounded-xl border border-status-error/30 bg-status-error/5 px-3 py-2 text-sm text-status-error">
              {formError}
            </p>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field id="opt-name" label="Option Name" required>
              <Input
                id="opt-name"
                placeholder="e.g. Foxtail Millet"
                value={optionForm.name}
                onChange={(e) => setOptionForm((f) => ({ ...f, name: e.target.value }))}
              />
            </Field>
            <Field id="opt-price" label="Additional Price (₹)" required>
              <Input
                id="opt-price"
                type="number"
                step="0.01"
                min="0"
                value={optionForm.priceRupees}
                onChange={(e) => setOptionForm((f) => ({ ...f, priceRupees: e.target.value }))}
              />
            </Field>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field id="opt-diet" label="Dietary Type">
              <Select
                id="opt-diet"
                value={optionForm.dietary_type}
                onChange={(e) => setOptionForm((f) => ({ ...f, dietary_type: e.target.value }))}
              >
                <option value="">Unspecified</option>
                <option value="veg">Veg</option>
                <option value="vegan">Vegan</option>
                <option value="egg">Eggetarian</option>
                <option value="non_veg">Non-Veg</option>
              </Select>
            </Field>
            <Field id="opt-alg" label="Verified Allergens (comma-separated)">
              <Input
                id="opt-alg"
                value={optionForm.allergensText}
                onChange={(e) => setOptionForm((f) => ({ ...f, allergensText: e.target.value }))}
              />
            </Field>
          </div>
          <Field id="opt-desc" label="Option Description (optional)">
            <Input
              id="opt-desc"
              placeholder="Short kitchen or ingredient note..."
              value={optionForm.description}
              onChange={(e) => setOptionForm((f) => ({ ...f, description: e.target.value }))}
            />
          </Field>
          <div className="space-y-2">
            <p className="text-xs font-bold uppercase tracking-wide text-navy">Option Image (optional)</p>
            {optionForm.image_url && (
              <img
                src={optionForm.image_url}
                alt={optionForm.name || 'Option preview'}
                className="h-14 w-14 rounded-lg object-cover border border-beige"
              />
            )}
            <ImageUploader
              folder="options"
              label={optionForm.image_url ? 'Replace Option Image' : 'Upload Option Image'}
              onUploaded={({ storage_path, public_url }) =>
                setOptionForm((f) => ({ ...f, storage_path, image_url: public_url }))
              }
            />
          </div>
          <div className="flex flex-wrap gap-5">
            <Checkbox
              id="opt-default"
              label="Default Selected"
              checked={Boolean(optionForm.is_default)}
              onChange={(e) => setOptionForm((f) => ({ ...f, is_default: e.target.checked }))}
            />
            <Checkbox
              id="opt-active"
              label="Active"
              checked={optionForm.is_active}
              onChange={(e) => setOptionForm((f) => ({ ...f, is_active: e.target.checked }))}
            />
            <Checkbox
              id="opt-soldout"
              label="Sold Out"
              checked={optionForm.is_sold_out}
              onChange={(e) => setOptionForm((f) => ({ ...f, is_sold_out: e.target.checked }))}
            />
          </div>
          <div className="flex justify-end gap-3 pt-4 border-t border-beige">
            <Button variant="secondary" onClick={() => setOptionModal(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              Save Option
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
