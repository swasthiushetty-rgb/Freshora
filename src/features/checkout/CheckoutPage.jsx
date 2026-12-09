import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { REQUIRE_LOGIN_TO_CHECKOUT } from '../../config/storefront';
import { AlertTriangle, Banknote, CheckCircle2, CreditCard, Tag } from 'lucide-react';
import { supabase } from '../../lib/supabase/client';
import { payOrderWithRazorpay } from '../../lib/payments/razorpay';
import { useDocumentMeta } from '../../lib/seo/useDocumentMeta';
import { formatPaiseToINR } from '../../lib/formatting/formatters';
import { useCustomerAuth } from '../customer-auth/CustomerAuthContext';
import { useCart } from '../cart/CartContext';
import { useStorefrontConfig } from '../../components/customer/CustomerLayout';
import { useToast } from '../../components/ui/ToastContext';
import { Button, EmptyState, LoadingState } from '../../components/ui/Primitives';
import { Field, Input, Select, Textarea } from '../../components/forms/FormFields';

function createIdempotencyKey() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return `idem-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function CheckoutPage() {
  useDocumentMeta({ title: 'Checkout' });
  const navigate = useNavigate();
  const toast = useToast();
  const { user, profile, isAuthenticated, loading: authLoading } = useCustomerAuth();
  const { lines, subtotalPaise, hasUnavailableItems, loading: cartLoading, clearCart } = useCart();
  const { config, loading: cfgLoading } = useStorefrontConfig();

  const idempotencyRef = useRef(createIdempotencyKey());
  const [savedAddresses, setSavedAddresses] = useState([]);
  const [selectedAddressId, setSelectedAddressId] = useState('new');

  const [contact, setContact] = useState({ name: '', phone: '', email: '' });
  const [address, setAddress] = useState({
    line1: '',
    line2: '',
    landmark: '',
    area: '',
    city: 'Mangaluru',
    state: 'Karnataka',
    pincode: '',
  });
  const [selectedZoneId, setSelectedZoneId] = useState('');
  const [orderType, setOrderType] = useState('immediate');
  const [selectedSlotId, setSelectedSlotId] = useState('');
  const [scheduledDate, setScheduledDate] = useState(new Date().toISOString().slice(0, 10));
  const [customerNotes, setCustomerNotes] = useState('');

  const [couponInput, setCouponInput] = useState(() => {
    try {
      return new URLSearchParams(window.location.search).get('coupon') || '';
    } catch {
      return '';
    }
  });
  const [appliedCoupon, setAppliedCoupon] = useState(null);
  const [couponError, setCouponError] = useState(null);
  const [checkingCoupon, setCheckingCoupon] = useState(false);

  const [paymentMethod, setPaymentMethod] = useState('cod'); // 'cod' | 'online'
  const [pendingOrder, setPendingOrder] = useState(null); // order saved but not yet paid
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState(null);

  useEffect(() => {
    if (profile) {
      setContact({
        name: profile.full_name || '',
        phone: profile.phone || '',
        email: profile.email || user?.email || '',
      });
    }
  }, [profile, user]);

  useEffect(() => {
    if (!isAuthenticated || !user || !supabase) return;
    supabase
      .from('addresses')
      .select('*')
      .eq('user_id', user.id)
      .order('is_default', { ascending: false })
      .then(({ data }) => {
        const list = data || [];
        setSavedAddresses(list);
        if (list.length > 0) {
          setSelectedAddressId(list[0].id);
        }
      });
  }, [isAuthenticated, user]);

  const activeZones = useMemo(() => config?.delivery_zones || [], [config]);
  const activeSlots = useMemo(() => config?.delivery_slots || [], [config]);
  const deliveryEnabled = Boolean(config?.delivery_config?.is_enabled) && activeZones.length > 0;
  const isPaused = Boolean(config?.order_pause?.is_paused);
  const taxEnabled = Boolean(config?.tax_enabled);

  useEffect(() => {
    if (!selectedZoneId && activeZones.length > 0) {
      setSelectedZoneId(activeZones[0].id);
    }
    if (!selectedSlotId && activeSlots.length > 0) {
      setSelectedSlotId(activeSlots[0].id);
    }
  }, [activeZones, activeSlots, selectedZoneId, selectedSlotId]);

  const selectedZone = activeZones.find((z) => z.id === selectedZoneId) || null;
  const deliveryFeePaise = useMemo(() => {
    if (!selectedZone) return 0;
    if (
      selectedZone.free_delivery_above_paise !== null &&
      selectedZone.free_delivery_above_paise !== undefined &&
      subtotalPaise >= Number(selectedZone.free_delivery_above_paise)
    ) {
      return 0;
    }
    return Number(selectedZone.delivery_fee_paise || 0);
  }, [selectedZone, subtotalPaise]);

  const discountPaise = Number(appliedCoupon?.discount_paise || 0);
  const estimatedTotalPaise = Math.max(0, subtotalPaise - discountPaise + deliveryFeePaise);

  const handleApplyCoupon = async (e) => {
    e.preventDefault();
    setCouponError(null);
    if (!couponInput.trim() || !supabase) return;
    setCheckingCoupon(true);
    try {
      const itemsPayload = lines.map((l) => ({
        product_id: l.product_id || null,
        combo_id: l.combo_id || null,
        option_ids: l.option_ids || [],
        quantity: l.quantity,
      }));
      const { data, error } = await supabase.rpc('validate_coupon_for_cart', {
        p_code: couponInput.trim(),
        p_items: itemsPayload,
      });
      if (error) throw error;
      if (!data?.valid) {
        setAppliedCoupon(null);
        setCouponError(data?.message || 'Coupon is not valid for this cart.');
      } else {
        setAppliedCoupon(data);
        toast.success(`Coupon ${data.code} applied!`);
      }
    } catch (err) {
      setCouponError(err.message || 'Unable to validate coupon.');
    } finally {
      setCheckingCoupon(false);
    }
  };

  const handlePlaceOrder = async (e) => {
    e.preventDefault();
    setSubmitError(null);

    if (!deliveryEnabled) {
      setSubmitError('Delivery serviceability is not yet configured.');
      return;
    }
    if (isPaused) {
      setSubmitError('Orders are currently paused.');
      return;
    }
    if (hasUnavailableItems || lines.length === 0) {
      setSubmitError('Please resolve unavailable cart items first.');
      return;
    }

    const chosenSaved =
      selectedAddressId !== 'new'
        ? savedAddresses.find((a) => a.id === selectedAddressId)
        : null;

    const finalContact = {
      name: (chosenSaved?.recipient_name || contact.name).trim(),
      phone: (chosenSaved?.phone || contact.phone).trim(),
      email: (contact.email || user?.email || '').trim(),
    };
    const finalAddress = chosenSaved
      ? {
          line1: chosenSaved.line1,
          line2: chosenSaved.line2,
          landmark: chosenSaved.landmark,
          area: chosenSaved.area,
          city: chosenSaved.city,
          state: chosenSaved.state,
          pincode: chosenSaved.pincode,
        }
      : address;

    if (!finalContact.name || !finalContact.phone) {
      setSubmitError('Recipient name and contact phone are required.');
      return;
    }
    if (!finalAddress.line1?.trim()) {
      setSubmitError('Delivery street address is required.');
      return;
    }

    let scheduledForISO = null;
    if (orderType === 'scheduled') {
      const slot = activeSlots.find((s) => s.id === selectedSlotId);
      if (!slot) {
        setSubmitError('Please select an active delivery slot.');
        return;
      }
      scheduledForISO = new Date(`${scheduledDate}T${slot.start_time}`).toISOString();
    }

    setSubmitting(true);
    try {
      let order = pendingOrder;

      // 1. Create the order once (retrying payment never creates a duplicate).
      if (!order) {
        const payload = {
          idempotency_key: idempotencyRef.current,
          customer_snapshot: finalContact,
          delivery_address_snapshot: finalAddress,
          delivery_zone_id: selectedZoneId,
          order_type: orderType,
          delivery_slot_id: orderType === 'scheduled' ? selectedSlotId : null,
          scheduled_for: scheduledForISO,
          coupon_code: appliedCoupon?.code || null,
          customer_notes: customerNotes.trim() || null,
          items: lines.map((l) => ({
            product_id: l.product_id || null,
            combo_id: l.combo_id || null,
            option_ids: l.option_ids || [],
            quantity: l.quantity,
          })),
        };
        const { data, error } = await supabase.rpc('place_customer_order', { p_payload: payload });
        if (error) throw error;
        order = data;
        setPendingOrder(data);
      }

      // 2. Payment: Cash on Delivery or Razorpay.
      if (paymentMethod === 'cod') {
        const { error: codError } = await supabase.rpc('set_cod_payment', {
          p_order_id: order.order_id,
        });
        if (codError) throw codError;
        order = { ...order, payment_status: 'cod_pending', payment_method: 'cod' };
      } else {
        const result = await payOrderWithRazorpay({
          orderId: order.order_id,
          customer: finalContact,
        });
        if (!result.paid) {
          setSubmitError(
            'Payment was not completed. Your order is saved. Tap "Pay now" to try again, or choose Cash on Delivery.'
          );
          return;
        }
        order = { ...order, payment_status: 'paid', payment_method: 'online' };
      }

      // 3. Success: now clear the cart and show confirmation.
      await clearCart();
      const tokenQuery = order.guest_tracking_token
        ? `?token=${encodeURIComponent(order.guest_tracking_token)}`
        : '';
      navigate(`/checkout/confirmation/${encodeURIComponent(order.order_number)}${tokenQuery}`, {
        state: { orderResult: order },
        replace: true,
      });
    } catch (err) {
      setSubmitError(err.message || 'Unable to place order. Please review your details.');
    } finally {
      setSubmitting(false);
    }
  };

  if (REQUIRE_LOGIN_TO_CHECKOUT && !authLoading && !isAuthenticated) {
    return <Navigate to="/login?redirect=/checkout&reason=order" replace />;
  }

  if (cartLoading || cfgLoading) {
    return <LoadingState message="Preparing checkout..." />;
  }

  if (lines.length === 0) {
    return (
      <div className="max-w-[900px] mx-auto px-4 py-12">
        <EmptyState
          title="Nothing to check out"
          description="Add fresh items to your cart before proceeding to checkout."
          action={
            <Link to="/menu" className="inline-flex rounded-full bg-yellow px-6 py-3 text-sm font-extrabold text-navy">
              Explore Menu
            </Link>
          }
        />
      </div>
    );
  }

  const belowMinOrder =
    selectedZone && subtotalPaise < Number(selectedZone.min_order_paise || 0);

  return (
    <div className="max-w-[1150px] mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <h1 className="font-heading text-3xl font-extrabold text-navy mb-2">Checkout</h1>
      <p className="text-sm text-muted mb-6">
        {isAuthenticated
          ? 'Checking out with your Freshora account.'
          : 'Checking out as a Guest — no account required.'}
      </p>

      {!deliveryEnabled && (
        <div
          role="alert"
          className="mb-6 flex items-start gap-3 rounded-2xl border border-yellow bg-yellow-pale/70 p-4 text-sm text-navy"
        >
          <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <p className="font-bold">Delivery Availability Needs Confirmation</p>
            <p className="mt-0.5">
              Freshora has not finalized its kitchen location and active Mangaluru delivery zones
              yet. Order submission is paused until delivery serviceability is enabled in Business
              Settings.
            </p>
          </div>
        </div>
      )}

      <form onSubmit={handlePlaceOrder} className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-7 space-y-6">
          {/* Contact */}
          <section className="rounded-3xl border border-beige bg-white p-6 space-y-4">
            <h2 className="font-heading text-lg font-extrabold text-navy">1. Contact Details</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field id="chk-name" label="Full Name" required>
                <Input
                  id="chk-name"
                  value={contact.name}
                  onChange={(e) => setContact((c) => ({ ...c, name: e.target.value }))}
                />
              </Field>
              <Field id="chk-phone" label="Phone Number" required>
                <Input
                  id="chk-phone"
                  type="tel"
                  placeholder="+91 98..."
                  value={contact.phone}
                  onChange={(e) => setContact((c) => ({ ...c, phone: e.target.value }))}
                />
              </Field>
            </div>
            <Field id="chk-email" label="Email (optional for order reference)">
              <Input
                id="chk-email"
                type="email"
                value={contact.email}
                onChange={(e) => setContact((c) => ({ ...c, email: e.target.value }))}
              />
            </Field>
          </section>

          {/* Delivery Address & Zone */}
          <section className="rounded-3xl border border-beige bg-white p-6 space-y-4">
            <h2 className="font-heading text-lg font-extrabold text-navy">
              2. Delivery Address &amp; Serviceability
            </h2>

            {activeZones.length > 0 && (
              <Field id="chk-zone" label="Serviceable Delivery Zone" required>
                <Select
                  id="chk-zone"
                  value={selectedZoneId}
                  onChange={(e) => setSelectedZoneId(e.target.value)}
                >
                  {activeZones.map((z) => (
                    <option key={z.id} value={z.id}>
                      {z.name} — Fee {formatPaiseToINR(z.delivery_fee_paise)}
                      {z.estimated_minutes_text ? ` (${z.estimated_minutes_text})` : ''}
                    </option>
                  ))}
                </Select>
              </Field>
            )}

            {isAuthenticated && savedAddresses.length > 0 && (
              <Field id="chk-saved-addr" label="Choose Saved Address">
                <Select
                  id="chk-saved-addr"
                  value={selectedAddressId}
                  onChange={(e) => setSelectedAddressId(e.target.value)}
                >
                  {savedAddresses.map((a) => (
                    <option key={a.id} value={a.id}>
                      [{a.label}] {a.line1}, {a.area || a.city}
                    </option>
                  ))}
                  <option value="new">Use a new address</option>
                </Select>
              </Field>
            )}

            {(selectedAddressId === 'new' || !isAuthenticated || savedAddresses.length === 0) && (
              <div className="space-y-3 pt-1">
                <Field id="chk-line1" label="Street Address / Flat / Building" required>
                  <Input
                    id="chk-line1"
                    value={address.line1}
                    onChange={(e) => setAddress((a) => ({ ...a, line1: e.target.value }))}
                  />
                </Field>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <Field id="chk-area" label="Area / Locality">
                    <Input
                      id="chk-area"
                      placeholder="e.g. Kadri, Bejai"
                      value={address.area}
                      onChange={(e) => setAddress((a) => ({ ...a, area: e.target.value }))}
                    />
                  </Field>
                  <Field id="chk-pin" label="PIN Code">
                    <Input
                      id="chk-pin"
                      value={address.pincode}
                      onChange={(e) => setAddress((a) => ({ ...a, pincode: e.target.value }))}
                    />
                  </Field>
                </div>
              </div>
            )}
          </section>

          {/* Schedule (only if slots configured) */}
          <section className="rounded-3xl border border-beige bg-white p-6 space-y-4">
            <h2 className="font-heading text-lg font-extrabold text-navy">3. Delivery Timing</h2>
            {activeSlots.length === 0 ? (
              <p className="text-sm text-muted">
                Scheduled pre-order slots are not configured yet; orders default to standard
                preparation timing once delivery is active.
              </p>
            ) : (
              <div className="space-y-3">
                <Select
                  aria-label="Order timing"
                  value={orderType}
                  onChange={(e) => setOrderType(e.target.value)}
                >
                  <option value="immediate">Immediate / Standard Delivery</option>
                  <option value="scheduled">Scheduled Pre-Order Slot</option>
                </Select>
                {orderType === 'scheduled' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <Field id="chk-date" label="Date">
                      <Input
                        id="chk-date"
                        type="date"
                        min={new Date().toISOString().slice(0, 10)}
                        value={scheduledDate}
                        onChange={(e) => setScheduledDate(e.target.value)}
                      />
                    </Field>
                    <Field id="chk-slot" label="Time Window">
                      <Select
                        id="chk-slot"
                        value={selectedSlotId}
                        onChange={(e) => setSelectedSlotId(e.target.value)}
                      >
                        {activeSlots.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.label} ({s.start_time}–{s.end_time})
                          </option>
                        ))}
                      </Select>
                    </Field>
                  </div>
                )}
              </div>
            )}
            <Field id="chk-notes" label="Delivery / Kitchen Instructions (optional)">
              <Textarea
                id="chk-notes"
                rows={2}
                value={customerNotes}
                onChange={(e) => setCustomerNotes(e.target.value)}
              />
            </Field>
          </section>
        </div>

        {/* Summary & Payment */}
        <aside className="lg:col-span-5">
          <div className="rounded-3xl border border-beige bg-white p-6 space-y-5 sticky top-24">
            <h2 className="font-heading text-xl font-extrabold text-navy">Order Summary</h2>

            <ul className="divide-y divide-beige text-sm max-h-60 overflow-y-auto">
              {lines.map((l) => (
                <li
                  key={`${l.product_id}-${l.customization_key}`}
                  className="py-2.5 flex justify-between gap-3"
                >
                  <div>
                    <p className="font-bold text-navy">
                      {l.quantity} × {l.name}
                    </p>
                    {l.options_snapshot?.length > 0 && (
                      <p className="text-xs text-muted">
                        {l.options_snapshot.map((o) => o.option_name).join(', ')}
                      </p>
                    )}
                  </div>
                  <span className="font-bold text-navy shrink-0">
                    {formatPaiseToINR(l.line_total_paise)}
                  </span>
                </li>
              ))}
            </ul>

            {/* Coupon */}
            <div className="space-y-2 pt-2 border-t border-beige">
              <div className="flex gap-2">
                <Input
                  placeholder="Promo / Coupon code"
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                  aria-label="Coupon code"
                />
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  loading={checkingCoupon}
                  onClick={handleApplyCoupon}
                >
                  <Tag className="w-3.5 h-3.5" aria-hidden="true" />
                  Apply
                </Button>
              </div>
              {couponError && <p className="text-xs text-status-error">{couponError}</p>}
              {appliedCoupon && (
                <p className="text-xs font-bold text-status-success flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                  {appliedCoupon.code} applied (-{formatPaiseToINR(appliedCoupon.discount_paise)})
                </p>
              )}
            </div>

            <div className="space-y-2 border-t border-beige pt-4 text-sm">
              <div className="flex justify-between">
                <span className="text-muted">Subtotal</span>
                <span className="font-bold text-navy">{formatPaiseToINR(subtotalPaise)}</span>
              </div>
              {discountPaise > 0 && (
                <div className="flex justify-between text-status-success">
                  <span>Coupon Discount</span>
                  <span>-{formatPaiseToINR(discountPaise)}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-muted">Delivery Charge</span>
                <span className="font-bold text-navy">
                  {deliveryEnabled ? formatPaiseToINR(deliveryFeePaise) : 'Pending zone setup'}
                </span>
              </div>
              {!taxEnabled && (
                <p className="text-xs text-muted">
                  Tax: Not configured (₹0.00). Final tax treatment awaits business GST confirmation.
                </p>
              )}
              <div className="flex justify-between border-t border-beige pt-3 text-base font-extrabold text-navy">
                <span>Payable Total</span>
                <span>{formatPaiseToINR(estimatedTotalPaise)}</span>
              </div>
            </div>

            <fieldset className="space-y-2.5">
              <legend className="font-heading text-sm font-extrabold text-navy mb-1">
                Payment Method
              </legend>

              <label
                className={`flex items-start gap-3 rounded-2xl border p-3.5 cursor-pointer transition-colors ${
                  paymentMethod === 'cod' ? 'border-navy bg-yellow-pale/50' : 'border-beige bg-white'
                }`}
              >
                <input
                  type="radio"
                  name="payment_method"
                  value="cod"
                  checked={paymentMethod === 'cod'}
                  onChange={() => setPaymentMethod('cod')}
                  className="mt-1"
                />
                <Banknote className="w-5 h-5 text-navy shrink-0 mt-0.5" aria-hidden="true" />
                <span className="text-sm">
                  <strong className="block text-navy">Cash on Delivery</strong>
                  <span className="text-xs text-muted">
                    Pay in cash or UPI to the delivery partner when your order arrives.
                  </span>
                </span>
              </label>

              <label
                className={`flex items-start gap-3 rounded-2xl border p-3.5 cursor-pointer transition-colors ${
                  paymentMethod === 'online' ? 'border-navy bg-yellow-pale/50' : 'border-beige bg-white'
                }`}
              >
                <input
                  type="radio"
                  name="payment_method"
                  value="online"
                  checked={paymentMethod === 'online'}
                  onChange={() => setPaymentMethod('online')}
                  className="mt-1"
                />
                <CreditCard className="w-5 h-5 text-navy shrink-0 mt-0.5" aria-hidden="true" />
                <span className="text-sm">
                  <strong className="block text-navy">Pay Online (Razorpay)</strong>
                  <span className="text-xs text-muted">
                    UPI, cards, net banking and wallets. Secure payment by Razorpay.
                  </span>
                </span>
              </label>
            </fieldset>

            {belowMinOrder && (
              <p className="text-xs font-bold text-status-error">
                Minimum order for {selectedZone.name} is{' '}
                {formatPaiseToINR(selectedZone.min_order_paise)}.
              </p>
            )}
            {submitError && (
              <p role="alert" className="text-sm font-semibold text-status-error">
                {submitError}
              </p>
            )}

            <Button
              type="submit"
              variant="accent"
              size="lg"
              className="w-full"
              loading={submitting}
              disabled={!deliveryEnabled || isPaused || hasUnavailableItems || belowMinOrder}
            >
              {paymentMethod === 'cod'
                ? `Place Order (Pay ${formatPaiseToINR(estimatedTotalPaise)} on delivery)`
                : pendingOrder
                  ? `Pay now ${formatPaiseToINR(estimatedTotalPaise)}`
                  : `Pay ${formatPaiseToINR(estimatedTotalPaise)} Online`}
            </Button>
          </div>
        </aside>
      </form>
    </div>
  );
}