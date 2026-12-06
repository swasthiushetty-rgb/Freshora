import { useCallback, useEffect, useMemo, useState } from 'react';
import { Archive, Edit2, Plus } from 'lucide-react';
import { supabase } from '../../lib/supabase/client';
import { slugify } from '../../lib/formatting/formatters';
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
import { ImageUploader } from '../../components/forms/ImageUploader';

const INITIAL_FORM = {
  id: null,
  parent_id: '',
  name: '',
  slug: '',
  description: '',
  image_url: '',
  storage_path: '',
  banner_url: '',
  banner_storage_path: '',
  display_order: 0,
  is_active: true,
  show_on_home: true,
  is_paused: false,
};

export function CategoriesPage() {
  const { user, can } = useAuth();
  const toast = useToast();
  const canManage = can(PERMISSIONS.CATEGORIES_MANAGE);

  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(INITIAL_FORM);
  const [formError, setFormError] = useState(null);
  const [saving, setSaving] = useState(false);
  const [archiveTarget, setArchiveTarget] = useState(null);

  const loadCategories = useCallback(async () => {
    if (!supabase) return;
    setLoading(true);
    setError(null);
    try {
      const { data, error: err } = await supabase
        .from('categories')
        .select('*')
        .order('parent_id', { ascending: true, nullsFirst: true })
        .order('display_order', { ascending: true })
        .order('name', { ascending: true });
      if (err) throw err;
      setCategories(data || []);
    } catch (err) {
      setError(err.message || 'Unable to load categories.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCategories();
  }, [loadCategories]);

  const parentCategories = useMemo(() => {
    const descendants = new Set();
    if (form.id) {
      const queue = [form.id];
      while (queue.length > 0) {
        const cur = queue.shift();
        descendants.add(cur);
        categories
          .filter((c) => c.parent_id === cur && !descendants.has(c.id))
          .forEach((c) => queue.push(c.id));
      }
    }
    return categories.filter((c) => !c.parent_id && !descendants.has(c.id));
  }, [categories, form.id]);

  const parentNameMap = useMemo(() => {
    const map = {};
    categories.forEach((c) => {
      map[c.id] = c.name;
    });
    return map;
  }, [categories]);

  const openCreate = () => {
    setForm(INITIAL_FORM);
    setFormError(null);
    setModalOpen(true);
  };

  const openEdit = (cat) => {
    setForm({
      id: cat.id,
      parent_id: cat.parent_id || '',
      name: cat.name,
      slug: cat.slug,
      description: cat.description || '',
      image_url: cat.image_url || '',
      storage_path: cat.storage_path || '',
      banner_url: cat.banner_url || '',
      banner_storage_path: cat.banner_storage_path || '',
      display_order: cat.display_order ?? 0,
      is_active: Boolean(cat.is_active),
      show_on_home: Boolean(cat.show_on_home),
      is_paused: Boolean(cat.is_paused),
    });
    setFormError(null);
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setFormError(null);
    const trimmedName = form.name.trim();
    const finalSlug = slugify(form.slug || trimmedName);
    if (!trimmedName || !finalSlug) {
      setFormError('Category name and valid slug are required.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        parent_id: form.parent_id || null,
        name: trimmedName,
        slug: finalSlug,
        description: form.description.trim(),
        image_url: form.image_url || null,
        storage_path: form.storage_path || null,
        banner_url: form.banner_url || null,
        banner_storage_path: form.banner_storage_path || null,
        display_order: Number(form.display_order) || 0,
        is_active: Boolean(form.is_active),
        show_on_home: Boolean(form.show_on_home),
        is_paused: Boolean(form.is_paused),
      };

      if (form.id) {
        const { error: err } = await supabase.from('categories').update(payload).eq('id', form.id);
        if (err) throw err;
        await recordActivityLog({
          actorId: user?.id,
          actorEmail: user?.email,
          action: 'update_category',
          entityType: 'category',
          entityId: form.id,
          metadata: { name: trimmedName },
        });
        toast.success('Category updated.');
      } else {
        const { data: inserted, error: err } = await supabase
          .from('categories')
          .insert(payload)
          .select('id')
          .single();
        if (err) throw err;
        await recordActivityLog({
          actorId: user?.id,
          actorEmail: user?.email,
          action: 'create_category',
          entityType: 'category',
          entityId: inserted?.id,
          metadata: { name: trimmedName },
        });
        toast.success('Category created.');
      }

      setModalOpen(false);
      await loadCategories();
    } catch (err) {
      setFormError(err.message || 'Unable to save category.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async () => {
    if (!archiveTarget) return;
    setSaving(true);
    try {
      const nextActive = !archiveTarget.is_active;
      const { error: err } = await supabase
        .from('categories')
        .update({ is_active: nextActive })
        .eq('id', archiveTarget.id);
      if (err) throw err;
      await recordActivityLog({
        actorId: user?.id,
        actorEmail: user?.email,
        action: nextActive ? 'activate_category' : 'deactivate_category',
        entityType: 'category',
        entityId: archiveTarget.id,
        metadata: { name: archiveTarget.name },
      });
      toast.success(nextActive ? 'Category activated.' : 'Category deactivated.');
      setArchiveTarget(null);
      await loadCategories();
    } catch (err) {
      toast.error(err.message || 'Action failed.');
    } finally {
      setSaving(false);
    }
  };

  const columns = [
    {
      key: 'name',
      label: 'Category',
      render: (row) => (
        <div className="flex items-center gap-3">
          {row.image_url ? (
            <img
              src={row.image_url}
              alt={row.name}
              className="h-10 w-10 rounded-xl object-cover border border-beige"
            />
          ) : (
            <div className="h-10 w-10 rounded-xl bg-peach flex items-center justify-center text-xs font-bold text-navy">
              {row.name.slice(0, 2).toUpperCase()}
            </div>
          )}
          <div>
            <p className="font-bold text-navy">
              {row.parent_id ? `↳ ${row.name}` : row.name}
            </p>
            <p className="text-xs text-muted">/{row.slug}</p>
          </div>
        </div>
      ),
    },
    {
      key: 'parent',
      label: 'Type / Parent',
      render: (row) =>
        row.parent_id ? (
          <Badge tone="info">Subcategory of {parentNameMap[row.parent_id] || 'Parent'}</Badge>
        ) : (
          <Badge tone="neutral">Main Category</Badge>
        ),
    },
    { key: 'display_order', label: 'Order' },
    {
      key: 'status',
      label: 'Status',
      render: (row) => (
        <div className="flex flex-wrap gap-1.5">
          <StatusBadge status={row.is_active ? 'active' : 'inactive'} />
          {row.is_paused && <Badge tone="danger">Paused</Badge>}
        </div>
      ),
    },
    ...(canManage
      ? [
          {
            key: 'actions',
            label: 'Actions',
            render: (row) => (
              <div className="flex items-center gap-2">
                <Button size="sm" variant="secondary" onClick={() => openEdit(row)}>
                  <Edit2 className="w-3.5 h-3.5" aria-hidden="true" />
                  Edit
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setArchiveTarget(row)}>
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
        title="Categories & Subcategories"
        description="Manage main categories and nested subcategories. Historically referenced categories are deactivated safely rather than deleted."
        actions={
          canManage && (
            <Button onClick={openCreate}>
              <Plus className="w-4 h-4" aria-hidden="true" />
              New Category
            </Button>
          )
        }
      />

      <DataTable
        columns={columns}
        rows={categories}
        loading={loading}
        error={error}
        onRetry={loadCategories}
        emptyTitle="No categories found"
        emptyDescription="Run database_setup.sql to seed the 6 initial Freshora categories and 17 subcategories."
      />

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={form.id ? 'Edit Category' : 'Create Category'}
      >
        <form onSubmit={handleSave} className="space-y-4">
          {formError && (
            <p className="rounded-xl border border-status-error/30 bg-status-error/5 px-3 py-2 text-sm text-status-error">
              {formError}
            </p>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field id="cat-name" label="Name" required>
              <Input
                id="cat-name"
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
            <Field id="cat-slug" label="Slug" required>
              <Input
                id="cat-slug"
                value={form.slug}
                onChange={(e) => setForm((f) => ({ ...f, slug: e.target.value }))}
              />
            </Field>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field id="cat-parent" label="Parent Category (optional)">
              <Select
                id="cat-parent"
                value={form.parent_id}
                onChange={(e) => setForm((f) => ({ ...f, parent_id: e.target.value }))}
              >
                <option value="">None (Main Category)</option>
                {parentCategories
                  .filter((p) => p.id !== form.id)
                  .map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
              </Select>
            </Field>
            <Field id="cat-order" label="Display Order">
              <Input
                id="cat-order"
                type="number"
                value={form.display_order}
                onChange={(e) => setForm((f) => ({ ...f, display_order: e.target.value }))}
              />
            </Field>
          </div>

          <Field id="cat-desc" label="Description">
            <Textarea
              id="cat-desc"
              value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
            />
          </Field>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <p className="text-xs font-bold uppercase tracking-wide text-navy">Category Card Image</p>
              {form.image_url && (
                <img
                  src={form.image_url}
                  alt={form.name || 'Category preview'}
                  className="h-20 w-20 rounded-xl object-cover border border-beige"
                />
              )}
              <ImageUploader
                folder="categories"
                label={form.image_url ? 'Replace Card Image' : 'Upload Card Image'}
                onUploaded={({ storage_path, public_url }) =>
                  setForm((f) => ({ ...f, storage_path, image_url: public_url }))
                }
              />
            </div>

            <div className="space-y-2">
              <p className="text-xs font-bold uppercase tracking-wide text-navy">Category Page Banner</p>
              {form.banner_url && (
                <img
                  src={form.banner_url}
                  alt={`${form.name || 'Category'} banner`}
                  className="h-20 w-full rounded-xl object-cover border border-beige"
                />
              )}
              <ImageUploader
                folder="categories/banners"
                label={form.banner_url ? 'Replace Banner' : 'Upload Banner'}
                onUploaded={({ storage_path, public_url }) =>
                  setForm((f) => ({ ...f, banner_storage_path: storage_path, banner_url: public_url }))
                }
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-5 pt-2">
            <Checkbox
              id="cat-active"
              label="Active"
              checked={form.is_active}
              onChange={(e) => setForm((f) => ({ ...f, is_active: e.target.checked }))}
            />
            <Checkbox
              id="cat-home"
              label="Show on Homepage"
              checked={form.show_on_home}
              onChange={(e) => setForm((f) => ({ ...f, show_on_home: e.target.checked }))}
            />
            <Checkbox
              id="cat-paused"
              label="Pause Category Orders"
              checked={form.is_paused}
              onChange={(e) => setForm((f) => ({ ...f, is_paused: e.target.checked }))}
            />
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-beige">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              {form.id ? 'Save Changes' : 'Create Category'}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(archiveTarget)}
        onClose={() => setArchiveTarget(null)}
        onConfirm={handleToggleActive}
        loading={saving}
        variant={archiveTarget?.is_active ? 'danger' : 'primary'}
        title={archiveTarget?.is_active ? 'Deactivate Category?' : 'Activate Category?'}
        message={`Are you sure you want to ${archiveTarget?.is_active ? 'deactivate' : 'activate'} "${archiveTarget?.name}"? Existing products and historical orders remain intact.`}
        confirmLabel={archiveTarget?.is_active ? 'Deactivate' : 'Activate'}
      />
    </div>
  );
}
