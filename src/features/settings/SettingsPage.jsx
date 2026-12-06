import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase/client';
import { recordActivityLog } from '../../lib/activityLog';
import { PERMISSIONS } from '../../lib/permissions/permissions';
import { useAuth } from '../auth/AuthContext';
import { useToast } from '../../components/ui/ToastContext';
import { Button, Card, ErrorState, LoadingState, PageHeader } from '../../components/ui/Primitives';
import { Checkbox, Field, Input } from '../../components/forms/FormFields';

export function SettingsPage() {
  const { user, can } = useAuth();
  const toast = useToast();
  const canManage = can(PERMISSIONS.SETTINGS_MANAGE);

  const [brand, setBrand] = useState(null);
  const [delivery, setDelivery] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);

  const loadSettings = useCallback(async () => {
    if (!supabase) return;
    setLoading(true);
    setError(null);
    try {
      const { data, error: err } = await supabase
        .from('business_settings')
        .select('key, value')
        .in('key', ['brand_profile', 'delivery_config']);
      if (err) throw err;
      setBrand(data?.find((d) => d.key === 'brand_profile')?.value || {});
      setDelivery(data?.find((d) => d.key === 'delivery_config')?.value || {});
    } catch (err) {
      setError(err.message || 'Unable to load business settings.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const { error: bErr } = await supabase
        .from('business_settings')
        .update({ value: { ...brand, configured: true }, updated_by: user?.id })
        .eq('key', 'brand_profile');
      if (bErr) throw bErr;

      const { error: dErr } = await supabase
        .from('business_settings')
        .update({ value: delivery, updated_by: user?.id })
        .eq('key', 'delivery_config');
      if (dErr) throw dErr;

      await recordActivityLog({
        actorId: user?.id,
        actorEmail: user?.email,
        action: 'update_business_settings',
        entityType: 'business_settings',
      });
      toast.success('Business settings updated.');
      await loadSettings();
    } catch (err) {
      toast.error(err.message || 'Unable to update settings.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <LoadingState />;
  if (error) return <ErrorState message={error} onRetry={loadSettings} />;

  return (
    <div>
      <PageHeader
        title="Single-Brand & Business Settings"
        description="Configure verified Freshora contact info, kitchen location, and FSSAI details. Leave fields blank until verified."
      />

      <form onSubmit={handleSave} className="space-y-6">
        <Card title="Brand Identity & Compliance (Single-Brand)">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field id="set-brand" label="Brand Name">
              <Input
                id="set-brand"
                value={brand?.brand_name || 'Freshora'}
                onChange={(e) => setBrand((b) => ({ ...b, brand_name: e.target.value }))}
                disabled={!canManage}
              />
            </Field>
            <Field id="set-tag" label="Tagline">
              <Input
                id="set-tag"
                value={brand?.tagline || ''}
                onChange={(e) => setBrand((b) => ({ ...b, tagline: e.target.value }))}
                disabled={!canManage}
              />
            </Field>
            <Field id="set-email" label="Verified Support Email">
              <Input
                id="set-email"
                type="email"
                placeholder="Not configured yet"
                value={brand?.contact_email || ''}
                onChange={(e) => setBrand((b) => ({ ...b, contact_email: e.target.value }))}
                disabled={!canManage}
              />
            </Field>
            <Field id="set-phone" label="Verified Support Phone">
              <Input
                id="set-phone"
                placeholder="Not configured yet"
                value={brand?.contact_phone || ''}
                onChange={(e) => setBrand((b) => ({ ...b, contact_phone: e.target.value }))}
                disabled={!canManage}
              />
            </Field>
            <Field id="set-fssai" label="FSSAI Registration / Licence Number">
              <Input
                id="set-fssai"
                placeholder="Enter only verified FSSAI number"
                value={brand?.fssai_number || ''}
                onChange={(e) => setBrand((b) => ({ ...b, fssai_number: e.target.value }))}
                disabled={!canManage}
              />
            </Field>
            <Field id="set-fssai-cat" label="FSSAI Category">
              <Input
                id="set-fssai-cat"
                placeholder="e.g. Registration / State Licence"
                value={brand?.fssai_category || ''}
                onChange={(e) => setBrand((b) => ({ ...b, fssai_category: e.target.value }))}
                disabled={!canManage}
              />
            </Field>
          </div>
          <p className="mt-3 text-xs text-muted">
            Locale defaults: <strong>{brand?.currency || 'INR'} ({brand?.currency_symbol || '₹'})</strong> •{' '}
            <strong>{brand?.timezone || 'Asia/Kolkata'}</strong> •{' '}
            {brand?.city || 'Mangaluru'}, {brand?.state || 'Karnataka'}
          </p>
        </Card>

        <Card title="Kitchen Address & Delivery Serviceability">
          <div className="space-y-4">
            <Field id="set-kitchen" label="Final Kitchen Address (Mangaluru)">
              <Input
                id="set-kitchen"
                placeholder="Enter verified kitchen address before enabling delivery"
                value={delivery?.kitchen_address || ''}
                onChange={(e) => setDelivery((d) => ({ ...d, kitchen_address: e.target.value }))}
                disabled={!canManage}
              />
            </Field>
            <Checkbox
              id="set-del-en"
              label="Enable Delivery Serviceability (only after kitchen address and zones are approved)"
              checked={delivery?.is_enabled}
              onChange={(e) => setDelivery((d) => ({ ...d, is_enabled: e.target.checked }))}
              disabled={!canManage}
            />
          </div>
        </Card>

        {canManage && (
          <div>
            <Button type="submit" loading={saving}>
              Save Business Settings
            </Button>
          </div>
        )}
      </form>
    </div>
  );
}
