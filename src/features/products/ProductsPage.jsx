
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Archive, ArrowDown, ArrowUp, Copy, Edit2, Plus, RotateCcw, Star, Trash2 } from 'lucide-react';
import { MEDIA_BUCKET, supabase } from '../../lib/supabase/client';
import { MealCombosPanel } from './MealCombosPanel';
import {
  formatPaiseToINR,
  paiseToRupeesInput,
  rupeesInputToPaise,
  slugify,
} from '../../lib/formatting/formatters';
import { validateProductPricing } from '../../lib/validation/validators';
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

const COMMON_ALLERGENS = [
  'Peanuts',
  'Tree nuts',
  'Milk/dairy',
  'Soy',
  'Wheat/gluten',
  'Sesame',
  'Eggs',
  'Mustard',
];

const EMPTY_PRODUCT = {
  id: null,
  name: '',
  slug: '',
  sku: '',
  category_id: '',
  subcategory_id: '',
  short_description: '',
  description: '',
  status: 'draft',
  is_sold_out: false,
  is_customizable: false,
  dietary_type: 'veg',
  dietaryLabelsText: '',
  badgesText: '',
  prep_notes: '',
  portion_size: '',
  ingredientsText: '',
  allergensText: '',
  allergen_verified: false,
  allergen_note: '',
  nutrition_verified: false,
  calories: '',
  protein_g: '',
  carbs_g: '',
  fat_g: '',
  fibre_g: '',
  priceRupees: '',
  mrpRupees: '',
  promoRupees: '',
  promo_starts_at: '',
  promo_ends_at: '',
  is_featured: false,
  is_bestseller: false,
  display_order: 0,
};

export function ProductsPage() {
  const { user, can } = useAuth();
  const toast = useToast();

  const canManage = can(PERMISSIONS.PRODUCTS_MANAGE);
  const canToggleSoldOut =
    canManage || can(PERMISSIONS.INVENTORY_ADJUST);

  const [activeTab, setActiveTab] = useState('products');
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [optionGroups, setOptionGroups] = useState([]);
  const [relations, setRelations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');

  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_PRODUCT);
  const [images, setImages] = useState([]);
  const [linkedGroupIds, setLinkedGroupIds] = useState([]);
  const [relatedIds, setRelatedIds] = useState([]);
  const [fbtIds, setFbtIds] = useState([]);
  const [reuseOpen, setReuseOpen] = useState(false);
  const [formError, setFormError] = useState(null);
  const [saving, setSaving] = useState(false);
  const [archiveTarget, setArchiveTarget] = useState(null);

  // Load products, categories, option groups and product relations.
  const loadData = useCallback(async () => {
    if (!supabase) {
      setError('Supabase is not configured.');
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const [prodRes, catRes, grpRes, relRes] = await Promise.all([
        supabase
          .from('products')
          .select(
            '*, product_images(*), product_option_group_links(group_id)'
          )
          .order('display_order', { ascending: true })
          .order('created_at', { ascending: false }),

        supabase
          .from('categories')
          .select('*')
          .order('display_order', { ascending: true }),

        supabase
          .from('product_option_groups')
          .select('id, name, code, is_active')
          .order('display_order', { ascending: true }),

        supabase
          .from('product_relations')
          .select('*')
          .then((r) => (r.error ? { data: [] } : r)),
      ]);

      if (prodRes.error) throw prodRes.error;
      if (catRes.error) throw catRes.error;
      if (grpRes.error) throw grpRes.error;

      setProducts(prodRes.data || []);
      setCategories(catRes.data || []);
      setOptionGroups(grpRes.data || []);
      setRelations(relRes.data || []);
    } catch (err) {
      setError(err.message || 'Unable to load products.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const parentCategories = useMemo(
    () => categories.filter((c) => !c.parent_id),
    [categories]
  );

  const subcategoriesForSelected = useMemo(
    () => categories.filter((c) => c.parent_id === form.category_id),
    [categories, form.category_id]
  );

  const catMap = useMemo(() => {
    const m = {};

    categories.forEach((c) => {
      m[c.id] = c.name;
    });

    return m;
  }, [categories]);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();

    return products.filter((p) => {
      if (statusFilter !== 'all' && p.status !== statusFilter) {
        return false;
      }

      if (categoryFilter !== 'all' && p.category_id !== categoryFilter) {
        return false;
      }

      if (q) {
        const match =
          (p.name || '').toLowerCase().includes(q) ||
          (p.sku || '').toLowerCase().includes(q) ||
          (p.slug || '').toLowerCase().includes(q);

        if (!match) return false;
      }

      return true;
    });
  }, [products, search, statusFilter, categoryFilter]);

  const openCreate = () => {
    setForm({
      ...EMPTY_PRODUCT,
      category_id: parentCategories[0]?.id || '',
    });

    setImages([]);
    setLinkedGroupIds([]);
    setRelatedIds([]);
    setFbtIds([]);
    setReuseOpen(false);
    setFormError(null);
    setModalOpen(true);
  };

  const openEdit = (prod) => {
    setForm({
      id: prod.id,
      name: prod.name,
      slug: prod.slug,
      sku: prod.sku || '',
      category_id: prod.category_id,
      subcategory_id: prod.subcategory_id || '',
      short_description: prod.short_description || '',
      description: prod.description || '',
      status: prod.status,
      is_sold_out: Boolean(prod.is_sold_out),
      is_customizable: Boolean(prod.is_customizable),
      dietary_type: prod.dietary_type || '',
      dietaryLabelsText: (prod.dietary_labels || []).join(', '),
      badgesText: (prod.badges || []).join(', '),
      prep_notes: prod.prep_notes || '',
      portion_size: prod.portion_size || '',
      ingredientsText: (prod.ingredients || []).join(', '),
      allergensText: (prod.allergens || []).join(', '),
      allergen_verified: Boolean(prod.allergen_verified),
      allergen_note: prod.allergen_note || '',
      nutrition_verified: Boolean(prod.nutrition_verified),
      calories: prod.nutrition_info?.calories ?? '',
      protein_g: prod.nutrition_info?.protein_g ?? '',
      carbs_g: prod.nutrition_info?.carbs_g ?? '',
      fat_g: prod.nutrition_info?.fat_g ?? '',
      fibre_g: prod.nutrition_info?.fibre_g ?? '',
      priceRupees: paiseToRupeesInput(prod.price_paise),
      mrpRupees: paiseToRupeesInput(prod.mrp_paise),
      promoRupees: paiseToRupeesInput(prod.promo_price_paise),
      promo_starts_at: prod.promo_starts_at
        ? prod.promo_starts_at.slice(0, 16)
        : '',
      promo_ends_at: prod.promo_ends_at
        ? prod.promo_ends_at.slice(0, 16)
        : '',
      is_featured: Boolean(prod.is_featured),
      is_bestseller: Boolean(prod.is_bestseller),
      display_order: prod.display_order ?? 0,
    });

    setImages(
      [...(prod.product_images || [])].sort(
        (a, b) => (a.display_order || 0) - (b.display_order || 0)
      )
    );

    setLinkedGroupIds(
      (prod.product_option_group_links || []).map((l) => l.group_id)
    );
    setRelatedIds(
      relations
        .filter((r) => r.product_id === prod.id && r.relation_type === 'related')
        .map((r) => r.related_product_id)
    );
    setFbtIds(
      relations
        .filter(
          (r) =>
            r.product_id === prod.id &&
            r.relation_type === 'frequently_bought_together'
        )
        .map((r) => r.related_product_id)
    );
    setReuseOpen(false);
    setFormError(null);
    setModalOpen(true);
  };

  const openDuplicate = (prod) => {
    const suffix = Math.floor(100 + Math.random() * 900);
    setForm({
      id: null,
      name: `${prod.name} (Copy)`,
      slug: `${prod.slug}-copy-${suffix}`,
      sku: prod.sku ? `${prod.sku}-COPY-${suffix}` : '',
      category_id: prod.category_id,
      subcategory_id: prod.subcategory_id || '',
      short_description: prod.short_description || '',
      description: prod.description || '',
      status: 'draft',
      is_sold_out: Boolean(prod.is_sold_out),
      is_customizable: Boolean(prod.is_customizable),
      dietary_type: prod.dietary_type || '',
      dietaryLabelsText: (prod.dietary_labels || []).join(', '),
      badgesText: (prod.badges || []).join(', '),
      prep_notes: prod.prep_notes || '',
      portion_size: prod.portion_size || '',
      ingredientsText: (prod.ingredients || []).join(', '),
      allergensText: (prod.allergens || []).join(', '),
      allergen_verified: Boolean(prod.allergen_verified),
      allergen_note: prod.allergen_note || '',
      nutrition_verified: Boolean(prod.nutrition_verified),
      calories: prod.nutrition_info?.calories ?? '',
      protein_g: prod.nutrition_info?.protein_g ?? '',
      carbs_g: prod.nutrition_info?.carbs_g ?? '',
      fat_g: prod.nutrition_info?.fat_g ?? '',
      fibre_g: prod.nutrition_info?.fibre_g ?? '',
      priceRupees: paiseToRupeesInput(prod.price_paise),
      mrpRupees: paiseToRupeesInput(prod.mrp_paise),
      promoRupees: paiseToRupeesInput(prod.promo_price_paise),
      promo_starts_at: prod.promo_starts_at
        ? prod.promo_starts_at.slice(0, 16)
        : '',
      promo_ends_at: prod.promo_ends_at
        ? prod.promo_ends_at.slice(0, 16)
        : '',
      is_featured: false,
      is_bestseller: false,
      display_order: (prod.display_order ?? 0) + 1,
    });
    setImages(
      [...(prod.product_images || [])].map((i, idx) => ({
        storage_path: i.storage_path,
        public_url: i.public_url,
        alt_text: i.alt_text || `${prod.name} (Copy)`,
        is_primary: idx === 0,
        display_order: idx,
      }))
    );
    setLinkedGroupIds(
      (prod.product_option_group_links || []).map((l) => l.group_id)
    );
    setRelatedIds([]);
    setFbtIds([]);
    setReuseOpen(false);
    setFormError(null);
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setFormError(null);

    const name = form.name.trim();
    const slug = slugify(form.slug || name);
    const pricePaise = rupeesInputToPaise(form.priceRupees);
    const mrpPaise =
      form.mrpRupees !== ''
        ? rupeesInputToPaise(form.mrpRupees)
        : null;
    const promoPaise =
      form.promoRupees !== ''
        ? rupeesInputToPaise(form.promoRupees)
        : null;

    if (!name || !slug || !form.category_id) {
      setFormError(
        'Product name, slug, and category are required.'
      );
      return;
    }

    const pricingErrors = validateProductPricing({
      pricePaise,
      mrpPaise,
      promoPricePaise: promoPaise,
      promoStartsAt: form.promo_starts_at || null,
      promoEndsAt: form.promo_ends_at || null,
    });

    const firstPricingErr = Object.values(pricingErrors)[0];

    if (firstPricingErr) {
      setFormError(firstPricingErr);
      return;
    }

    setSaving(true);

    try {
      const payload = {
        name,
        slug,
        sku: form.sku.trim() || null,
        category_id: form.category_id,
        subcategory_id: form.subcategory_id || null,
        short_description: form.short_description.trim(),
        description: form.description.trim(),
        status: form.status,
        is_sold_out: Boolean(form.is_sold_out),
        is_customizable: Boolean(form.is_customizable),
        dietary_type: form.dietary_type || null,
        portion_size: form.portion_size.trim() || null,

        ingredients: form.ingredientsText
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),

        allergens: form.allergensText
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        allergen_verified: Boolean(form.allergen_verified),
        allergen_note: form.allergen_note.trim(),
        dietary_labels: form.dietaryLabelsText
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        badges: form.badgesText
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        prep_notes: form.prep_notes.trim(),

        nutrition_verified: Boolean(form.nutrition_verified),

        nutrition_info: form.nutrition_verified
          ? {
              calories:
                form.calories !== ''
                  ? Number(form.calories)
                  : null,
              protein_g:
                form.protein_g !== ''
                  ? Number(form.protein_g)
                  : null,
              carbs_g:
                form.carbs_g !== ''
                  ? Number(form.carbs_g)
                  : null,
              fat_g:
                form.fat_g !== ''
                  ? Number(form.fat_g)
                  : null,
              fibre_g:
                form.fibre_g !== ''
                  ? Number(form.fibre_g)
                  : null,
            }
          : null,

        price_paise: pricePaise,
        mrp_paise: mrpPaise,
        promo_price_paise: promoPaise,

        promo_starts_at: form.promo_starts_at
          ? new Date(form.promo_starts_at).toISOString()
          : null,

        promo_ends_at: form.promo_ends_at
          ? new Date(form.promo_ends_at).toISOString()
          : null,

        is_featured: Boolean(form.is_featured),
        is_bestseller: Boolean(form.is_bestseller),
        display_order: Number(form.display_order) || 0,
      };

      let productId = form.id;

      if (productId) {
        const { error: upErr } = await supabase
          .from('products')
          .update(payload)
          .eq('id', productId);

        if (upErr) throw upErr;
      } else {
        const { data: created, error: insErr } = await supabase
          .from('products')
          .insert(payload)
          .select('id')
          .single();

        if (insErr) throw insErr;

        productId = created.id;
      }

      // Synchronize product option group links.
      const { error: deleteLinksError } = await supabase
        .from('product_option_group_links')
        .delete()
        .eq('product_id', productId);

      if (deleteLinksError) throw deleteLinksError;

      if (linkedGroupIds.length > 0) {
        const linkRows = linkedGroupIds.map((gid, idx) => ({
          product_id: productId,
          group_id: gid,
          display_order: idx,
        }));

        const { error: linkErr } = await supabase
          .from('product_option_group_links')
          .insert(linkRows);

        if (linkErr) throw linkErr;
      }

      // Synchronize related & frequently_bought_together product relations
      await supabase.from('product_relations').delete().eq('product_id', productId);
      const relationRows = [
        ...relatedIds
          .filter((rid) => rid !== productId)
          .map((rid, idx) => ({
            product_id: productId,
            related_product_id: rid,
            relation_type: 'related',
            display_order: idx,
          })),
        ...fbtIds
          .filter((fid) => fid !== productId)
          .map((fid, idx) => ({
            product_id: productId,
            related_product_id: fid,
            relation_type: 'frequently_bought_together',
            display_order: idx,
          })),
      ];
      if (relationRows.length > 0) {
        const { error: relErr } = await supabase
          .from('product_relations')
          .insert(relationRows);
        if (relErr) throw relErr;
      }

      // Insert newly uploaded images.
      const newImgs = images.filter((img) => !img.id);

      if (newImgs.length > 0) {
        const hasExistingPrimary = images.some(
          (i) => i.id && i.is_primary
        );

        const rows = newImgs.map((img, idx) => ({
          product_id: productId,
          storage_path: img.storage_path,
          public_url: img.public_url,
          alt_text: img.alt_text || name,
          is_primary:
            !hasExistingPrimary &&
            idx === 0 &&
            !newImgs.some((n, ni) => ni < idx && n.is_primary),
          display_order: img.display_order ?? idx,
        }));

        const { error: imgErr } = await supabase
          .from('product_images')
          .insert(rows);

        if (imgErr) throw imgErr;
      }

      // Update existing image details.
      for (const img of images.filter((i) => i.id)) {
        const { error: updateImageError } = await supabase
          .from('product_images')
          .update({
            alt_text: img.alt_text,
            display_order: Number(img.display_order) || 0,
          })
          .eq('id', img.id);

        if (updateImageError) throw updateImageError;
      }

      await recordActivityLog({
        actorId: user?.id,
        actorEmail: user?.email,
        action: form.id ? 'update_product' : 'create_product',
        entityType: 'product',
        entityId: productId,
        metadata: {
          name,
          status: payload.status,
          price_paise: pricePaise,
        },
      });

      toast.success(
        form.id ? 'Product updated.' : 'Product created.'
      );

      setModalOpen(false);
      await loadData();
    } catch (err) {
      setFormError(err.message || 'Unable to save product.');
    } finally {
      setSaving(false);
    }
  };

  const handleSetPrimaryImage = async (img) => {
    if (!form.id || !img.id) return;

    try {
      const { error: err } = await supabase.rpc(
        'set_product_primary_image',
        {
          p_product_id: form.id,
          p_image_id: img.id,
        }
      );

      if (err) throw err;

      setImages((prev) =>
        prev.map((i) => ({
          ...i,
          is_primary: i.id === img.id,
        }))
      );

      toast.success('Primary image updated.');
    } catch (err) {
      toast.error(err.message || 'Failed to update primary image.');
    }
  };

  const handleRemoveImage = async (img, idx) => {
    if (!img.id) {
      setImages((prev) => prev.filter((_, i) => i !== idx));
      return;
    }

    try {
      const { error: delErr } = await supabase
        .from('product_images')
        .delete()
        .eq('id', img.id);

      if (delErr) throw delErr;

      if (img.storage_path) {
        const { error: storageError } = await supabase.storage
          .from(MEDIA_BUCKET)
          .remove([img.storage_path]);

        if (storageError) throw storageError;
      }

      setImages((prev) => prev.filter((i) => i.id !== img.id));
      toast.success('Image removed.');
    } catch (err) {
      toast.error(err.message || 'Could not delete image.');
    }
  };

  const handleToggleSoldOut = async (prod) => {
    try {
      const next = !prod.is_sold_out;

      const { error: err } = await supabase
        .from('products')
        .update({ is_sold_out: next })
        .eq('id', prod.id);

      if (err) throw err;

      await recordActivityLog({
        actorId: user?.id,
        actorEmail: user?.email,
        action: next
          ? 'mark_product_sold_out'
          : 'mark_product_available',
        entityType: 'product',
        entityId: prod.id,
        metadata: { name: prod.name },
      });

      toast.success(
        next
          ? `${prod.name} marked Sold Out.`
          : `${prod.name} marked Available.`
      );

      await loadData();
    } catch (err) {
      toast.error(err.message || 'Failed to update sold-out state.');
    }
  };

  const handleRestoreProduct = async (prod) => {
    try {
      const { error: err } = await supabase
        .from('products')
        .update({ status: 'draft' })
        .eq('id', prod.id);
      if (err) throw err;
      await recordActivityLog({
        actorId: user?.id,
        actorEmail: user?.email,
        action: 'restore_product',
        entityType: 'product',
        entityId: prod.id,
        metadata: { name: prod.name },
      });
      toast.success(`${prod.name} restored to Draft.`);
      await loadData();
    } catch (err) {
      toast.error(err.message || 'Restore failed.');
    }
  };

  const moveImage = (idx, direction) => {
    const target = idx + direction;
    if (target < 0 || target >= images.length) return;
    setImages((prev) => {
      const next = [...prev];
      const [moved] = next.splice(idx, 1);
      next.splice(target, 0, moved);
      return next.map((img, i) => ({ ...img, display_order: i }));
    });
  };

  const handleArchiveProduct = async () => {
    if (!archiveTarget) return;

    setSaving(true);

    try {
      const { error: err } = await supabase
        .from('products')
        .update({ status: 'archived' })
        .eq('id', archiveTarget.id);

      if (err) throw err;

      await recordActivityLog({
        actorId: user?.id,
        actorEmail: user?.email,
        action: 'archive_product',
        entityType: 'product',
        entityId: archiveTarget.id,
        metadata: { name: archiveTarget.name },
      });

      toast.success('Product archived safely.');
      setArchiveTarget(null);

      await loadData();
    } catch (err) {
      toast.error(err.message || 'Archive failed.');
    } finally {
      setSaving(false);
    }
  };

  // Product table columns.
  const columns = [
    {
      key: 'name',
      label: 'Product',

      // FIXED: Use product_images first, then products.image_url.
      render: (row) => {
        const primary =
          row.product_images?.find((i) => i.is_primary) ||
          row.product_images?.[0];

        const imageUrl =
          primary?.public_url || row.image_url || null;

        return (
          <div className="flex items-center gap-3">
            {imageUrl ? (
              <img
                src={imageUrl}
                alt={primary?.alt_text || row.name}
                loading="lazy"
                onError={(e) => {
                  e.currentTarget.style.display = 'none';
                }}
                className="h-14 w-14 rounded-xl object-contain bg-white border border-beige p-1"
              />
            ) : (
              <div className="h-14 w-14 rounded-xl bg-cream border border-beige flex items-center justify-center text-xs font-bold text-muted">
                No Img
              </div>
            )}

            <div className="min-w-0">
              <p className="font-bold text-navy truncate">
                {row.name}
              </p>

              <p className="text-xs text-muted">
                {catMap[row.category_id] || '—'}

                {row.subcategory_id
                  ? ` / ${catMap[row.subcategory_id] || ''}`
                  : ''}

                {row.sku ? ` • SKU: ${row.sku}` : ''}
              </p>
            </div>
          </div>
        );
      },
    },

    {
      key: 'dietary_type',
      label: 'Dietary',
      render: (row) =>
        row.dietary_type ? (
          <Badge
            tone={
              row.dietary_type === 'non_veg'
                ? 'non_veg'
                : 'veg'
            }
          >
            {row.dietary_type.replace('_', '-').toUpperCase()}
          </Badge>
        ) : (
          '—'
        ),
    },

    {
      key: 'price_paise',
      label: 'Price (INR)',
      render: (row) => (
        <div>
          <p className="font-bold text-navy">
            {formatPaiseToINR(row.price_paise)}
          </p>

          {row.mrp_paise && (
            <p className="text-xs text-muted line-through">
              {formatPaiseToINR(row.mrp_paise)}
            </p>
          )}
        </div>
      ),
    },

    {
      key: 'status',
      label: 'Availability',
      render: (row) => (
        <div className="flex flex-wrap gap-1.5">
          <StatusBadge status={row.status} />

          {row.is_sold_out && (
            <StatusBadge status="sold_out" />
          )}

          {row.is_customizable && (
            <Badge tone="info">Customizable</Badge>
          )}
        </div>
      ),
    },

    {
      key: 'actions',
      label: 'Actions',
      render: (row) => (
        <div className="flex flex-wrap items-center gap-2">
          {canToggleSoldOut && (
            <Button
              size="sm"
              variant={row.is_sold_out ? 'accent' : 'secondary'}
              onClick={() => handleToggleSoldOut(row)}
            >
              {row.is_sold_out
                ? 'Mark Available'
                : 'Sold Out'}
            </Button>
          )}

          {canManage && (
            <>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => openEdit(row)}
              >
                <Edit2
                  className="w-3.5 h-3.5"
                  aria-hidden="true"
                />
                Edit
              </Button>

              <Button
                size="sm"
                variant="ghost"
                onClick={() => openDuplicate(row)}
                title="Duplicate product"
              >
                <Copy className="w-3.5 h-3.5" aria-hidden="true" />
              </Button>

              {row.status === 'archived' ? (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => handleRestoreProduct(row)}
                  title="Restore to Draft"
                >
                  <RotateCcw className="w-3.5 h-3.5 text-brand-green" aria-hidden="true" />
                </Button>
              ) : (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => setArchiveTarget(row)}
                  title="Archive product"
                >
                  <Archive
                    className="w-3.5 h-3.5"
                    aria-hidden="true"
                  />
                </Button>
              )}
            </>
          )}
        </div>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title="Products & Catalog"
        description="Manage Freshora menu items, multi-image galleries, pricing in INR, verified allergens, food option groups, and meal combos."
        actions={
          activeTab === 'products' &&
          canManage && (
            <Button onClick={openCreate}>
              <Plus
                className="w-4 h-4"
                aria-hidden="true"
              />
              Add Product
            </Button>
          )
        }
      />

      <div className="flex flex-wrap gap-2 mb-5">
        <Button
          size="sm"
          variant={activeTab === 'products' ? 'primary' : 'secondary'}
          onClick={() => setActiveTab('products')}
        >
          Products Catalog ({products.length})
        </Button>
        <Button
          size="sm"
          variant={activeTab === 'combos' ? 'primary' : 'secondary'}
          onClick={() => setActiveTab('combos')}
        >
          Meal Combos &amp; Bundles
        </Button>
      </div>

      {activeTab === 'combos' ? (
        <MealCombosPanel products={products} canManage={canManage} />
      ) : (
        <>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-4">
        <Input
          placeholder="Search by product name, SKU, or slug..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          aria-label="Search products"
        />

        <Select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          aria-label="Filter by category"
        >
          <option value="all">All Categories</option>

          {parentCategories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </Select>

        <Select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          aria-label="Filter by status"
        >
          <option value="all">All Statuses</option>
          <option value="active">Active</option>
          <option value="draft">Draft</option>
          <option value="inactive">Inactive</option>
          <option value="archived">Archived</option>
        </Select>
      </div>

      <DataTable
        columns={columns}
        rows={filteredProducts}
        loading={loading}
        error={error}
        onRetry={loadData}
        emptyTitle="No products in catalog yet"
        emptyDescription="Add owner-approved products using the Add Product button. Sample/fake products are intentionally not seeded."
        emptyAction={
          canManage && (
            <Button onClick={openCreate}>
              <Plus
                className="w-4 h-4"
                aria-hidden="true"
              />
              Create First Product
            </Button>
          )
        }
      />

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={
          form.id
            ? `Edit Product — ${form.name}`
            : 'Create Product'
        }
        size="xl"
      >
        <form onSubmit={handleSave} className="space-y-5">
          {formError && (
            <p className="rounded-xl border border-status-error/30 bg-status-error/5 px-3 py-2 text-sm text-status-error">
              {formError}
            </p>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Field
              id="prod-name"
              label="Product Name"
              required
            >
              <Input
                id="prod-name"
                value={form.name}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    name: e.target.value,
                    slug: f.id
                      ? f.slug
                      : slugify(e.target.value),
                  }))
                }
              />
            </Field>

            <Field
              id="prod-slug"
              label="Slug"
              required
            >
              <Input
                id="prod-slug"
                value={form.slug}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    slug: e.target.value,
                  }))
                }
              />
            </Field>

            <Field
              id="prod-sku"
              label="SKU / Internal Code"
            >
              <Input
                id="prod-sku"
                value={form.sku}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    sku: e.target.value,
                  }))
                }
              />
            </Field>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Field
              id="prod-cat"
              label="Category"
              required
            >
              <Select
                id="prod-cat"
                value={form.category_id}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    category_id: e.target.value,
                    subcategory_id: '',
                  }))
                }
              >
                <option value="">Select category</option>

                {parentCategories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </Select>
            </Field>

            <Field
              id="prod-subcat"
              label="Subcategory"
            >
              <Select
                id="prod-subcat"
                value={form.subcategory_id}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    subcategory_id: e.target.value,
                  }))
                }
              >
                <option value="">None</option>

                {subcategoriesForSelected.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </Select>
            </Field>

            <Field
              id="prod-status"
              label="Catalog Status"
            >
              <Select
                id="prod-status"
                value={form.status}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    status: e.target.value,
                  }))
                }
              >
                <option value="draft">Draft</option>
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
                <option value="archived">Archived</option>
              </Select>
            </Field>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Field
              id="prod-price"
              label="Selling Price (₹)"
              required
            >
              <Input
                id="prod-price"
                type="number"
                step="0.01"
                min="0"
                placeholder="199.00"
                value={form.priceRupees}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    priceRupees: e.target.value,
                  }))
                }
              />
            </Field>

            <Field
              id="prod-mrp"
              label="Reference Price / MRP (₹)"
            >
              <Input
                id="prod-mrp"
                type="number"
                step="0.01"
                min="0"
                placeholder="Optional"
                value={form.mrpRupees}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    mrpRupees: e.target.value,
                  }))
                }
              />
            </Field>

            <Field
              id="prod-promo"
              label="Promo Price (₹)"
            >
              <Input
                id="prod-promo"
                type="number"
                step="0.01"
                min="0"
                placeholder="Optional"
                value={form.promoRupees}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    promoRupees: e.target.value,
                  }))
                }
              />
            </Field>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Field
              id="prod-dietary"
              label="Dietary Classification"
            >
              <Select
                id="prod-dietary"
                value={form.dietary_type}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    dietary_type: e.target.value,
                  }))
                }
              >
                <option value="">Unspecified</option>
                <option value="veg">Veg</option>
                <option value="vegan">Vegan</option>
                <option value="egg">Eggetarian</option>
                <option value="non_veg">Non-Veg</option>
              </Select>
            </Field>

            <Field
              id="prod-portion"
              label="Portion / Serving Size"
            >
              <Input
                id="prod-portion"
                placeholder="e.g. 350 g or 300 ml"
                value={form.portion_size}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    portion_size: e.target.value,
                  }))
                }
              />
            </Field>

            <Field
              id="prod-order"
              label="Display Order"
            >
              <Input
                id="prod-order"
                type="number"
                value={form.display_order}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    display_order: e.target.value,
                  }))
                }
              />
            </Field>
          </div>

          <Field
            id="prod-short"
            label="Short Description"
          >
            <Input
              id="prod-short"
              value={form.short_description}
              onChange={(e) =>
                setForm((f) => ({
                  ...f,
                  short_description: e.target.value,
                }))
              }
            />
          </Field>

          <Field
            id="prod-desc"
            label="Full Description"
          >
            <Textarea
              id="prod-desc"
              value={form.description}
              onChange={(e) =>
                setForm((f) => ({
                  ...f,
                  description: e.target.value,
                }))
              }
            />
          </Field>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Field
              id="prod-ing"
              label="Ingredients (comma-separated)"
            >
              <Input
                id="prod-ing"
                placeholder="Quinoa, cucumber, cherry tomatoes..."
                value={form.ingredientsText}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    ingredientsText: e.target.value,
                  }))
                }
              />
            </Field>

            <Field
              id="prod-badges"
              label="Product Badges (comma-separated)"
            >
              <Input
                id="prod-badges"
                placeholder="High Protein, Chef Special..."
                value={form.badgesText}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    badgesText: e.target.value,
                  }))
                }
              />
            </Field>

            <Field
              id="prod-diet-labels"
              label="Dietary Labels (comma-separated)"
            >
              <Input
                id="prod-diet-labels"
                placeholder="Plant-Based, Raw..."
                value={form.dietaryLabelsText}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    dietaryLabelsText: e.target.value,
                  }))
                }
              />
            </Field>
          </div>

          <Field
            id="prod-prep-notes"
            label="Kitchen Preparation Notes (shown to Staff)"
          >
            <Input
              id="prod-prep-notes"
              placeholder="Serve chilled; toss dressing separately..."
              value={form.prep_notes}
              onChange={(e) =>
                setForm((f) => ({
                  ...f,
                  prep_notes: e.target.value,
                }))
              }
            />
          </Field>

          <div className="rounded-xl border border-beige bg-peach/20 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-bold uppercase tracking-wide text-navy">
                Allergen Safety &amp; Verification
              </p>
              <Checkbox
                id="prod-alg-ver"
                label="Allergen information verified for current recipe"
                checked={form.allergen_verified}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    allergen_verified: e.target.checked,
                  }))
                }
              />
            </div>

            <div className="flex flex-wrap gap-2">
              {COMMON_ALLERGENS.map((alg) => {
                const list = form.allergensText
                  .split(',')
                  .map((s) => s.trim())
                  .filter(Boolean);
                const selected = list.some(
                  (x) => x.toLowerCase() === alg.toLowerCase()
                );
                return (
                  <button
                    key={alg}
                    type="button"
                    onClick={() => {
                      const nextList = selected
                        ? list.filter((x) => x.toLowerCase() !== alg.toLowerCase())
                        : [...list, alg];
                      setForm((f) => ({
                        ...f,
                        allergensText: nextList.join(', '),
                      }));
                    }}
                    className={`rounded-full px-3 py-1 text-xs font-semibold border transition-colors ${
                      selected
                        ? 'bg-navy text-white border-navy'
                        : 'bg-white text-navy border-beige hover:border-navy'
                    }`}
                  >
                    {alg}
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field
                id="prod-alg"
                label="Verified Allergens (comma-separated)"
              >
                <Input
                  id="prod-alg"
                  placeholder="Peanuts, Dairy, Sesame..."
                  value={form.allergensText}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      allergensText: e.target.value,
                    }))
                  }
                />
              </Field>
              <Field
                id="prod-alg-note"
                label="Allergen Handling Note"
              >
                <Input
                  id="prod-alg-note"
                  placeholder="Prepared in shared kitchen..."
                  value={form.allergen_note}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      allergen_note: e.target.value,
                    }))
                  }
                />
              </Field>
            </div>
          </div>

          <div className="rounded-xl border border-beige bg-cream/50 p-4 space-y-3">
            <Checkbox
              id="prod-nutr-ver"
              label="Verified Nutrition Data Available (check only if lab/verified values exist)"
              checked={form.nutrition_verified}
              onChange={(e) =>
                setForm((f) => ({
                  ...f,
                  nutrition_verified: e.target.checked,
                }))
              }
            />

            {form.nutrition_verified && (
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                <Field id="prod-cal" label="Calories (kcal)">
                  <Input
                    id="prod-cal"
                    type="number"
                    value={form.calories}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, calories: e.target.value }))
                    }
                  />
                </Field>
                <Field id="prod-prot" label="Protein (g)">
                  <Input
                    id="prod-prot"
                    type="number"
                    step="0.1"
                    value={form.protein_g}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, protein_g: e.target.value }))
                    }
                  />
                </Field>
                <Field id="prod-carbs" label="Carbs (g)">
                  <Input
                    id="prod-carbs"
                    type="number"
                    step="0.1"
                    value={form.carbs_g}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, carbs_g: e.target.value }))
                    }
                  />
                </Field>
                <Field id="prod-fat" label="Fat (g)">
                  <Input
                    id="prod-fat"
                    type="number"
                    step="0.1"
                    value={form.fat_g}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, fat_g: e.target.value }))
                    }
                  />
                </Field>
                <Field id="prod-fibre" label="Fibre (g)">
                  <Input
                    id="prod-fibre"
                    type="number"
                    step="0.1"
                    value={form.fibre_g}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, fibre_g: e.target.value }))
                    }
                  />
                </Field>
              </div>
            )}
          </div>

          {/* Food Option Groups */}
          <div className="rounded-xl border border-beige p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-bold uppercase tracking-wide text-navy">
                Food Options &amp; Build Your Own Bowl Groups
              </p>

              <Checkbox
                id="prod-customizable"
                label="Customizable Product"
                checked={form.is_customizable}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    is_customizable: e.target.checked,
                  }))
                }
              />
            </div>

            {optionGroups.length === 0 ? (
              <p className="text-xs text-muted">
                No option groups configured yet. Create groups under Catalog → Product Options.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {optionGroups.map((g) => (
                  <Checkbox
                    key={g.id}
                    id={`grp-${g.id}`}
                    label={`${g.name} (${g.code})`}
                    checked={linkedGroupIds.includes(g.id)}
                    onChange={(e) =>
                      setLinkedGroupIds((prev) =>
                        e.target.checked
                          ? [...prev, g.id]
                          : prev.filter((id) => id !== g.id)
                      )
                    }
                  />
                ))}
              </div>
            )}
          </div>

          {/* Related & Frequently Bought Together */}
          {products.filter((p) => p.id !== form.id).length > 0 && (
            <div className="rounded-xl border border-beige p-4 space-y-3">
              <p className="text-xs font-bold uppercase tracking-wide text-navy">
                Related &amp; Frequently Bought Together
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <p className="text-xs font-semibold text-muted mb-1.5">Related Products</p>
                  <div className="space-y-1 max-h-28 overflow-y-auto">
                    {products
                      .filter((p) => p.id !== form.id && p.status !== 'archived')
                      .map((p) => (
                        <Checkbox
                          key={p.id}
                          id={`rel-${p.id}`}
                          label={p.name}
                          checked={relatedIds.includes(p.id)}
                          onChange={(e) =>
                            setRelatedIds((prev) =>
                              e.target.checked
                                ? [...prev, p.id]
                                : prev.filter((id) => id !== p.id)
                            )
                          }
                        />
                      ))}
                  </div>
                </div>
                <div>
                  <p className="text-xs font-semibold text-muted mb-1.5">
                    Frequently Bought Together
                  </p>
                  <div className="space-y-1 max-h-28 overflow-y-auto">
                    {products
                      .filter((p) => p.id !== form.id && p.status !== 'archived')
                      .map((p) => (
                        <Checkbox
                          key={p.id}
                          id={`fbt-${p.id}`}
                          label={p.name}
                          checked={fbtIds.includes(p.id)}
                          onChange={(e) =>
                            setFbtIds((prev) =>
                              e.target.checked
                                ? [...prev, p.id]
                                : prev.filter((id) => id !== p.id)
                            )
                          }
                        />
                      ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Multiple Product Images */}
          <div className="rounded-xl border border-beige p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-bold uppercase tracking-wide text-navy">
                Product Images (Supabase Storage)
              </p>
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={() => setReuseOpen((v) => !v)}
              >
                {reuseOpen ? 'Hide Existing Media' : 'Reuse Existing Product Image'}
              </Button>
            </div>

            {reuseOpen && (
              <div className="grid grid-cols-4 sm:grid-cols-6 gap-2 rounded-xl border border-beige bg-cream p-2.5 max-h-36 overflow-y-auto">
                {products
                  .flatMap((p) => p.product_images || [])
                  .filter(
                    (img, i, arr) =>
                      arr.findIndex((x) => x.storage_path === img.storage_path) === i
                  )
                  .slice(0, 24)
                  .map((existing) => (
                    <button
                      key={existing.storage_path}
                      type="button"
                      onClick={() => {
                        setImages((prev) => [
                          ...prev,
                          {
                            storage_path: existing.storage_path,
                            public_url: existing.public_url,
                            alt_text: existing.alt_text || form.name || '',
                            is_primary: prev.length === 0,
                            display_order: prev.length,
                          },
                        ]);
                        setReuseOpen(false);
                      }}
                      className="rounded-lg border border-beige overflow-hidden hover:border-navy"
                      title={existing.alt_text || 'Reuse image'}
                    >
                      <img
                        src={existing.public_url}
                        alt={existing.alt_text || 'Media'}
                        className="h-14 w-full object-cover"
                      />
                    </button>
                  ))}
              </div>
            )}

            <ImageUploader
              folder={`products/${form.slug || 'draft'}`}
              label="Add Product Image"
              onUploaded={({ storage_path, public_url }) =>
                setImages((prev) => [
                  ...prev,
                  {
                    storage_path,
                    public_url,
                    alt_text: form.name || '',
                    is_primary: prev.length === 0,
                    display_order: prev.length,
                  },
                ])
              }
            />

            {images.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                {images.map((img, idx) => (
                  <div
                    key={`${img.id || img.storage_path}-${idx}`}
                    className="flex items-start gap-3 rounded-xl border border-beige p-2.5 bg-cream/40"
                  >
                    <img
                      src={img.public_url}
                      alt={img.alt_text || 'Product'}
                      className="h-16 w-16 rounded-lg object-cover border border-beige shrink-0"
                    />

                    <div className="flex-1 min-w-0 space-y-1.5">
                      <Input
                        placeholder="Alt text"
                        value={img.alt_text || ''}
                        onChange={(e) =>
                          setImages((prev) =>
                            prev.map((item, i) =>
                              i === idx
                                ? {
                                    ...item,
                                    alt_text: e.target.value,
                                  }
                                : item
                            )
                          )
                        }
                        className="py-1 text-xs"
                      />

                      <div className="flex flex-wrap items-center gap-1.5">
                        <Button
                          size="sm"
                          variant="ghost"
                          disabled={idx === 0}
                          onClick={() => moveImage(idx, -1)}
                          aria-label="Move image up"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          disabled={idx === images.length - 1}
                          onClick={() => moveImage(idx, 1)}
                          aria-label="Move image down"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </Button>
                        {img.is_primary ? (
                          <Badge tone="success">
                            Primary
                          </Badge>
                        ) : (
                          img.id && (
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() =>
                                handleSetPrimaryImage(img)
                              }
                            >
                              <Star
                                className="w-3 h-3"
                                aria-hidden="true"
                              />
                              Set Primary
                            </Button>
                          )
                        )}

                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() =>
                            handleRemoveImage(img, idx)
                          }
                          aria-label="Remove image"
                        >
                          <Trash2 className="w-3.5 h-3.5 text-status-error" />
                        </Button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex flex-wrap gap-5">
            <Checkbox
              id="prod-soldout"
              label="Sold Out"
              checked={form.is_sold_out}
              onChange={(e) =>
                setForm((f) => ({
                  ...f,
                  is_sold_out: e.target.checked,
                }))
              }
            />

            <Checkbox
              id="prod-featured"
              label="Featured"
              checked={form.is_featured}
              onChange={(e) =>
                setForm((f) => ({
                  ...f,
                  is_featured: e.target.checked,
                }))
              }
            />

            <Checkbox
              id="prod-best"
              label="Bestseller / Signature"
              checked={form.is_bestseller}
              onChange={(e) =>
                setForm((f) => ({
                  ...f,
                  is_bestseller: e.target.checked,
                }))
              }
            />
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-beige">
            <Button
              variant="secondary"
              onClick={() => setModalOpen(false)}
            >
              Cancel
            </Button>

            <Button type="submit" loading={saving}>
              {form.id ? 'Save Product' : 'Create Product'}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(archiveTarget)}
        onClose={() => setArchiveTarget(null)}
        onConfirm={handleArchiveProduct}
        loading={saving}
        title="Archive Product?"
        message={`Archive "${archiveTarget?.name}"? Archived products are hidden from active menus while preserving all historical order snapshots.`}
        confirmLabel="Archive Product"
      />
        </>
      )}
    </div>
  );
}
