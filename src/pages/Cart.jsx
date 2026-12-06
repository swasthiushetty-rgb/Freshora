import { useCallback, useEffect, useMemo, useState } from "react";
import { Trash2, Minus, Plus, RefreshCw, Check, ImageOff, X } from "lucide-react";
import {
  getCart, saveCart, revalidateCart, getCoupons, validateCoupon, getAppliedCoupon,
  setAppliedCoupon, getAddresses, placeOrder, addToCart, getCatalog, money,
} from "../lib/store";

const css = `
.ct{--cream:#fff8ee;--ink:#1b2a3a;--muted:#6b7785;--line:#eadfce;--yellow:#f6a81c;--yd:#d98f0b;--navy:#12365c;--green:#1f7a4d;--red:#b3261e;
max-width:1120px;margin:0 auto;padding:48px 24px 80px;background:var(--cream);color:var(--ink);font-family:"Nunito Sans",system-ui,sans-serif}
.ct *{box-sizing:border-box}
.ct h1{font-size:clamp(1.8rem,3vw,2.3rem);font-weight:800;margin:0 0 20px}
.ct button:focus-visible,.ct input:focus-visible,.ct select:focus-visible{outline:3px solid var(--yellow);outline-offset:2px}
.ct-prog{display:flex;gap:8px;list-style:none;margin:0 0 24px;padding:0}
.ct-prog li{flex:1;display:flex;align-items:center;gap:8px;font-size:.85rem;font-weight:700;color:var(--muted)}
.ct-prog .dot{width:24px;height:24px;border-radius:50%;background:var(--line);display:grid;place-items:center;font-size:.75rem;flex:none}
.ct-prog .done{color:var(--navy)}.ct-prog .done .dot{background:var(--navy);color:#fff}
.ct-prog .now{color:#8a5a00}.ct-prog .now .dot{background:var(--yellow);color:#1b1300}
.ct-grid{display:grid;grid-template-columns:minmax(0,1.6fr) minmax(0,1fr);gap:24px;align-items:start}
.ct-card{background:#fff;border:1px solid var(--line);border-radius:18px;padding:20px;margin-bottom:18px}
.ct-card h2{margin:0 0 12px;font-size:1.1rem;font-weight:800}
.ct-row{display:flex;align-items:center;gap:14px;padding:12px 0;border-bottom:1px solid var(--line)}
.ct-row:last-child{border-bottom:0}
.ct-thumb{width:72px;height:72px;border-radius:12px;background:#fdeed2;overflow:hidden;flex:none;display:grid;place-items:center;color:var(--muted)}
.ct-thumb img{width:100%;height:100%;object-fit:cover}
.ct-info{flex:1;min-width:0}.ct-info b{display:block}.ct-info small{color:var(--muted)}
.ct-qty{display:flex;align-items:center;gap:8px;border:1px solid var(--line);border-radius:999px;padding:4px 8px}
.ct-qty button,.ct-icon{background:none;border:0;cursor:pointer;display:grid;place-items:center;padding:4px;color:var(--ink)}
.ct-btn{font:inherit;font-weight:700;border:1px solid var(--line);background:#fff;color:var(--ink);border-radius:999px;padding:9px 16px;cursor:pointer;display:inline-flex;align-items:center;gap:6px}
.ct-btn:hover{border-color:var(--yellow)}
.ct-primary{background:var(--yellow);border-color:var(--yellow);color:#1b1300;width:100%;justify-content:center;padding:13px 16px;font-size:1rem}
.ct-primary:hover{background:var(--yd);border-color:var(--yd)}
.ct-offers{list-style:none;margin:0;padding:0;display:grid;gap:10px}
.ct-offers li{display:flex;justify-content:space-between;align-items:center;gap:12px;border:1px dashed var(--line);border-radius:12px;padding:10px 12px}
.ct-offers li.off strong,.ct-offers li.off span{opacity:.55}
.ct-offers strong{display:block;letter-spacing:.04em}.ct-offers span{color:var(--muted);font-size:.9rem}
.ct-offers small{display:block;color:#8a5a00;font-size:.8rem}
.ct-chip{display:flex;align-items:center;justify-content:space-between;gap:10px;background:#e8f5ee;border:1px solid #b7dcc7;border-radius:12px;padding:10px 12px;margin-bottom:12px;color:#14583a;font-weight:700}
.ct-code{display:flex;gap:8px;margin-top:12px}
.ct-code input,.ct select{flex:1;font:inherit;padding:10px 12px;border:1px solid #d9c9b0;border-radius:10px;background:#fff;width:100%}
.ct-err{color:var(--red);font-size:.88rem;margin-top:6px}
.ct-note{background:#fff4d9;border-left:3px solid var(--yellow);padding:8px 12px;font-size:.9rem;color:#6b4a00;margin-bottom:14px}
.ct-sum{display:flex;justify-content:space-between;padding:6px 0;font-size:.95rem}
.ct-sum.total{font-size:1.15rem;font-weight:800;border-top:1px solid var(--line);margin-top:8px;padding-top:12px}
.ct-green{color:var(--green);font-weight:700}
.ct-tax{color:var(--muted);font-size:.8rem;line-height:1.4;margin:8px 0 14px}
.ct-link{display:block;text-align:center;margin-top:12px;font-weight:700;color:var(--ink);background:none;border:0;cursor:pointer;width:100%;font-family:inherit}
@media(max-width:820px){.ct{padding:28px 16px 60px}.ct-grid{grid-template-columns:1fr}.ct-prog li span:last-child{display:none}.ct-prog .now span:last-child{display:inline}}
`;

function Thumb({ src, alt }) {
  const [bad, setBad] = useState(false);
  return (
    <div className="ct-thumb">
      {src && !bad ? <img src={src} alt={alt} onError={() => setBad(true)} /> : <ImageOff size={22} aria-hidden="true" />}
    </div>
  );
}

export default function Cart({ onNavigate = (p) => window.location.assign(p) }) {
  const [items, setItems] = useState(getCart());
  const [info, setInfo] = useState("");
  const [checking, setChecking] = useState(false);
  const [applied, setApplied] = useState(getAppliedCoupon());
  const [code, setCode] = useState("");
  const [codeError, setCodeError] = useState("");
  const [skipped, setSkipped] = useState(false);
  const addresses = getAddresses();
  const [addressId, setAddressId] = useState((addresses.find((a) => a.isDefault) || addresses[0] || {}).id || "");
  const [placing, setPlacing] = useState(false);
  const [problem, setProblem] = useState("");

  const revalidate = useCallback(async (quiet) => {
    setChecking(true);
    const r = await revalidateCart();
    setItems(r.items);
    setChecking(false);
    const bad = r.items.filter((i) => i.unavailable).length;
    setInfo(
      bad ? `${bad} item(s) are no longer available. Remove them to continue.`
        : r.changed ? `${r.changed} price(s) changed. Your totals are updated.`
        : quiet ? "" : "Prices are up to date."
    );
  }, []);
  useEffect(() => { revalidate(true); }, [revalidate]);

  const subtotal = useMemo(() => items.reduce((s, i) => s + i.unitPrice * i.qty, 0), [items]);
  const check = applied ? validateCoupon(applied, subtotal) : null;
  const discount = check?.ok ? check.discount : 0;
  const coupons = useMemo(() => getCoupons(), []);

  useEffect(() => {
    if (applied && check && !check.ok) {
      setAppliedCoupon(null); setApplied(null);
      setInfo(`Coupon ${applied} was removed. ${check.message}`);
    }
  }, [applied, subtotal]); // eslint-disable-line

  const setQty = (id, q) => {
    const next = items.map((i) => (i.id === id ? { ...i, qty: Math.max(1, q) } : i));
    setItems(next); saveCart(next);
  };
  const removeItem = (id) => {
    const next = items.filter((i) => i.id !== id);
    setItems(next); saveCart(next);
  };
  const applyCode = (c) => {
    const v = validateCoupon(c, subtotal);
    if (!v.ok) { setCodeError(v.message); return; }
    setAppliedCoupon(v.coupon.code); setApplied(v.coupon.code);
    setCode(""); setCodeError("");
    setInfo(`${v.coupon.code} applied. You save ${money(v.discount)}.`);
  };
  const removeCoupon = () => { setAppliedCoupon(null); setApplied(null); setInfo("Coupon removed."); };

  const place = async () => {
    setProblem("");
    if (!items.length) return setProblem("Your cart is empty. Add something from the menu first.");
    if (!addressId) return setProblem("Choose a delivery address to continue. You can add one in your account.");
    setPlacing(true);
    const r = await placeOrder({ addressId });
    setPlacing(false);
    if (!r.ok) { setProblem(r.message); setApplied(getAppliedCoupon()); setItems(getCart()); return; }
    onNavigate("/customer?tab=orders");
  };

  const flags = [items.length > 0, !!applied || skipped, !!addressId];
  const found = flags.findIndex((f) => !f);
  const cur = found === -1 ? 3 : found;
  const steps = ["Cart", "Offers and coupons", "Delivery", "Place order"];

  return (
    <main className="ct">
      <style>{css}</style>
      <h1>Shopping cart</h1>

      <ol className="ct-prog" aria-label="Checkout progress">
        {steps.map((s, i) => (
          <li key={s} className={i < cur ? "done" : i === cur ? "now" : ""} aria-current={i === cur ? "step" : undefined}>
            <span className="dot">{i < cur ? <Check size={13} aria-hidden="true" /> : i + 1}</span>
            <span>{s}</span>
          </li>
        ))}
      </ol>

      {info && <div className="ct-note" role="status">{info}</div>}

      <div className="ct-grid">
        <div>
          <div className="ct-card">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
              <h2 style={{ margin: 0 }}>Your items</h2>
              <button type="button" className="ct-btn" onClick={() => revalidate(false)}>
                <RefreshCw size={15} aria-hidden="true" /> {checking ? "Checking…" : "Revalidate prices"}
              </button>
            </div>
            {items.length === 0 ? (
              <div style={{ padding: "20px 0", color: "var(--muted)" }}>
                Your cart is empty. Pick something fresh from the menu.
                {import.meta.env.DEV && (
                  <div style={{ marginTop: 12, display: "flex", gap: 8, flexWrap: "wrap" }}>
                    {getCatalog().map((p) => (
                      <button key={p.id} type="button" className="ct-btn" onClick={() => { addToCart(p); setItems(getCart()); }}>
                        Add {p.name}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              items.map((i) => (
                <div className="ct-row" key={i.id}>
                  <Thumb src={i.image} alt={i.name} />
                  <div className="ct-info">
                    <b>{i.name}</b>
                    <small>Unit: {money(i.unitPrice)}</small>
                    {i.unavailable && <small style={{ display: "block", color: "var(--red)" }}>No longer available</small>}
                  </div>
                  <div className="ct-qty">
                    <button type="button" aria-label={`Decrease ${i.name}`} onClick={() => setQty(i.id, i.qty - 1)}><Minus size={14} /></button>
                    <span aria-live="polite">{i.qty}</span>
                    <button type="button" aria-label={`Increase ${i.name}`} onClick={() => setQty(i.id, i.qty + 1)}><Plus size={14} /></button>
                  </div>
                  <b style={{ minWidth: 80, textAlign: "right" }}>{money(i.unitPrice * i.qty)}</b>
                  <button type="button" className="ct-icon" aria-label={`Remove ${i.name}`} onClick={() => removeItem(i.id)}>
                    <Trash2 size={18} />
                  </button>
                </div>
              ))
            )}
          </div>

          <div className="ct-card">
            <h2>Offers for your cart</h2>
            {applied && (
              <div className="ct-chip">
                <span>{applied} applied. You save {money(discount)}</span>
                <button type="button" className="ct-btn" onClick={removeCoupon}><X size={14} aria-hidden="true" /> Remove</button>
              </div>
            )}
            {coupons.length === 0 ? (
              <div style={{ color: "var(--muted)" }}>No offers available right now. Check the Offers page.</div>
            ) : (
              <ul className="ct-offers">
                {coupons.map((c) => {
                  const v = validateCoupon(c.code, subtotal);
                  const on = applied === c.code;
                  return (
                    <li key={c.code} className={v.ok ? "" : "off"}>
                      <div>
                        <strong>{c.code}</strong>
                        <span>{c.title}</span>
                        {!v.ok && <small>{v.message}</small>}
                      </div>
                      <button type="button" className="ct-btn" onClick={() => (on ? removeCoupon() : applyCode(c.code))}>
                        {on ? "Remove" : "Apply"}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
            <div className="ct-code">
              <input
                value={code}
                onChange={(e) => { setCode(e.target.value); setCodeError(""); }}
                placeholder="Have a coupon code?"
                aria-label="Coupon code"
              />
              <button type="button" className="ct-btn" onClick={() => applyCode(code)}>Apply</button>
            </div>
            {codeError && <div className="ct-err" role="alert">{codeError}</div>}
            {!applied && !skipped && items.length > 0 && (
              <button type="button" className="ct-link" onClick={() => setSkipped(true)}>Skip offers</button>
            )}
          </div>

          <div className="ct-card">
            <h2>Delivery address</h2>
            {addresses.length === 0 ? (
              <div style={{ color: "var(--muted)" }}>
                You have no saved addresses.{" "}
                <button type="button" className="ct-btn" onClick={() => onNavigate("/customer?tab=addresses")}>Add an address</button>
              </div>
            ) : (
              <select value={addressId} onChange={(e) => setAddressId(e.target.value)} aria-label="Delivery address">
                <option value="">Choose an address</option>
                {addresses.map((a) => (
                  <option key={a.id} value={a.id}>{a.label}: {a.line}, {a.city} {a.pincode}</option>
                ))}
              </select>
            )}
          </div>
        </div>

        <aside className="ct-card">
          <h2>Cart summary</h2>
          <div className="ct-sum"><span>Verified item subtotal</span><b>{money(subtotal)}</b></div>
          {discount > 0 && (
            <div className="ct-sum ct-green"><span>Coupon discount ({applied})</span><span>-{money(discount)}</span></div>
          )}
          <div className="ct-sum"><span>Delivery charges</span><span>Calculated at checkout</span></div>
          <div className="ct-sum total"><span>Total</span><span>{money(subtotal - discount)}</span></div>
          <p className="ct-tax">Tax calculation is currently unconfigured/disabled until business GST rules are finalized.</p>
          {problem && <div className="ct-err" role="alert" style={{ marginBottom: 10 }}>{problem}</div>}
          <button type="button" className="ct-btn ct-primary" onClick={place}>
            {placing ? "Placing order…" : "Place order"}
          </button>
          <button type="button" className="ct-link" onClick={() => onNavigate("/menu")}>Continue shopping</button>
        </aside>
      </div>
    </main>
  );
}