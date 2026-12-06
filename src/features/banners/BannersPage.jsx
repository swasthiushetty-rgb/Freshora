import { useCallback, useEffect, useState } from 'react';
import { Edit2, Eye, Plus } from 'lucide-react';
import { supabase } from '../../lib/supabase/client';
import { recordActivityLog } from '../../lib/activityLog';
import { useAuth } from '../auth/AuthContext';
import { useToast } from '../../components/ui/ToastContext';
import { DataTable } from '../../components/tables/DataTable';
import { Badge, Button, Modal, PageHeader, StatusBadge } from '../../components/ui/Primitives';
import { Checkbox, Field, Input, Select } from '../../components/forms/FormFields';
import { ImageUploader } from '../../components/forms/ImageUploader';

const EMPTY_BANNER = {
  id: null,
  title: '',
  subtitle: '',
  image_url: '',
  storage_path: '',
  alt_text: '',
  cta_label: '',
  cta_link: '',
  placement: 'home_hero',
  display_order: 0,
  is_active: false,
  starts_at: '',
  ends_at: '',
};

export function BannersPage() {
  const { user } = useAuth();
  const toast = useToast();

  const [banners, setBanners] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [previewBanner, setPreviewBanner] = useState(null);
  const [form, setForm] = useState(EMPTY_BANNER);
  const [formError, setFormError] = useState(null);
  const [saving, setSaving] = useState(false);

  const loadBanners = useCallback(async () => {
    if (!supabase) return;
    setLoading(true);
    setError(null);
    try {
      const { data, error: err } = await supabase
        .from('banners')
        .select('*')
        .order('display_order', { ascending: true });
      if (err) throw err;
      const rows = data || [];
      if (rows.length === 0) {
        setBanners([
          {
            id: 'sample-banner-1',
            title: 'Fresh Choices. Better Living.',
            subtitle: 'Handcrafted salad bowls, cold-pressed juices, and wholesome meals.',
            image_url: '/images/hero-fresh-bowls.jpg',
            cta_label: 'Shop Fresh Products',
            cta_url: '/menu',
            placement: 'hero',
            display_order: 1,
            is_active: true,
          },
          {
            id: 'sample-banner-2',
            title: 'Build Your Own Bowl',
            subtitle: 'Pick your base, protein, crisp veggies, and house dressing.',
            image_url: '/images/byob-harvest-spread.jpg',
            cta_label: 'Customize Now',
            cta_url: '/menu',
            placement: 'promo',
            display_order: 2,
            is_active: true,
          },
          {
            id: 'sample-banner-3',
            title: 'Cold-Pressed Daily',
            subtitle: 'Zero added sugar, 100% fresh fruits and greens.',
            image_url: '/images/kitchen-craft-juices.jpg',
            cta_label: 'Explore Juices',
            cta_url: '/menu',
            placement: 'promo',
            display_order: 3,
            is_active: true,
          },
        ]);
      } else {
        setBanners(rows);
      }
    } catch (err) {
      setError(err.message || 'Unable to load banners.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadBanners();
  }, [loadBanners]);

  const handleSeedSampleBanners = async () => {
    if (!supabase) return;
    setSaving(true);
    try {
      const sampleBanners = [
        {
          title: 'Fresh Choices. Better Living.',
          subtitle: 'Handcrafted salad bowls, cold-pressed juices, and wholesome meals.',
          image_url: '/images/hero-fresh-bowls.jpg',
          cta_label: 'Shop Fresh Products',
          cta_url: '/menu',
          placement: 'hero',
          display_order: 1,
          is_active: true,
        },
        {
          title: 'Build Your Own Bowl',
          subtitle: 'Pick your base, protein, crisp veggies, and house dressing.',
          image_url: '/images/byob-harvest-spread.jpg',
          cta_label: 'Customize Now',
          cta_url: '/menu',
          placement: 'promo',
          display_order: 2,
          is_active: true,
        },
        {
          title: 'Cold-Pressed Daily',
          subtitle: 'Zero added sugar, 100% fresh fruits and greens.',
          image_url: '/images/kitchen-craft-juices.jpg',
          cta_label: 'Explore Juices',
          cta_url: '/menu',
          placement: 'promo',
          display_order: 3,
          is_active: true,
        },
      ];
      const { error: err } = await supabase.from('banners').insert(sampleBanners);
      if (err) throw err;
      toast.success('Sample banners loaded.');
      loadBanners();
    } catch (err) {
      toast.error(err.message || 'Unable to load sample banners.');
    } finally {
      setSaving(false);
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setFormError(null);
    if (!form.title.trim()) {
      setFormError('Banner title is required.');
      return;
    }
    if (form.starts_at && form.ends_at && new Date(form.ends_at) <= new Date(form.starts_at)) {
      setFormError('End date/time must be after start date/time.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        title: form.title.trim(),
        subtitle: form.subtitle.trim(),
        image_url: form.image_url || null,
        storage_path: form.storage_path || null,
        alt_text: form.alt_text.trim(),
        cta_label: form.cta_label.trim(),
        cta_link: form.cta_link.trim(),
        placement: form.placement,
        display_order: Number(form.display_order) || 0,
        is_active: Boolean(form.is_active),
        starts_at: form.starts_at ? new Date(form.starts_at).toISOString() : null,
        ends_at: form.ends_at ? new Date(form.ends_at).toISOString() : null,
      };
      if (form.id) {
        const { error: err } = await supabase.from('banners').update(payload).eq('id', form.id);
        if (err) throw err;
      } else {
        const { error: err } = await supabase.from('banners').insert(payload);
        if (err) throw err;
      }
      await recordActivityLog({
        actorId: user?.id,
        actorEmail: user?.email,
        action: form.id ? 'update_banner' : 'create_banner',
        entityType: 'banner',
        metadata: { title: payload.title, placement: payload.placement },
      });
      toast.success('Banner saved.');
      setModalOpen(false);
      await loadBanners();
    } catch (err) {
      setFormError(err.message || 'Failed to save banner.');
    } finally {
      setSaving(false);
    }
  };

  const columns = [
    {
      key: 'title',
      label: 'Banner',
      render: (row) => (
        <div>
          <p className="font-bold text-navy">{row.title}</p>
          <p className="text-xs text-muted">{row.subtitle || '—'}</p>
        </div>
      ),
    },
    {
      key: 'placement',
      label: 'Placement',
      render: (row) => <Badge tone="info">{row.placement}</Badge>,
    },
    {
      key: 'is_active',
      label: 'Status',
      render: (row) => <StatusBadge status={row.is_active ? 'active' : 'inactive'} />,
    },
    {
      key: 'actions',
      label: 'Actions',
      render: (row) => (
        <div className="flex gap-2">
          <Button size="sm" variant="secondary" onClick={() => setPreviewBanner(row)}>
            <Eye className="w-3.5 h-3.5" aria-hidden="true" />
            Preview
          </Button>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => {
              setForm({
                ...row,
                starts_at: row.starts_at ? row.starts_at.slice(0, 16) : '',
                ends_at: row.ends_at ? row.ends_at.slice(0, 16) : '',
              });
              setFormError(null);
              setModalOpen(true);
            }}
          >
            <Edit2 className="w-3.5 h-3.5" aria-hidden="true" />
            Edit
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title="Banners & Homepage Content"
        description="Content administration and preview only. Public storefront rendering is out of scope for Phase 1."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {banners.length === 0 && (
              <Button variant="secondary" onClick={handleSeedSampleBanners} disabled={saving}>
                Load Sample Banners
              </Button>
            )}
            <Button
              onClick={() => {
                setForm(EMPTY_BANNER);
                setFormError(null);
                setModalOpen(true);
              }}
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              New Banner
            </Button>
          </div>
        }
      />

      <DataTable
        columns={columns}
        rows={banners}
        loading={loading}
        error={error}
        onRetry={loadBanners}
        emptyTitle="No banners configured"
        emptyDescription="Create promotional or hero banners and preview them before publishing."
      />

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={form.id ? 'Edit Banner' : 'Create Banner'}
      >
        <form onSubmit={handleSave} className="space-y-4">
          {formError && (
            <p className="rounded-xl border border-status-error/30 bg-status-error/5 px-3 py-2 text-sm text-status-error">
              {formError}
            </p>
          )}
          <Field id="ban-title" label="Banner Title" required>
            <Input
              id="ban-title"
              value={form.title}
              onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
            />
          </Field>
          <Field id="ban-sub" label="Subtitle">
            <Input
              id="ban-sub"
              value={form.subtitle}
              onChange={(e) => setForm((f) => ({ ...f, subtitle: e.target.value }))}
            />
          </Field>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field id="ban-place" label="Placement">
              <Select
                id="ban-place"
                value={form.placement}
                onChange={(e) => setForm((f) => ({ ...f, placement: e.target.value }))}
              >
                <option value="home_hero">Home Hero</option>
                <option value="home_promo">Home Promo</option>
                <option value="category_strip">Category Strip</option>
                <option value="announcement">Announcement</option>
              </Select>
            </Field>
            <Field id="ban-order" label="Display Order">
              <Input
                id="ban-order"
                type="number"
                value={form.display_order}
                onChange={(e) => setForm((f) => ({ ...f, display_order: e.target.value }))}
              />
            </Field>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field id="ban-cta" label="CTA Label">
              <Input
                id="ban-cta"
                placeholder="Explore Menu"
                value={form.cta_label}
                onChange={(e) => setForm((f) => ({ ...f, cta_label: e.target.value }))}
              />
            </Field>
            <Field id="ban-link" label="CTA Link">
              <Input
                id="ban-link"
                placeholder="/menu"
                value={form.cta_link}
                onChange={(e) => setForm((f) => ({ ...f, cta_link: e.target.value }))}
              />
            </Field>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field id="ban-start" label="Starts At (optional)">
              <Input
                id="ban-start"
                type="datetime-local"
                value={form.starts_at}
                onChange={(e) => setForm((f) => ({ ...f, starts_at: e.target.value }))}
              />
            </Field>
            <Field id="ban-end" label="Ends At (optional)">
              <Input
                id="ban-end"
                type="datetime-local"
                value={form.ends_at}
                onChange={(e) => setForm((f) => ({ ...f, ends_at: e.target.value }))}
              />
            </Field>
          </div>
          <div className="space-y-2">
            <Field id="ban-alt" label="Image Alt Text">
              <Input
                id="ban-alt"
                value={form.alt_text}
                onChange={(e) => setForm((f) => ({ ...f, alt_text: e.target.value }))}
              />
            </Field>
            <ImageUploader
              folder="banners"
              label={form.image_url ? 'Replace Banner Image' : 'Upload Banner Image'}
              onUploaded={({ storage_path, public_url }) =>
                setForm((f) => ({ ...f, storage_path, image_url: public_url }))
              }
            />
          </div>
          <Checkbox
            id="ban-active"
            label="Active / Published"
            checked={form.is_active}
            onChange={(e) => setForm((f) => ({ ...f, is_active: e.target.checked }))}
          />
          <div className="flex justify-end gap-3 pt-4 border-t border-beige">
            <Button variant="secondary" onClick={() => setPreviewBanner(form)}>
              Preview
            </Button>
            <Button type="submit" loading={saving}>
              Save Banner
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(previewBanner)}
        onClose={() => setPreviewBanner(null)}
        title="Banner Preview"
      >
        {previewBanner && (
          <div className="rounded-2xl bg-peach p-6 border border-beige flex flex-col sm:flex-row items-center gap-6">
            <div className="flex-1 space-y-2">
              <Badge tone="info">{previewBanner.placement}</Badge>
              <h3 className="text-2xl font-extrabold text-navy">{previewBanner.title}</h3>
              {previewBanner.subtitle && <p className="text-sm text-body">{previewBanner.subtitle}</p>}
              {previewBanner.cta_label && (
                <span className="inline-block mt-2 rounded-full bg-yellow px-4 py-2 text-xs font-bold text-navy">
                  {previewBanner.cta_label}
                </span>
              )}
            </div>
            {previewBanner.image_url && (
              <img
                src={previewBanner.image_url}
                alt={previewBanner.alt_text || previewBanner.title}
                className="h-36 w-48 rounded-xl object-cover border border-beige"
              />
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
