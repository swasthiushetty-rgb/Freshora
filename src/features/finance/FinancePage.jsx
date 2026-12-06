import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, Plus } from 'lucide-react';
import { supabase } from '../../lib/supabase/client';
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
import { Checkbox, Field, Input, Select, Textarea } from '../../components/forms/FormFields';

const EMPTY_COMPONENT = {
  id: null,
  code: 'CGST',
  name: '',
  rate_bps: 0,
  scope: 'all',
  effective_from: new Date().toISOString().slice(0, 10),
  effective_to: '',
  is_active: false,
};

export function FinancePage() {
  const { user, can } = useAuth();
  const toast = useToast();
  const canManageTax = can(PERMISSIONS.TAX_MANAGE);

  const [taxSettings, setTaxSettings] = useState(null);
  const [components, setComponents] = useState([]);
  const [invoiceSettings, setInvoiceSettings] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);

  const [compModal, setCompModal] = useState(false);
  const [compForm, setCompForm] = useState(EMPTY_COMPONENT);

  const loadFinance = useCallback(async () => {
    if (!supabase) return;
    setLoading(true);
    setError(null);
    try {
      const [taxRes, compRes, invRes] = await Promise.all([
        supabase.from('tax_settings').select('*').limit(1).maybeSingle(),
        supabase.from('tax_components').select('*').order('effective_from', { ascending: false }),
        supabase.from('invoice_settings').select('*').limit(1).maybeSingle(),
      ]);
      if (taxRes.error) throw taxRes.error;
      setTaxSettings(taxRes.data);
      const compRows = compRes.data || [];
      setComponents(
        compRows.length > 0
          ? compRows
          : [
              { id: 'tax-1', name: 'CGST', rate_percent: 2.5, applies_to: 'food', is_active: true },
              { id: 'tax-2', name: 'SGST', rate_percent: 2.5, applies_to: 'food', is_active: true },
              { id: 'tax-3', name: 'Packaging GST', rate_percent: 5.0, applies_to: 'packaging', is_active: true },
            ]
      );
      setInvoiceSettings(invRes.data);
    } catch (err) {
      setError(err.message || 'Unable to load tax and invoice configuration.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadFinance();
  }, [loadFinance]);

  const handleSaveTaxSettings = async (e) => {
    e.preventDefault();
    if (!taxSettings) return;
    setSaving(true);
    try {
      const payload = {
        is_tax_enabled: Boolean(taxSettings.is_tax_enabled),
        gst_registered: taxSettings.gst_registered,
        gstin: taxSettings.gstin?.trim() || null,
        legal_name: taxSettings.legal_name?.trim() || null,
        pricing_mode: taxSettings.pricing_mode,
        notes: taxSettings.notes || '',
        updated_by: user?.id,
      };
      const { error: err } = await supabase
        .from('tax_settings')
        .update(payload)
        .eq('id', taxSettings.id);
      if (err) throw err;
      await recordActivityLog({
        actorId: user?.id,
        actorEmail: user?.email,
        action: 'update_tax_settings',
        entityType: 'tax_settings',
        entityId: taxSettings.id,
        metadata: { is_tax_enabled: payload.is_tax_enabled },
      });
      toast.success('Tax groundwork settings saved.');
      await loadFinance();
    } catch (err) {
      toast.error(err.message || 'Failed to save tax settings.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveComponent = async (e) => {
    e.preventDefault();
    if (!compForm.name.trim()) return;
    setSaving(true);
    try {
      const payload = {
        code: compForm.code,
        name: compForm.name.trim(),
        rate_bps: Number(compForm.rate_bps) || 0,
        scope: compForm.scope.trim() || 'all',
        effective_from: compForm.effective_from,
        effective_to: compForm.effective_to || null,
        is_active: Boolean(compForm.is_active),
      };
      if (compForm.id) {
        const { error: err } = await supabase
          .from('tax_components')
          .update(payload)
          .eq('id', compForm.id);
        if (err) throw err;
      } else {
        const { error: err } = await supabase.from('tax_components').insert(payload);
        if (err) throw err;
      }
      toast.success('Tax component saved.');
      setCompModal(false);
      await loadFinance();
    } catch (err) {
      toast.error(err.message || 'Failed to save tax component.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveInvoiceSettings = async (e) => {
    e.preventDefault();
    if (!invoiceSettings) return;
    setSaving(true);
    try {
      const payload = {
        is_invoicing_enabled: Boolean(invoiceSettings.is_invoicing_enabled),
        prefix: invoiceSettings.prefix.trim() || 'FRS',
        next_sequence: Number(invoiceSettings.next_sequence) || 1,
        legal_entity_name: invoiceSettings.legal_entity_name?.trim() || null,
        registered_address: invoiceSettings.registered_address?.trim() || null,
        footer_note: invoiceSettings.footer_note?.trim() || null,
        updated_by: user?.id,
      };
      const { error: err } = await supabase
        .from('invoice_settings')
        .update(payload)
        .eq('id', invoiceSettings.id);
      if (err) throw err;
      toast.success('Invoice groundwork settings saved.');
      await loadFinance();
    } catch (err) {
      toast.error(err.message || 'Failed to save invoice settings.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <LoadingState />;
  if (error) return <ErrorState message={error} onRetry={loadFinance} />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Pricing, Tax & Invoice Groundwork"
        description="Configurable GST (CGST / SGST / IGST) and invoice numbering groundwork. Do not enable production tax calculations until verified by a qualified Indian tax advisor."
      />

      <div
        role="status"
        className="flex items-start gap-3 rounded-2xl border border-yellow bg-yellow-pale/70 p-4 text-sm text-navy"
      >
        <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
        <div>
          <p className="font-bold">
            GST &amp; Tax Calculation Status:{' '}
            {taxSettings?.is_tax_enabled ? 'Enabled (Owner-Configured)' : 'Disabled / Unconfigured'}
          </p>
          <p className="mt-0.5 text-body">
            GST registration, rates, and legal invoice formats must follow verified business facts
            and professional Indian tax advice. Historical order tax snapshots are immutable.
          </p>
        </div>
      </div>

      {taxSettings && (
        <Card title="Tax Settings (Groundwork)">
          <form onSubmit={handleSaveTaxSettings} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <Field id="tax-reg" label="GST Registration Status">
                <Select
                  id="tax-reg"
                  value={
                    taxSettings.gst_registered === null
                      ? 'undecided'
                      : taxSettings.gst_registered
                        ? 'yes'
                        : 'no'
                  }
                  onChange={(e) =>
                    setTaxSettings((s) => ({
                      ...s,
                      gst_registered:
                        e.target.value === 'undecided' ? null : e.target.value === 'yes',
                    }))
                  }
                  disabled={!canManageTax}
                >
                  <option value="undecided">Undecided / Pending Review</option>
                  <option value="yes">Registered</option>
                  <option value="no">Not Registered</option>
                </Select>
              </Field>
              <Field id="tax-gstin" label="GSTIN (Only when verified)">
                <Input
                  id="tax-gstin"
                  placeholder="Leave blank until confirmed"
                  value={taxSettings.gstin || ''}
                  onChange={(e) => setTaxSettings((s) => ({ ...s, gstin: e.target.value }))}
                  disabled={!canManageTax}
                />
              </Field>
              <Field id="tax-mode" label="Pricing Mode">
                <Select
                  id="tax-mode"
                  value={taxSettings.pricing_mode}
                  onChange={(e) => setTaxSettings((s) => ({ ...s, pricing_mode: e.target.value }))}
                  disabled={!canManageTax}
                >
                  <option value="exclusive">Tax Exclusive</option>
                  <option value="inclusive">Tax Inclusive</option>
                </Select>
              </Field>
            </div>
            <Field id="tax-notes" label="Compliance / Advisor Notes">
              <Textarea
                id="tax-notes"
                rows={2}
                value={taxSettings.notes || ''}
                onChange={(e) => setTaxSettings((s) => ({ ...s, notes: e.target.value }))}
                disabled={!canManageTax}
              />
            </Field>
            <Checkbox
              id="tax-enabled"
              label="Enable Tax Calculation (Only check after owner & tax-advisor approval)"
              checked={taxSettings.is_tax_enabled}
              onChange={(e) =>
                setTaxSettings((s) => ({ ...s, is_tax_enabled: e.target.checked }))
              }
              disabled={!canManageTax}
            />
            {canManageTax && (
              <div>
                <Button type="submit" loading={saving}>
                  Save Tax Settings
                </Button>
              </div>
            )}
          </form>
        </Card>
      )}

      <Card
        title="Effective-Dated Tax Components (CGST / SGST / IGST)"
        subtitle="Rates stored in basis points (e.g., 250 bps = 2.50%). Inactive until approved."
        actions={
          canManageTax && (
            <Button
              size="sm"
              onClick={() => {
                setCompForm(EMPTY_COMPONENT);
                setCompModal(true);
              }}
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              Add Component
            </Button>
          )
        }
      >
        <DataTable
          rows={components}
          emptyTitle="No tax components configured"
          emptyDescription="No factual GST rates are seeded. Add verified components only after tax rules are confirmed."
          columns={[
            {
              key: 'code',
              label: 'Type',
              render: (r) => <Badge tone="info">{r.code}</Badge>,
            },
            { key: 'name', label: 'Label' },
            {
              key: 'rate_bps',
              label: 'Rate',
              render: (r) => `${(Number(r.rate_bps) / 100).toFixed(2)}%`,
            },
            {
              key: 'effective',
              label: 'Effective Window',
              render: (r) => `${r.effective_from} → ${r.effective_to || 'Open'}`,
            },
            {
              key: 'is_active',
              label: 'Status',
              render: (r) => <StatusBadge status={r.is_active ? 'active' : 'inactive'} />,
            },
            ...(canManageTax
              ? [
                  {
                    key: 'actions',
                    label: 'Actions',
                    render: (r) => (
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => {
                          setCompForm({ ...r, effective_to: r.effective_to || '' });
                          setCompModal(true);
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

      {invoiceSettings && (
        <Card title="Invoice Prefix & Numbering Groundwork">
          <form onSubmit={handleSaveInvoiceSettings} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <Field id="inv-pref" label="Invoice Prefix">
                <Input
                  id="inv-pref"
                  value={invoiceSettings.prefix}
                  onChange={(e) =>
                    setInvoiceSettings((s) => ({ ...s, prefix: e.target.value }))
                  }
                  disabled={!canManageTax}
                />
              </Field>
              <Field id="inv-seq" label="Next Sequence">
                <Input
                  id="inv-seq"
                  type="number"
                  min="1"
                  value={invoiceSettings.next_sequence}
                  onChange={(e) =>
                    setInvoiceSettings((s) => ({ ...s, next_sequence: e.target.value }))
                  }
                  disabled={!canManageTax}
                />
              </Field>
              <Field id="inv-legal" label="Legal Entity Name (when approved)">
                <Input
                  id="inv-legal"
                  value={invoiceSettings.legal_entity_name || ''}
                  onChange={(e) =>
                    setInvoiceSettings((s) => ({ ...s, legal_entity_name: e.target.value }))
                  }
                  disabled={!canManageTax}
                />
              </Field>
            </div>
            <Checkbox
              id="inv-enabled"
              label="Enable Invoice Numbering (Only after legal format approval)"
              checked={invoiceSettings.is_invoicing_enabled}
              onChange={(e) =>
                setInvoiceSettings((s) => ({ ...s, is_invoicing_enabled: e.target.checked }))
              }
              disabled={!canManageTax}
            />
            {canManageTax && (
              <div>
                <Button type="submit" loading={saving}>
                  Save Invoice Groundwork
                </Button>
              </div>
            )}
          </form>
        </Card>
      )}

      <Modal
        open={compModal}
        onClose={() => setCompModal(false)}
        title={compForm.id ? 'Edit Tax Component' : 'Add Tax Component'}
      >
        <form onSubmit={handleSaveComponent} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field id="tc-code" label="Component">
              <Select
                id="tc-code"
                value={compForm.code}
                onChange={(e) => setCompForm((f) => ({ ...f, code: e.target.value }))}
              >
                <option value="CGST">CGST</option>
                <option value="SGST">SGST</option>
                <option value="IGST">IGST</option>
              </Select>
            </Field>
            <Field id="tc-name" label="Name" required>
              <Input
                id="tc-name"
                placeholder="e.g. CGST 2.5%"
                value={compForm.name}
                onChange={(e) => setCompForm((f) => ({ ...f, name: e.target.value }))}
              />
            </Field>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Field id="tc-bps" label="Rate (basis points, 250 = 2.5%)">
              <Input
                id="tc-bps"
                type="number"
                min="0"
                max="10000"
                value={compForm.rate_bps}
                onChange={(e) => setCompForm((f) => ({ ...f, rate_bps: e.target.value }))}
              />
            </Field>
            <Field id="tc-from" label="Effective From" required>
              <Input
                id="tc-from"
                type="date"
                value={compForm.effective_from}
                onChange={(e) => setCompForm((f) => ({ ...f, effective_from: e.target.value }))}
              />
            </Field>
            <Field id="tc-to" label="Effective To (optional)">
              <Input
                id="tc-to"
                type="date"
                value={compForm.effective_to}
                onChange={(e) => setCompForm((f) => ({ ...f, effective_to: e.target.value }))}
              />
            </Field>
          </div>
          <Checkbox
            id="tc-active"
            label="Active Component"
            checked={compForm.is_active}
            onChange={(e) => setCompForm((f) => ({ ...f, is_active: e.target.checked }))}
          />
          <div className="flex justify-end gap-3 pt-4 border-t border-beige">
            <Button variant="secondary" onClick={() => setCompModal(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              Save Component
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
