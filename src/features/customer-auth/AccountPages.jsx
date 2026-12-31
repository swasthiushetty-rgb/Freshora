import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { LogOut, MapPin, Package, Plus, RotateCcw, Trash2, User } from 'lucide-react';
import { supabase } from '../../lib/supabase/client';
import { useDocumentMeta } from '../../lib/seo/useDocumentMeta';
import { useCustomerAuth } from './CustomerAuthContext';
import { useWishlist } from '../wishlist/WishlistContext';
import { useCart } from '../cart/CartContext';
import { useToast } from '../../components/ui/ToastContext';
import {
  Badge,
  Button,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  LoadingState,
  Modal,
} from '../../components/ui/Primitives';
import { Checkbox, Field, Input } from '../../components/forms/FormFields';

function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

function getOrderStepIndex(status) {
  const s = String(status || '').toLowerCase();
  if (s === 'delivered') return 3;
  if (s === 'out_for_delivery') return 2;
  if (s === 'preparing' || s === 'ready' || s === 'confirmed') return 1;
  return 0;
}

const ORDER_STEPS = ['Placed', 'Preparing', 'Out for delivery', 'Delivered'];

export function AccountOverviewPage() {
  useDocumentMeta({ title: 'My Account' });
  const { profile, user, signOut } = useCustomerAuth();
  const { productIds: wishlistIds } = useWishlist();
  const { addItem } = useCart();
  const navigate = useNavigate();
  const toast = useToast();

  const [orders, setOrders] = useState([]);
  const [addressCount, setAddressCount] = useState(0);
  const [recentItems, setRecentItems] = useState([]);

  useEffect(() => {
    let active = true;
    async function loadOverview() {
      if (!supabase || !user?.id) return;
      try {
        const [ordRes, addrRes] = await Promise.all([
          supabase.rpc('get_my_orders', { p_limit: 10, p_offset: 0 }),
          supabase
            .from('customer_addresses')
            .select('id', { count: 'exact', head: true })
            .eq('customer_id', user.id),
        ]);
        if (!active) return;
        const ordList = !ordRes.error && Array.isArray(ordRes.data) ? ordRes.data : [];
        setOrders(ordList);
        setAddressCount(addrRes.count || 0);

        const latestOrder = ordList[0];
        if (latestOrder?.order_number) {
          const { data: detail } = await supabase.rpc('get_my_order_detail', {
            p_order_number: latestOrder.order_number,
          });
          if (active && Array.isArray(detail?.items)) {
            setRecentItems(detail.items.slice(0, 3));
          }
        }
      } catch {
        // Keep empty states on error
      }
    }
    loadOverview();
    return () => {
      active = false;
    };
  }, [user?.id]);

  const firstName =
    (profile?.full_name || '').trim().split(/\s+/)[0] ||
    (user?.email || '').split('@')[0] ||
    'there';

  const activeOrders = orders.filter(
    (o) => !['delivered', 'cancelled'].includes(String(o.status || '').toLowerCase())
  );
  const activeOrder = activeOrders[0] || null;
  const activeStepIdx = activeOrder ? getOrderStepIndex(activeOrder.status) : 0;

  const handleHeroSignOut = async () => {
    await signOut();
    navigate('/', { replace: true });
  };

  const handleReorderItem = async (item) => {
    if (!item?.product_id && !item?.combo_id) {
      navigate('/menu');
      return;
    }
    try {
      await addItem({
        productId: item.product_id || null,
        comboId: item.combo_id || null,
        optionIds: [],
        quantity: 1,
      });
      toast.success(`${item.product_name || 'Item'} added to cart.`);
      navigate('/cart');
    } catch (err) {
      toast.error(err.message || 'Unable to reorder item.');
    }
  };

  return (
    <div className="space-y-6">
      {/* Hero Card */}
      <section className="relative overflow-hidden rounded-3xl border border-beige bg-white p-6 sm:p-8 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4 pb-6">
          <div className="space-y-2">
            <span className="inline-flex items-center rounded-full bg-[#F6A81C]/15 px-3 py-1 text-xs font-bold text-[#B47106]">
              Delivering in Mangaluru
            </span>
            <h1 className="font-heading text-2xl sm:text-3xl font-extrabold text-[#12365C]">
              {getGreeting()}, {firstName}
            </h1>
            <p className="text-sm text-muted">{user?.email}</p>
          </div>
          <button
            type="button"
            onClick={handleHeroSignOut}
            className="inline-flex items-center gap-2 rounded-full border border-beige bg-cream px-4 py-2 text-xs font-bold text-[#12365C] hover:border-[#12365C] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F6A81C]"
          >
            <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
            Sign Out
          </button>
        </div>
        <svg
          aria-hidden="true"
          viewBox="0 0 1200 48"
          preserveAspectRatio="none"
          className="absolute bottom-0 left-0 w-full h-5 text-[#F6A81C]/20"
        >
          <path
            fill="currentColor"
            d="M0,24 C240,48 480,0 720,24 C960,48 1080,12 1200,24 L1200,48 L0,48 Z"
          />
        </svg>
      </section>

      {/* Stats Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
        <Link
          to="/customer/orders"
          className="rounded-2xl border border-beige bg-white p-4 hover:border-[#F6A81C] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F6A81C]"
        >
          <p className="text-xs font-semibold text-muted">Total orders</p>
          <p className="font-heading text-2xl font-extrabold text-[#12365C] mt-1">
            {orders.length}
          </p>
        </Link>
        <Link
          to="/customer/orders"
          className="rounded-2xl border border-beige bg-white p-4 hover:border-[#F6A81C] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F6A81C]"
        >
          <p className="text-xs font-semibold text-muted">Active orders</p>
          <p className="font-heading text-2xl font-extrabold text-[#12365C] mt-1">
            {activeOrders.length}
          </p>
        </Link>
        <Link
          to="/customer/addresses"
          className="rounded-2xl border border-beige bg-white p-4 hover:border-[#F6A81C] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F6A81C]"
        >
          <p className="text-xs font-semibold text-muted">Saved addresses</p>
          <p className="font-heading text-2xl font-extrabold text-[#12365C] mt-1">
            {addressCount}
          </p>
        </Link>
        <Link
          to="/customer/wishlist"
          className="rounded-2xl border border-beige bg-white p-4 hover:border-[#F6A81C] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F6A81C]"
        >
          <p className="text-xs font-semibold text-muted">Wishlist items</p>
          <p className="font-heading text-2xl font-extrabold text-[#12365C] mt-1">
            {wishlistIds?.length || 0}
          </p>
        </Link>
      </div>

      {/* Active Order Tracker */}
      <section className="rounded-3xl border border-beige bg-white p-6 space-y-4">
        {activeOrder ? (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-muted">
                  Active order
                </p>
                <h2 className="font-heading text-lg font-extrabold text-[#12365C]">
                  Order #{activeOrder.order_number}
                </h2>
              </div>
              <Link
                to={`/customer/orders/${activeOrder.order_number}`}
                className="inline-flex items-center rounded-full bg-[#F6A81C] px-4 py-2 text-xs font-extrabold text-[#12365C] hover:bg-[#F6A81C]/90 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#12365C]"
              >
                Track order
              </Link>
            </div>
            <div className="grid grid-cols-4 gap-2 pt-2">
              {ORDER_STEPS.map((step, idx) => {
                const isCompleted = idx < activeStepIdx;
                const isCurrent = idx === activeStepIdx;
                return (
                  <div key={step} className="space-y-1.5">
                    <div
                      className={`h-2 rounded-full ${
                        isCurrent
                          ? 'bg-[#F6A81C]'
                          : isCompleted
                            ? 'bg-[#12365C]'
                            : 'bg-beige'
                      }`}
                    />
                    <p
                      className={`text-[11px] font-bold ${
                        isCurrent
                          ? 'text-[#B47106]'
                          : isCompleted
                            ? 'text-[#12365C]'
                            : 'text-muted'
                      }`}
                    >
                      {step}
                    </p>
                  </div>
                );
              })}
            </div>
          </>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm font-semibold text-[#12365C]">
              No active orders. Pick something fresh from the menu.
            </p>
            <Link
              to="/menu"
              className="inline-flex items-center rounded-full bg-[#F6A81C] px-4 py-2 text-xs font-extrabold text-[#12365C] hover:bg-[#F6A81C]/90 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#12365C]"
            >
              Order now
            </Link>
          </div>
        )}
      </section>

      {/* Order Again */}
      {recentItems.length > 0 && (
        <section className="space-y-3">
          <h2 className="font-heading text-base font-extrabold text-[#12365C]">Order again</h2>
          <div className="flex flex-wrap gap-3">
            {recentItems.map((item, idx) => (
              <div
                key={`${item.product_id || idx}`}
                className="inline-flex items-center gap-3 rounded-full border border-beige bg-white px-4 py-2 shadow-sm"
              >
                <span className="text-xs font-bold text-[#12365C]">
                  {item.product_name || 'Freshora Dish'}
                </span>
                <button
                  type="button"
                  onClick={() => handleReorderItem(item)}
                  className="inline-flex items-center gap-1 rounded-full bg-[#F6A81C]/20 px-2.5 py-1 text-[11px] font-extrabold text-[#B47106] hover:bg-[#F6A81C]/30 transition-colors"
                >
                  <RotateCcw className="w-3 h-3" aria-hidden="true" />
                  Reorder
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Quick Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <Link
          to="/customer/orders"
          className="rounded-3xl border border-beige bg-white p-6 hover:border-[#12365C] transition-colors space-y-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F6A81C]"
        >
          <Package className="w-6 h-6 text-[#12365C]" aria-hidden="true" />
          <h2 className="font-heading text-lg font-extrabold text-[#12365C]">Order History</h2>
          <p className="text-sm text-muted">Track active orders, inspect snapshots, and reorder.</p>
        </Link>
        <Link
          to="/customer/addresses"
          className="rounded-3xl border border-beige bg-white p-6 hover:border-[#12365C] transition-colors space-y-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F6A81C]"
        >
          <MapPin className="w-6 h-6 text-[#12365C]" aria-hidden="true" />
          <h2 className="font-heading text-lg font-extrabold text-[#12365C]">Saved Addresses</h2>
          <p className="text-sm text-muted">Manage Mangaluru delivery addresses and default pick.</p>
        </Link>
        <Link
          to="/customer/profile"
          className="rounded-3xl border border-beige bg-white p-6 hover:border-[#12365C] transition-colors space-y-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F6A81C]"
        >
          <User className="w-6 h-6 text-[#12365C]" aria-hidden="true" />
          <h2 className="font-heading text-lg font-extrabold text-[#12365C]">Profile Details</h2>
          <p className="text-sm text-muted">Update your name and contact phone.</p>
        </Link>
      </div>
    </div>
  );
}

export function AccountProfilePage() {
  useDocumentMeta({ title: 'My Profile' });
  const { profile, updateProfile } = useCustomerAuth();
  const toast = useToast();

  const [fullName, setFullName] = useState(profile?.full_name || '');
  const [phone, setPhone] = useState(profile?.phone || '');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setFullName(profile?.full_name || '');
    setPhone(profile?.phone || '');
  }, [profile]);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateProfile({ full_name: fullName, phone });
      toast.success('Profile updated.');
    } catch (err) {
      toast.error(err.message || 'Unable to update profile.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-xl mx-auto px-4 py-8">
      <div className="rounded-3xl border border-beige bg-white p-6 sm:p-8 space-y-5">
        <div className="flex items-center justify-between">
          <h1 className="font-heading text-2xl font-extrabold text-navy">Profile Details</h1>
          <Link to="/account" className="text-xs font-bold text-navy underline">
            Back to Account
          </Link>
        </div>

        <form onSubmit={handleSave} className="space-y-4">
          <Field id="prof-email" label="Email">
            <Input id="prof-email" value={profile?.email || ''} disabled />
          </Field>
          <Field id="prof-name" label="Full Name" required>
            <Input
              id="prof-name"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
            />
          </Field>
          <Field id="prof-phone" label="Phone Number">
            <Input
              id="prof-phone"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />
          </Field>
          <Button type="submit" loading={saving}>
            Save Profile
          </Button>
        </form>
      </div>
    </div>
  );
}

const EMPTY_ADDR = {
  id: null,
  label: 'Home',
  recipient_name: '',
  phone: '',
  line1: '',
  line2: '',
  landmark: '',
  area: '',
  city: 'Mangaluru',
  state: 'Karnataka',
  pincode: '',
  is_default: false,
};

export function SavedAddressesPage() {
  useDocumentMeta({ title: 'Saved Addresses' });
  const { user, profile } = useCustomerAuth();
  const toast = useToast();

  const [addresses, setAddresses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_ADDR);
  const [formError, setFormError] = useState(null);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const loadAddresses = useCallback(async () => {
    if (!supabase || !user) return;
    setLoading(true);
    setError(null);
    try {
      const { data, error: err } = await supabase
        .from('addresses')
        .select('*')
        .eq('user_id', user.id)
        .order('is_default', { ascending: false })
        .order('created_at', { ascending: false });
      if (err) throw err;
      setAddresses(data || []);
    } catch (err) {
      setError(err.message || 'Unable to load saved addresses.');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    loadAddresses();
  }, [loadAddresses]);

  const handleSave = async (e) => {
    e.preventDefault();
    setFormError(null);
    if (!form.recipient_name.trim() || !form.phone.trim() || !form.line1.trim()) {
      setFormError('Recipient name, phone, and street address are required.');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        user_id: user.id,
        label: form.label.trim() || 'Home',
        recipient_name: form.recipient_name.trim(),
        phone: form.phone.trim(),
        line1: form.line1.trim(),
        line2: form.line2.trim(),
        landmark: form.landmark.trim(),
        area: form.area.trim(),
        city: form.city.trim() || 'Mangaluru',
        state: form.state.trim() || 'Karnataka',
        pincode: form.pincode.trim(),
        is_default: Boolean(form.is_default),
      };
      if (form.id) {
        const { error: err } = await supabase
          .from('addresses')
          .update(payload)
          .eq('id', form.id)
          .eq('user_id', user.id);
        if (err) throw err;
      } else {
        const { error: err } = await supabase.from('addresses').insert(payload);
        if (err) throw err;
      }
      toast.success('Address saved.');
      setModalOpen(false);
      await loadAddresses();
    } catch (err) {
      setFormError(err.message || 'Could not save address.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setSaving(true);
    try {
      const { error: err } = await supabase
        .from('addresses')
        .delete()
        .eq('id', deleteTarget.id)
        .eq('user_id', user.id);
      if (err) throw err;
      toast.success('Address removed.');
      setDeleteTarget(null);
      await loadAddresses();
    } catch (err) {
      toast.error(err.message || 'Unable to delete address.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-[960px] mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link to="/account" className="text-xs font-bold text-navy underline">
            &larr; Back to Account
          </Link>
          <h1 className="font-heading text-3xl font-extrabold text-navy mt-1">Saved Addresses</h1>
        </div>
        <Button
          onClick={() => {
            setForm({
              ...EMPTY_ADDR,
              recipient_name: profile?.full_name || '',
              phone: profile?.phone || '',
            });
            setFormError(null);
            setModalOpen(true);
          }}
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          Add Address
        </Button>
      </div>

      {loading && <LoadingState />}
      {!loading && error && <ErrorState message={error} onRetry={loadAddresses} />}
      {!loading && !error && addresses.length === 0 && (
        <EmptyState
          title="No saved addresses yet"
          description="Save your Mangaluru home or work address for faster checkout."
        />
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {addresses.map((addr) => (
          <div
            key={addr.id}
            className="rounded-3xl border border-beige bg-white p-5 flex flex-col justify-between gap-3"
          >
            <div className="space-y-1 text-sm">
              <div className="flex items-center gap-2">
                <Badge tone="info">{addr.label}</Badge>
                {addr.is_default && <Badge tone="success">Default</Badge>}
              </div>
              <p className="font-bold text-navy pt-1">{addr.recipient_name}</p>
              <p className="text-body">
                {addr.line1}
                {addr.line2 ? `, ${addr.line2}` : ''}
              </p>
              <p className="text-muted text-xs">
                {addr.area ? `${addr.area}, ` : ''}
                {addr.city}, {addr.state} {addr.pincode}
              </p>
              <p className="text-xs text-muted">Phone: {addr.phone}</p>
            </div>
            <div className="flex gap-2 pt-2 border-t border-beige">
              <Button
                size="sm"
                variant="secondary"
                onClick={() => {
                  setForm(addr);
                  setFormError(null);
                  setModalOpen(true);
                }}
              >
                Edit
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setDeleteTarget(addr)}>
                <Trash2 className="w-3.5 h-3.5 text-status-error" aria-hidden="true" />
                Delete
              </Button>
            </div>
          </div>
        ))}
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={form.id ? 'Edit Address' : 'New Delivery Address'}
      >
        <form onSubmit={handleSave} className="space-y-4">
          {formError && <p className="text-sm text-status-error">{formError}</p>}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Field id="ad-label" label="Label">
              <Input
                id="ad-label"
                placeholder="Home / Work"
                value={form.label}
                onChange={(e) => setForm((f) => ({ ...f, label: e.target.value }))}
              />
            </Field>
            <Field id="ad-name" label="Recipient Name" required>
              <Input
                id="ad-name"
                value={form.recipient_name}
                onChange={(e) => setForm((f) => ({ ...f, recipient_name: e.target.value }))}
              />
            </Field>
            <Field id="ad-phone" label="Phone" required>
              <Input
                id="ad-phone"
                type="tel"
                value={form.phone}
                onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
              />
            </Field>
          </div>
          <Field id="ad-line1" label="Address Line 1 (Flat / House / Street)" required>
            <Input
              id="ad-line1"
              value={form.line1}
              onChange={(e) => setForm((f) => ({ ...f, line1: e.target.value }))}
            />
          </Field>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field id="ad-line2" label="Address Line 2">
              <Input
                id="ad-line2"
                value={form.line2}
                onChange={(e) => setForm((f) => ({ ...f, line2: e.target.value }))}
              />
            </Field>
            <Field id="ad-land" label="Landmark">
              <Input
                id="ad-land"
                value={form.landmark}
                onChange={(e) => setForm((f) => ({ ...f, landmark: e.target.value }))}
              />
            </Field>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Field id="ad-area" label="Area / Locality">
              <Input
                id="ad-area"
                placeholder="e.g. Kadri, Bejai"
                value={form.area}
                onChange={(e) => setForm((f) => ({ ...f, area: e.target.value }))}
              />
            </Field>
            <Field id="ad-city" label="City">
              <Input
                id="ad-city"
                value={form.city}
                onChange={(e) => setForm((f) => ({ ...f, city: e.target.value }))}
              />
            </Field>
            <Field id="ad-pin" label="PIN Code">
              <Input
                id="ad-pin"
                value={form.pincode}
                onChange={(e) => setForm((f) => ({ ...f, pincode: e.target.value }))}
              />
            </Field>
          </div>
          <Checkbox
            id="ad-def"
            label="Set as default delivery address"
            checked={form.is_default}
            onChange={(e) => setForm((f) => ({ ...f, is_default: e.target.checked }))}
          />
          <div className="flex justify-end gap-3 pt-4 border-t border-beige">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              Save Address
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={saving}
        title="Delete Address?"
        message={`Delete "${deleteTarget?.label}" (${deleteTarget?.line1})? Past orders keep their own address snapshots.`}
        confirmLabel="Delete"
      />
    </div>
  );
}
