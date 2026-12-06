import { supabase } from "./supabase/client"; // open the src/lib/supabase folder: if the file isn't client.js, change this name

export const money = (n) => `₹${Number(n || 0).toFixed(2)}`;

const TABLES = ["coupons", "promo_codes", "discount_codes", "promotions"];
let cache = [];

export async function loadCoupons() {
  for (const table of TABLES) {
    const { data, error } = await supabase.from(table).select("*");
    if (error) {
      console.warn(`Coupons: table "${table}" failed:`, error.message);
      continue;
    }
    console.info(`Coupons: read ${data.length} row(s) from "${table}".`);
    if (data.length === 0) {
      console.warn("Coupons: 0 rows. If the admin has coupons, customers need a read policy (see SQL step).");
    } else {
      console.info("Coupons: column names are", Object.keys(data[0]).join(", "));
    }
    cache = data;
    return true;
  }
  console.error("Coupons: none of the table names worked. Check the table name in database_setup.sql.");
  return false;
}

const norm = (c) => ({
  code: String(c.code ?? c.coupon_code ?? c.couponCode ?? "").trim(),
  title: c.description ?? c.title ?? c.name ?? "",
  type: /percent/i.test(c.discount_type ?? c.type ?? c.discountType ?? "") ? "percent" : "flat",
  value: Number(c.discount_value ?? c.value ?? c.discountValue ?? c.amount ?? c.discount ?? 0),
  minOrder: Number(c.min_order_amount ?? c.min_order_value ?? c.min_order ?? c.minOrderValue ?? c.minOrder ?? 0),
  maxDiscount: Number(c.max_discount_amount ?? c.max_discount ?? c.maxDiscount ?? 0),
  startsAt: c.starts_at ?? c.start_date ?? c.valid_from ?? c.startsAt ?? null,
  expiresAt: c.expires_at ?? c.expiry_date ?? c.end_date ?? c.valid_until ?? c.valid_to ?? c.expiresAt ?? null,
  active:
    (c.is_active ?? c.active ?? c.enabled ?? true) !== false &&
    !/inactive|disabled|draft|expired/i.test(c.status ?? ""),
});

export function getCoupons() {
  const now = new Date();
  return cache
    .map(norm)
    .filter(
      (c) =>
        c.code &&
        c.active &&
        (!c.startsAt || new Date(c.startsAt) <= now) &&
        (!c.expiresAt || new Date(c.expiresAt) >= now)
    );
}

export function validateCoupon(code, subtotal) {
  const c = getCoupons().find((x) => x.code.toUpperCase() === String(code || "").trim().toUpperCase());
  if (!c) return { ok: false, message: "That code isn't valid. Check the spelling or pick one from the list." };
  if (c.minOrder && subtotal < c.minOrder) return { ok: false, message: `Add ${money(c.minOrder - subtotal)} more to unlock.` };
  let d = c.type === "percent" ? (subtotal * c.value) / 100 : c.value;
  if (c.maxDiscount) d = Math.min(d, c.maxDiscount);
  d = Math.min(d, subtotal);
  return { ok: true, coupon: c, discount: Math.round(d * 100) / 100 };
}

export const describe = (c) =>
  c.type === "percent"
    ? `${c.value}% off${c.maxDiscount ? `, up to ${money(c.maxDiscount)}` : ""}`
    : `${money(c.value)} off`;

export async function copyText(text, el) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    if (el) {
      const r = document.createRange();
      r.selectNodeContents(el);
      const s = window.getSelection();
      s.removeAllRanges();
      s.addRange(r);
    }
    return false;
  }
}