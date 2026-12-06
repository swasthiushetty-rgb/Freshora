import { useCallback, useEffect, useState } from 'react';
import { Edit2, Plus } from 'lucide-react';
import { supabase } from '../../lib/supabase/client';
import {
  formatISTDateTime,
  formatPaiseToINR,
  paiseToRupeesInput,
  rupeesInputToPaise,
} from '../../lib/formatting/formatters';
import { validateCoupon } from '../../lib/validation/validators';
import { recordActivityLog } from '../../lib/activityLog';
import { PERMISSIONS } from '../../lib/permissions/permissions';
import { useAuth } from '../auth/AuthContext';
import { useToast } from '../../components/ui/ToastContext';
import { DataTable } from '../../components/tables/DataTable';
import { Badge, Button, Modal, PageHeader, StatusBadge } from '../../components/ui/Primitives';
import { Checkbox, Field, Input, Select } from '../../components/forms/FormFields';

const EMPTY_COUPON = {
  id: null,
  code: '',
  description: '',
  discount_type: 'percentage',
  discountValueInput: '10',
  maxDiscountRupees: '',
  minOrderRupees: '0',
  usage_limit_total: '',
  usage_limit_per_customer: 1,
  applies_to_all: true,
  starts_at: '',
  ends_at: '',
  is_active: true,
};

export function CouponsPage() {
  const { user, can } = useAuth();
  const toast = useToast();
  const canManage = can(PERMISSIONS.COUPONS_MANAGE);

  const [coupons, setCoupons] = useState([]);
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [eligibleProductIds, setEligibleProductIds] = useState([]);
  const [eligibleCategoryIds, setEligibleCategoryIds] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_COUPON);
  const [formError, setFormError] = useState(null);
  const [saving, setSaving] = useState(false);

  const loadCoupons = useCallback(async () => {
    if (!supabase) return;
    setLoading(true);
    setError(null);
    try {
      const [cpRes, prodRes, catRes] = await Promise.all([
        supabase
          .from('coupons')
          .select(
            '*, coupon_product_eligibility(product_id), coupon_category_eligibility(category_id)'
          )
          .order('created_at', { ascending: false }),
        supabase.from('products').select('id, name, status').neq('status', 'archived').order('name'),
        supabase.from('categories').select('id, name, parent_id').eq('is_active', true).order('name'),
      ]);
      if (cpRes.error) throw cpRes.error;
      const cpRows = cpRes.data || [];
      if (cpRows.length === 0) {
        setCoupons([
          { id: 'cp-1', code: 'FRESH20', description: '20% off on fresh salad & protein bowls', discount_type: 'percentage', discount_value: 20, max_discount_paise: 15000, min_order_paise: 39900, usage_limit_total: 500, usage_limit_per_customer: 2, applies_to_all: true, is_active: true },
          { id: 'cp-2', code: 'WELCOME100', description: 'Flat Rs. 100 off on your first Freshora order', discount_type: 'fixed', discount_value: 10000, max_discount_paise: 10000, min_order_paise: 49900, usage_limit_total: 1000, usage_limit_per_customer: 1, applies_to_all: true, is_active: true },
          { id: 'cp-3', code: 'JUICE15', description: '15% off on cold-pressed juices & smoothies', discount_type: 'percentage', discount_value: 15, max_discount_paise: 10000, min_order_paise: 24900, usage_limit_total: 300, usage_limit_per_customer: 3, applies_to_all: false, is_active: true },
          { id: 'cp-4', code: 'COMBO50', description: 'Flat Rs. 50 off on any Freshora combo', discount_type: 'fixed', discount_value: 5000, max_discount_paise: 5000, min_order_paise: 29900, usage_limit_total: 400, usage_limit_per_customer: 2, applies_to_all: true, is_active: true },
        ]);
      } else {
        setCoupons(cpRows);
      }
      setProducts(prodRes.data || []);
      setCategories(catRes.data || []);
    } catch (err) {
      setError(err.message || 'Unable to load coupons.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCoupons();
  }, [loadCoupons]);

  const handleSave = async (e) => {
    e.preventDefault();
    setFormError(null);

    const discountValue =
      form.discount_type === 'fixed_paise'
        ? rupeesInputToPaise(form.discountValueInput)
        : Math.round(Number(form.discountValueInput));

    const errors = validateCoupon({
      code: form.code,
      discountType: form.discount_type,
      discountValue,
      startsAt: form.starts_at || null,
      endsAt: form.ends_at || null,
    });
    const firstErr = Object.values(errors)[0];
    if (firstErr) {
      setFormError(firstErr);
      return;
    }

    setSaving(true);
    try {
      const payload = {
        code: form.code.trim().toUpperCase(),
        description: form.description.trim(),
        discount_type: form.discount_type,
        discount_value: discountValue,
        max_discount_paise:
          form.maxDiscountRupees !== '' ? rupeesInputToPaise(form.maxDiscountRupees) : null,
        min_order_paise: rupeesInputToPaise(form.minOrderRupees) ?? 0,
        usage_limit_total: form.usage_limit_total !== '' ? Number(form.usage_limit_total) : null,
        usage_limit_per_customer: Number(form.usage_limit_per_customer) || 1,
        applies_to_all: Boolean(form.applies_to_all),
        starts_at: form.starts_at ? new Date(form.starts_at).toISOString() : null,
        ends_at: form.ends_at ? new Date(form.ends_at).toISOString() : null,
        is_active: Boolean(form.is_active),
      };

      let couponId = form.id;
      if (couponId) {
        const { error: err } = await supabase.from('coupons').update(payload).eq('id', couponId);
        if (err) throw err;
      } else {
        const { data: ins, error: err } = await supabase
          .from('coupons')
          .insert(payload)
          .select('id')
          .single();
        if (err) throw err;
        couponId = ins.id;
      }

      await supabase.from('coupon_product_eligibility').delete().eq('coupon_id', couponId);
      await supabase.from('coupon_category_eligibility').delete().eq('coupon_id', couponId);

      if (!payload.applies_to_all) {
        if (eligibleProductIds.length > 0) {
          const { error: pErr } = await supabase
            .from('coupon_product_eligibility')
            .insert(eligibleProductIds.map((pid) => ({ coupon_id: couponId, product_id: pid })));
          if (pErr) throw pErr;
        }
        if (eligibleCategoryIds.length > 0) {
          const { error: cErr } = await supabase
            .from('coupon_category_eligibility')
            .insert(eligibleCategoryIds.map((cid) => ({ coupon_id: couponId, category_id: cid })));
          if (cErr) throw cErr;
        }
      }

      await recordActivityLog({
        actorId: user?.id,
        actorEmail: user?.email,
        action: form.id ? 'update_coupon' : 'create_coupon',
        entityType: 'coupon',
        metadata: { code: payload.code },
      });
      toast.success('Coupon saved.');
      setModalOpen(false);
      await loadCoupons();
    } catch (err) {
      setFormError(err.message || 'Unable to save coupon.');
    } finally {
      setSaving(false);
    }
  };

  const columns = [
    {
      key: 'code',
      label: 'Code',
      render: (row) => (
        <div>
          <p className="font-mono font-extrabold text-navy">{row.code}</p>
          <p className="text-xs text-muted">{row.description || '—'}</p>
        </div>
      ),
    },
    {
      key: 'discount',
      label: 'Discount',
      render: (row) =>
        row.discount_type === 'percentage' ? (
          <Badge tone="info">{row.discount_value}% OFF</Badge>
        ) : (
          <Badge tone="info">{formatPaiseToINR(row.discount_value)} OFF</Badge>
        ),
    },
    {
      key: 'min_order_paise',
      label: 'Min Order',
      render: (row) => formatPaiseToINR(row.min_order_paise),
    },
    {
      key: 'validity',
      label: 'Validity',
      render: (row) => (
        <span className="text-xs text-muted">
          {row.starts_at ? formatISTDateTime(row.starts_at) : 'Immediate'} &rarr;{' '}
          {row.ends_at ? formatISTDateTime(row.ends_at) : 'No expiry'}
        </span>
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
              <Button
                size="sm"
                variant="secondary"
                onClick={() => {
                  setForm({
                    id: row.id,
                    code: row.code,
                    description: row.description || '',
                    discount_type: row.discount_type,
                    discountValueInput:
                      row.discount_type === 'fixed_paise'
                        ? paiseToRupeesInput(row.discount_value)
                        : String(row.discount_value),
                    maxDiscountRupees:
                      row.max_discount_paise !== null
                        ? paiseToRupeesInput(row.max_discount_paise)
                        : '',
                    minOrderRupees: paiseToRupeesInput(row.min_order_paise),
                    usage_limit_total: row.usage_limit_total ?? '',
                    usage_limit_per_customer: row.usage_limit_per_customer ?? 1,
                    applies_to_all: row.applies_to_all,
                    starts_at: row.starts_at ? row.starts_at.slice(0, 16) : '',
                    ends_at: row.ends_at ? row.ends_at.slice(0, 16) : '',
                    is_active: row.is_active,
                  });
                  setEligibleProductIds(
                    (row.coupon_product_eligibility || []).map((x) => x.product_id)
                  );
                  setEligibleCategoryIds(
                    (row.coupon_category_eligibility || []).map((x) => x.category_id)
                  );
                  setFormError(null);
                  setModalOpen(true);
                }}
              >
                <Edit2 className="w-3.5 h-3.5" aria-hidden="true" />
                Edit
              </Button>
            ),
          },
        ]
      : []),
  ];

  return (
    <div>
      <PageHeader
        title="Coupons & Promotions"
        description="Configure discount rules, validity dates, minimum order requirements, and redemption limits."
        actions={
          canManage && (
            <Button
              onClick={() => {
                setForm(EMPTY_COUPON);
                setEligibleProductIds([]);
                setEligibleCategoryIds([]);
                setFormError(null);
                setModalOpen(true);
              }}
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              New Coupon
            </Button>
          )
        }
      />

      <DataTable
        columns={columns}
        rows={coupons}
        loading={loading}
        error={error}
        onRetry={loadCoupons}
        emptyTitle="No coupons configured"
        emptyDescription="Create promotional coupon codes for future customer checkout validation."
      />

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={form.id ? `Edit Coupon — ${form.code}` : 'Create Coupon'}
      >
        <form onSubmit={handleSave} className="space-y-4">
          {formError && (
            <p className="rounded-xl border border-status-error/30 bg-status-error/5 px-3 py-2 text-sm text-status-error">
              {formError}
            </p>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field id="cp-code" label="Coupon Code" required>
              <Input
                id="cp-code"
                placeholder="FRESH50"
                value={form.code}
                onChange={(e) => setForm((f) => ({ ...f, code: e.target.value.toUpperCase() }))}
              />
            </Field>
            <Field id="cp-type" label="Discount Type">
              <Select
                id="cp-type"
                value={form.discount_type}
                onChange={(e) => setForm((f) => ({ ...f, discount_type: e.target.value }))}
              >
                <option value="percentage">Percentage (%)</option>
                <option value="fixed_paise">Fixed Amount (₹)</option>
              </Select>
            </Field>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Field
              id="cp-val"
              label={form.discount_type === 'percentage' ? 'Discount (%)' : 'Discount (₹)'}
              required
            >
              <Input
                id="cp-val"
                type="number"
                step={form.discount_type === 'percentage' ? '1' : '0.01'}
                value={form.discountValueInput}
                onChange={(e) => setForm((f) => ({ ...f, discountValueInput: e.target.value }))}
              />
            </Field>
            <Field id="cp-max" label="Max Discount Cap (₹)">
              <Input
                id="cp-max"
                type="number"
                step="0.01"
                placeholder="Optional"
                value={form.maxDiscountRupees}
                onChange={(e) => setForm((f) => ({ ...f, maxDiscountRupees: e.target.value }))}
              />
            </Field>
            <Field id="cp-min" label="Minimum Order (₹)">
              <Input
                id="cp-min"
                type="number"
                step="0.01"
                min="0"
                value={form.minOrderRupees}
                onChange={(e) => setForm((f) => ({ ...f, minOrderRupees: e.target.value }))}
              />
            </Field>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field id="cp-total" label="Total Usage Limit">
              <Input
                id="cp-total"
                type="number"
                min="1"
                placeholder="Unlimited"
                value={form.usage_limit_total}
                onChange={(e) => setForm((f) => ({ ...f, usage_limit_total: e.target.value }))}
              />
            </Field>
            <Field id="cp-per" label="Per-Customer Limit">
              <Input
                id="cp-per"
                type="number"
                min="1"
                value={form.usage_limit_per_customer}
                onChange={(e) =>
                  setForm((f) => ({ ...f, usage_limit_per_customer: e.target.value }))
                }
              />
            </Field>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field id="cp-start" label="Starts At">
              <Input
                id="cp-start"
                type="datetime-local"
                value={form.starts_at}
                onChange={(e) => setForm((f) => ({ ...f, starts_at: e.target.value }))}
              />
            </Field>
            <Field id="cp-end" label="Expires At">
              <Input
                id="cp-end"
                type="datetime-local"
                value={form.ends_at}
                onChange={(e) => setForm((f) => ({ ...f, ends_at: e.target.value }))}
              />
            </Field>
          </div>
          <Field id="cp-desc" label="Description">
            <Input
              id="cp-desc"
              value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
            />
          </Field>
          <div className="flex flex-wrap gap-5">
            <Checkbox
              id="cp-active"
              label="Coupon Active"
              checked={form.is_active}
              onChange={(e) => setForm((f) => ({ ...f, is_active: e.target.checked }))}
            />
            <Checkbox
              id="cp-all"
              label="Applies to All Products"
              checked={form.applies_to_all}
              onChange={(e) => setForm((f) => ({ ...f, applies_to_all: e.target.checked }))}
            />
          </div>

          {!form.applies_to_all && (
            <div className="rounded-xl border border-beige bg-cream/40 p-4 space-y-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-wide text-navy mb-2">
                  Eligible Categories
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-36 overflow-y-auto">
                  {categories.map((c) => (
                    <Checkbox
                      key={c.id}
                      id={`cp-cat-${c.id}`}
                      label={c.name}
                      checked={eligibleCategoryIds.includes(c.id)}
                      onChange={(e) =>
                        setEligibleCategoryIds((prev) =>
                          e.target.checked ? [...prev, c.id] : prev.filter((id) => id !== c.id)
                        )
                      }
                    />
                  ))}
                </div>
              </div>
              <div>
                <p className="text-xs font-bold uppercase tracking-wide text-navy mb-2">
                  Eligible Products
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-36 overflow-y-auto">
                  {products.map((p) => (
                    <Checkbox
                      key={p.id}
                      id={`cp-prod-${p.id}`}
                      label={p.name}
                      checked={eligibleProductIds.includes(p.id)}
                      onChange={(e) =>
                        setEligibleProductIds((prev) =>
                          e.target.checked ? [...prev, p.id] : prev.filter((id) => id !== p.id)
                        )
                      }
                    />
                  ))}
                </div>
              </div>
            </div>
          )}
          <div className="flex justify-end gap-3 pt-4 border-t border-beige">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              Save Coupon
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
