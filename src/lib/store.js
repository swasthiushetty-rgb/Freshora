export const STATUS_STEPS = ["Placed", "Preparing", "Out for delivery", "Delivered"];

const K = {
  cart: "fr_cart", coupon: "fr_applied_coupon", orders: "fr_orders",
  addresses: "fr_addresses", profile: "fr_profile", seeded: "fr_demo_seeded",
};
const read = (k, d) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } };
const write = (k, v) => localStorage.setItem(k, JSON.stringify(v));
export const money = (n) => `₹${Number(n || 0).toFixed(2)}`;

/* ===== CONNECT 1: YOUR MENU =====
   Replace CATALOG and getProduct with your real products (id, name, price, image URL). */
const CATALOG = [
  { id: "protein-power-salad", name: "Protein Power Salad", price: 219, image: "" },
  { id: "garden-bowl", name: "Garden Salad Bowl", price: 179, image: "" },
  { id: "mango-smoothie", name: "Mango Smoothie", price: 149, image: "" },
  { id: "veggie-wrap", name: "Veggie Wrap", price: 129, image: "" },
];
export const getCatalog = () => CATALOG;
export async function getProduct(id) {
  return CATALOG.find((p) => p.id === id) || null;
}

/* ===== CONNECT 2: ADMIN COUPONS =====
   Reads the coupons your admin panel saved under the "fr_coupons" key.
   If your admin stores them elsewhere, change getRawCoupons only.
   The demo coupons below show ONLY when no admin coupons are found. */
const DEMO_COUPONS = [
  { code: "FRESH10", title: "10% off your order", type: "percent", value: 10, minOrder: 200, maxDiscount: 100 },
  { code: "SAVE50", title: "₹50 off orders above ₹400", type: "flat", value: 50, minOrder: 400 },
  { code: "WELCOME", title: "₹30 off any order", type: "flat", value: 30 },
];
const getRawCoupons = () => {
  const admin = read("fr_coupons", null);
  return Array.isArray(admin) && admin.length ? admin : DEMO_COUPONS;
};
const norm = (c) => ({
  code: String(c.code ?? c.couponCode ?? "").trim(),
  title: c.title ?? c.name ?? c.description ?? "",
  type: /percent/i.test(c.type ?? c.discountType ?? "") ? "percent" : "flat",
  value: Number(c.value ?? c.discountValue ?? c.amount ?? 0),
  minOrder: Number(c.minOrder ?? c.minOrderValue ?? c.minimumOrder ?? 0),
  maxDiscount: Number(c.maxDiscount ?? c.maxDiscountAmount ?? 0),
  expiresAt: c.expiresAt ?? c.expiryDate ?? c.validTo ?? null,
  active: (c.active ?? c.isActive ?? true) !== false,
});
export function getCoupons() {
  return getRawCoupons().map(norm).filter(
    (c) => c.code && c.active && (!c.expiresAt || new Date(c.expiresAt) >= new Date())
  );
}
export function validateCoupon(code, subtotal) {
  const c = getCoupons().find((x) => x.code.toUpperCase() === String(code || "").trim().toUpperCase());
  if (!c) return { ok: false, message: "That code isn't valid. Check the spelling or pick one from the list." };
  if (c.minOrder && subtotal < c.minOrder) {
    return { ok: false, message: `Add ${money(c.minOrder - subtotal)} more to unlock.` };
  }
  let d = c.type === "percent" ? (subtotal * c.value) / 100 : c.value;
  if (c.maxDiscount) d = Math.min(d, c.maxDiscount);
  d = Math.min(d, subtotal);
  return { ok: true, coupon: c, discount: Math.round(d * 100) / 100 };
}

/* ----- cart ----- */
export const getCart = () => read(K.cart, []);
export const saveCart = (items) => write(K.cart, items);
export const getAppliedCoupon = () => read(K.coupon, null);
export const setAppliedCoupon = (code) => (code ? write(K.coupon, code) : localStorage.removeItem(K.coupon));
export function addToCart(p, qty = 1) {
  const items = getCart();
  const i = items.find((x) => x.id === p.id);
  if (i) i.qty += qty;
  else items.push({ id: p.id, name: p.name, image: p.image || "", unitPrice: p.price, qty });
  saveCart(items);
}
export async function revalidateCart() {
  let changed = 0;
  const next = [];
  for (const it of getCart()) {
    const p = await getProduct(it.id);
    if (!p) { next.push({ ...it, unavailable: true }); continue; }
    if (p.price !== it.unitPrice) changed++;
    next.push({ ...it, name: p.name, image: p.image || it.image, unitPrice: p.price, unavailable: false });
  }
  saveCart(next);
  return { items: next, changed };
}

/* ----- addresses, profile, orders ----- */
export const getAddresses = () => read(K.addresses, []);
export const saveAddresses = (a) => write(K.addresses, a);
export const getProfile = (user) => read(K.profile, { name: user?.name || "", email: user?.email || "", phone: "" });
export const saveProfile = (p) => write(K.profile, p);
export const getOrders = () =>
  read(K.orders, []).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
export const updateOrderStatus = (id, status) =>
  write(K.orders, read(K.orders, []).map((o) => (o.id === id ? { ...o, status } : o)));
export const getInvoices = () =>
  getOrders().filter((o) => o.status === "Delivered").map((o) => ({ number: `INV-${o.id}`, date: o.createdAt, order: o }));

/* Totals are recalculated here from current prices and the coupon.
   When you move to a real backend, do this same calculation on the server. */
export async function placeOrder({ addressId }) {
  const re = await revalidateCart();
  if (!re.items.length) return { ok: false, message: "Your cart is empty. Add something from the menu first." };
  if (re.items.some((i) => i.unavailable)) return { ok: false, message: "Remove the unavailable items to continue." };
  const address = getAddresses().find((a) => a.id === addressId);
  if (!address) return { ok: false, message: "Choose a delivery address to continue." };

  const subtotal = re.items.reduce((s, i) => s + i.unitPrice * i.qty, 0);
  let discount = 0, couponCode = null;
  const code = getAppliedCoupon();
  if (code) {
    const v = validateCoupon(code, subtotal);
    if (!v.ok) {
      setAppliedCoupon(null);
      return { ok: false, message: `Coupon ${code} is no longer valid and was removed. Review your total and try again.` };
    }
    discount = v.discount; couponCode = v.coupon.code;
  }
  const order = {
    id: "FR" + Date.now().toString().slice(-8),
    createdAt: new Date().toISOString(),
    status: "Placed",
    items: re.items.map(({ id, name, image, unitPrice, qty }) => ({ id, name, image, unitPrice, qty })),
    subtotal, discount, couponCode, total: subtotal - discount, address,
  };
  write(K.orders, [order, ...read(K.orders, [])]);
  saveCart([]); setAppliedCoupon(null);
  return { ok: true, order };
}

/* ----- demo data (development only) ----- */
const daysAgo = (n) => new Date(Date.now() - n * 86400000).toISOString();
export function seedDemo(user) {
  if (import.meta.env.PROD) return "Demo data is for development only.";
  if (localStorage.getItem(K.seeded)) return "Demo data is already loaded.";

  const HOME = { id: "demo-home", label: "Home", line: "12 Demo Street, Kadri", city: "Mangaluru", state: "Karnataka", pincode: "575002", isDefault: true, isDemo: true };
  const WORK = { id: "demo-work", label: "Work", line: "4 Sample Road, Hampankatta", city: "Mangaluru", state: "Karnataka", pincode: "575001", isDefault: false, isDemo: true };
  write(K.profile, { name: user?.name || "Swasthi", email: user?.email || "swasthis88@gmail.com", phone: "+91 90000 00000", isDemo: true });
  write(K.addresses, [...getAddresses().map((a) => ({ ...a, isDefault: false })), HOME, WORK]);

  const mk = (n, days, status, lines, useCoupon) => {
    const items = lines.map(([id, qty]) => {
      const p = CATALOG.find((x) => x.id === id);
      return { id: p.id, name: p.name, image: p.image, unitPrice: p.price, qty };
    });
    const subtotal = items.reduce((s, i) => s + i.unitPrice * i.qty, 0);
    let discount = 0, couponCode = null;
    if (useCoupon) {
      const c = getCoupons()[0];
      const v = c && validateCoupon(c.code, subtotal);
      if (v?.ok) { discount = v.discount; couponCode = c.code; }
    }
    return { id: `FRDEMO${n}`, createdAt: daysAgo(days), status, items, subtotal, discount, couponCode, total: subtotal - discount, address: HOME, isDemo: true };
  };
  write(K.orders, [
    mk(1, 12, "Delivered", [["protein-power-salad", 2]]),
    mk(2, 6, "Delivered", [["garden-bowl", 1], ["mango-smoothie", 2]], true),
    mk(3, 1, "Out for delivery", [["veggie-wrap", 2]]),
    mk(4, 0, "Preparing", [["protein-power-salad", 1], ["mango-smoothie", 1]]),
    ...read(K.orders, []),
  ]);
  localStorage.setItem(K.seeded, "1");
  return "Demo data loaded: profile, 2 addresses, 4 orders and 2 invoices.";
}
export function removeDemo() {
  write(K.orders, read(K.orders, []).filter((o) => !o.isDemo));
  write(K.addresses, read(K.addresses, []).filter((a) => !a.isDemo));
  if (read(K.profile, {}).isDemo) localStorage.removeItem(K.profile);
  localStorage.removeItem(K.seeded);
  return "Demo data removed.";
}