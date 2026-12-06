import { useState } from "react";
import {
  LayoutGrid, ShoppingBag, MapPin, Heart, FileText, User, LogOut, Package, Check, MapPinned,
} from "lucide-react";
import {
  STATUS_STEPS, money, getOrders, getAddresses, saveAddresses, getInvoices, getProfile, saveProfile,
  addToCart, getCatalog, seedDemo, removeDemo,
} from "../lib/store";

const NAV = [
  { id: "overview", label: "Overview", icon: LayoutGrid },
  { id: "orders", label: "Orders", icon: ShoppingBag },
  { id: "addresses", label: "Addresses", icon: MapPin },
  { id: "wishlist", label: "Wishlist", icon: Heart },
  { id: "invoices", label: "Invoices", icon: FileText },
  { id: "profile", label: "Profile", icon: User },
];

const css = `
.ca{--cream:#fff8ee;--ink:#1b2a3a;--muted:#6b7785;--line:#eadfce;--yellow:#f6a81c;--yd:#d98f0b;--navy:#12365c;--danger:#d6285a;
display:grid;grid-template-columns:240px minmax(0,1fr);gap:48px;max-width:1120px;margin:0 auto;padding:56px 24px 80px;background:var(--cream);color:var(--ink);font-family:"Nunito Sans",system-ui,sans-serif;min-height:70vh}
.ca *{box-sizing:border-box}
.ca button:focus-visible,.ca input:focus-visible{outline:3px solid var(--yellow);outline-offset:2px}
.ca-side-label{font-size:.72rem;letter-spacing:.08em;text-transform:uppercase;color:var(--muted);font-weight:700}
.ca-side-name{font-weight:800;margin:4px 0 14px;padding-bottom:14px;border-bottom:1px solid var(--line)}
.ca-nav{display:grid;gap:4px}
.ca-nav button{display:flex;align-items:center;gap:12px;background:none;border:0;border-radius:8px;padding:11px 12px;font:inherit;font-weight:700;color:var(--ink);cursor:pointer;text-align:left}
.ca-nav button:hover{background:#fdeed2}
.ca-nav button[aria-current="page"]{background:#fdeed2;color:#a8690a}
.ca-nav .out{color:var(--danger);margin-top:10px}
.ca h1{margin:0;font-size:clamp(1.7rem,3vw,2.2rem);font-weight:800}
.ca-sub{color:var(--muted);margin:6px 0 0}
.ca-btn{display:inline-flex;align-items:center;gap:8px;font:inherit;font-weight:700;cursor:pointer;background:#fff;color:var(--ink);border:1px solid var(--line);border-radius:999px;padding:9px 16px}
.ca-btn:hover{border-color:var(--yellow)}
.ca-yel{background:var(--yellow);border-color:var(--yellow);color:#1b1300}
.ca-hero{background:#fff;border:1px solid var(--line);border-radius:20px;overflow:hidden;margin-bottom:18px}
.ca-hero-in{padding:22px 22px 14px;display:flex;justify-content:space-between;gap:12px;align-items:flex-start}
.ca-badge{display:inline-flex;gap:6px;align-items:center;background:#fdeed2;color:#8a5a00;border-radius:999px;padding:4px 10px;font-size:.78rem;font-weight:700;margin-bottom:10px}
.ca-stats{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;margin-bottom:18px}
.ca-card{background:#fff;border:1px solid var(--line);border-radius:18px;padding:18px;margin-bottom:14px;text-align:left;font:inherit;color:inherit}
button.ca-card{cursor:pointer;display:block;width:100%}
button.ca-card:hover{border-color:var(--yellow)}
.ca-card h3,.ca-card h2{margin:0 0 6px;font-size:1.05rem;font-weight:800}
.ca-card p{margin:0;color:var(--muted);line-height:1.5}
.ca-num{font-size:1.8rem;font-weight:800;display:block}
.ca-cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:14px}
.ca-prog{display:flex;gap:6px;list-style:none;margin:12px 0 0;padding:0}
.ca-prog li{flex:1;display:flex;flex-direction:column;align-items:center;gap:6px;font-size:.78rem;font-weight:700;color:var(--muted);text-align:center}
.ca-prog .dot{width:24px;height:24px;border-radius:50%;background:var(--line);display:grid;place-items:center;font-size:.72rem}
.ca-prog .done{color:var(--navy)}.ca-prog .done .dot{background:var(--navy);color:#fff}
.ca-prog .now{color:#8a5a00}.ca-prog .now .dot{background:var(--yellow);color:#1b1300}
.ca-top{display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;align-items:center}
.ca-top small{color:var(--muted)}
.ca-chips{display:flex;gap:8px;flex-wrap:wrap}
.ca-lines{width:100%;border-collapse:collapse;font-size:.92rem;margin:10px 0}
.ca-lines th,.ca-lines td{text-align:left;padding:7px 4px;border-bottom:1px solid var(--line)}
.ca-lines th{color:var(--muted);font-size:.8rem}
.ca-form{display:grid;gap:12px;max-width:440px}
.ca-form label{display:grid;gap:5px;font-weight:700;font-size:.9rem}
.ca-form input{font:inherit;padding:10px 12px;border:1px solid #d9c9b0;border-radius:10px;background:#fff}
.ca-empty{background:#fff;border:1px dashed var(--line);border-radius:18px;padding:36px 20px;color:var(--muted);text-align:center}
.ca-ok{color:#1f7a4d;font-weight:700}
.ca-dev{margin-top:24px;padding-top:16px;border-top:1px dashed var(--line);display:flex;gap:10px;align-items:center;flex-wrap:wrap;color:var(--muted);font-size:.85rem}
@media(max-width:820px){.ca{grid-template-columns:1fr;gap:24px;padding:32px 16px 60px}.ca-nav{grid-auto-flow:column;grid-auto-columns:max-content;overflow-x:auto}.ca-stats{grid-template-columns:1fr}}
`;

const fmtDate = (d) => new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });

export function OrderProgress({ status }) {
  const cur = STATUS_STEPS.indexOf(status);
  const all = cur === STATUS_STEPS.length - 1;
  return (
    <ol className="ca-prog" aria-label="Order progress">
      {STATUS_STEPS.map((s, i) => {
        const done = i < cur || all;
        return (
          <li key={s} className={done ? "done" : i === cur ? "now" : ""} aria-current={i === cur && !all ? "step" : undefined}>
            <span className="dot">{done ? <Check size={12} aria-hidden="true" /> : i + 1}</span>
            {s}
          </li>
        );
      })}
    </ol>
  );
}

function OrdersPanel({ orders, go }) {
  if (!orders.length) return <div className="ca-empty">No orders yet. Pick something fresh from the menu.</div>;
  return orders.map((o) => (
    <div className="ca-card" key={o.id}>
      <div className="ca-top">
        <div><h3>Order {o.id}</h3><small>{fmtDate(o.createdAt)}{o.isDemo ? " · Demo" : ""}</small></div>
        <b>{money(o.total)}</b>
      </div>
      <p style={{ marginTop: 8 }}>{o.items.map((i) => `${i.qty} × ${i.name}`).join(", ")}</p>
      {o.couponCode && <p className="ca-ok">Coupon {o.couponCode}: you saved {money(o.discount)}</p>}
      <OrderProgress status={o.status} />
      <div style={{ marginTop: 14 }}>
        <button type="button" className="ca-btn ca-yel" onClick={() => go("/track-order")}>Track order</button>
      </div>
    </div>
  ));
}

function AddressesPanel({ bump }) {
  const list = getAddresses();
  const [f, setF] = useState({ label: "", line: "", city: "Mangaluru", pincode: "" });
  const [err, setErr] = useState("");
  const add = (e) => {
    e.preventDefault();
    if (!f.label.trim() || !f.line.trim() || !/^\d{6}$/.test(f.pincode)) {
      return setErr("Enter a label, an address line and a 6-digit pincode.");
    }
    saveAddresses([...list, { id: "a" + Date.now(), ...f, state: "Karnataka", isDefault: list.length === 0 }]);
    setF({ label: "", line: "", city: "Mangaluru", pincode: "" }); setErr(""); bump();
  };
  const makeDefault = (id) => { saveAddresses(list.map((a) => ({ ...a, isDefault: a.id === id }))); bump(); };
  const del = (id) => {
    const next = list.filter((a) => a.id !== id);
    if (next.length && !next.some((a) => a.isDefault)) next[0].isDefault = true;
    saveAddresses(next); bump();
  };
  return (
    <>
      {list.length === 0 && <div className="ca-empty" style={{ marginBottom: 14 }}>No saved addresses yet.</div>}
      {list.map((a) => (
        <div className="ca-card" key={a.id}>
          <div className="ca-top">
            <h3>{a.label}{a.isDefault ? " · Default" : ""}{a.isDemo ? " · Demo" : ""}</h3>
            <div className="ca-chips">
              {!a.isDefault && <button type="button" className="ca-btn" onClick={() => makeDefault(a.id)}>Make default</button>}
              <button type="button" className="ca-btn" onClick={() => del(a.id)}>Delete</button>
            </div>
          </div>
          <p>{a.line}, {a.city}, {a.state} {a.pincode}</p>
        </div>
      ))}
      <form className="ca-card ca-form" onSubmit={add} noValidate>
        <h2>Add an address</h2>
        <label>Label<input value={f.label} onChange={(e) => setF({ ...f, label: e.target.value })} placeholder="Home" /></label>
        <label>Address<input value={f.line} onChange={(e) => setF({ ...f, line: e.target.value })} placeholder="Flat, street, area" /></label>
        <label>City<input value={f.city} onChange={(e) => setF({ ...f, city: e.target.value })} /></label>
        <label>Pincode<input value={f.pincode} inputMode="numeric" maxLength={6} onChange={(e) => setF({ ...f, pincode: e.target.value })} /></label>
        {err && <div style={{ color: "#b3261e" }} role="alert">{err}</div>}
        <div><button type="submit" className="ca-btn ca-yel">Save address</button></div>
      </form>
    </>
  );
}

function InvoicesPanel() {
  const list = getInvoices();
  const [open, setOpen] = useState("");
  if (!list.length) return <div className="ca-empty">Invoices appear here once an order is delivered.</div>;
  return list.map(({ number, date, order: o }) => (
    <div className="ca-card" key={number}>
      <div className="ca-top">
        <div><h3>{number}</h3><small>{fmtDate(date)}</small></div>
        <div className="ca-chips">
          <b>{money(o.total)}</b>
          <button type="button" className="ca-btn" onClick={() => setOpen(open === number ? "" : number)}>
            {open === number ? "Hide" : "View"}
          </button>
        </div>
      </div>
      {open === number && (
        <>
          <table className="ca-lines">
            <thead><tr><th>Item</th><th>Qty</th><th>Price</th><th>Amount</th></tr></thead>
            <tbody>
              {o.items.map((i) => (
                <tr key={i.id}><td>{i.name}</td><td>{i.qty}</td><td>{money(i.unitPrice)}</td><td>{money(i.unitPrice * i.qty)}</td></tr>
              ))}
            </tbody>
          </table>
          <p>Subtotal: {money(o.subtotal)}</p>
          {o.discount > 0 && <p className="ca-ok">Coupon discount ({o.couponCode}): -{money(o.discount)}</p>}
          <p><b>Total: {money(o.total)}</b></p>
          <p style={{ fontSize: ".85rem", marginTop: 6 }}>Tax calculation pending business GST rules.</p>
          <div style={{ marginTop: 10 }}>
            <button type="button" className="ca-btn" onClick={() => window.print()}>Print invoice</button>
          </div>
        </>
      )}
    </div>
  ));
}

function ProfilePanel({ user }) {
  const [p, setP] = useState(getProfile(user));
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const save = (e) => {
    e.preventDefault();
    if (!p.name.trim()) return setErr("Enter your name.");
    if (p.phone && !/^[+\d][\d\s-]{7,}$/.test(p.phone)) return setErr("Enter a valid phone number.");
    saveProfile(p); setErr(""); setMsg("Profile saved");
  };
  return (
    <form className="ca-card ca-form" onSubmit={save} noValidate>
      <label>Name<input value={p.name} onChange={(e) => { setP({ ...p, name: e.target.value }); setMsg(""); }} /></label>
      <label>Email<input value={p.email} readOnly /></label>
      <label>Contact phone<input value={p.phone} onChange={(e) => { setP({ ...p, phone: e.target.value }); setMsg(""); }} placeholder="+91 90000 00000" /></label>
      {err && <div style={{ color: "#b3261e" }} role="alert">{err}</div>}
      {msg && <div className="ca-ok" role="status">{msg}</div>}
      <div><button type="submit" className="ca-btn ca-yel">Save changes</button></div>
    </form>
  );
}

export default function CustomerAccount({
  user = { name: "swasthi", email: "swasthis88@gmail.com" },
  onSignOut = () => {},
  onNavigate = (p) => window.location.assign(p),
  wishlistCount = 0,
  panels = {},
}) {
  const initial = new URLSearchParams(window.location.search).get("tab");
  const [tab, setTab] = useState(NAV.some((n) => n.id === initial) ? initial : "overview");
  const [, setRev] = useState(0);
  const [devMsg, setDevMsg] = useState("");
  const bump = () => setRev((r) => r + 1);

  const orders = getOrders();
  const addresses = getAddresses();
  const profile = getProfile(user);
  const name = profile.name || user.name;
  const active = orders.filter((o) => o.status !== "Delivered");
  const hour = new Date().getHours();
  const greet = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const seen = new Map();
  orders.flatMap((o) => o.items).forEach((i) => { if (!seen.has(i.id)) seen.set(i.id, i); });
  const again = [...seen.values()].slice(0, 3);
  const current = NAV.find((n) => n.id === tab);

  const reorder = (i) => {
    const p = getCatalog().find((x) => x.id === i.id) || { id: i.id, name: i.name, price: i.unitPrice, image: i.image };
    addToCart(p); onNavigate("/cart");
  };

  return (
    <main className="ca">
      <style>{css}</style>
      <aside>
        <div className="ca-side-label">Customer account</div>
        <div className="ca-side-name">{name}</div>
        <nav className="ca-nav" aria-label="Account sections">
          {NAV.map(({ id, label, icon: Icon }) => (
            <button key={id} type="button" onClick={() => setTab(id)} aria-current={tab === id ? "page" : undefined}>
              <Icon size={18} aria-hidden="true" /> {label}
            </button>
          ))}
          <button type="button" className="out" onClick={onSignOut}><LogOut size={18} aria-hidden="true" /> Sign Out</button>
        </nav>
      </aside>

      <section>
        {tab === "overview" ? (
          <>
            <div className="ca-hero">
              <div className="ca-hero-in">
                <div>
                  <span className="ca-badge"><MapPinned size={14} aria-hidden="true" /> Delivering in Mangaluru</span>
                  <h1>{greet}, {name}</h1>
                  <p className="ca-sub">{user.email}</p>
                </div>
                <button type="button" className="ca-btn" onClick={onSignOut}><LogOut size={16} aria-hidden="true" /> Sign Out</button>
              </div>
              <svg viewBox="0 0 400 22" width="100%" height="22" preserveAspectRatio="none" aria-hidden="true" style={{ display: "block" }}>
                <path d="M0 12 C60 0 110 22 180 11 C250 0 320 22 400 8 L400 22 L0 22 Z" fill="#f6a81c" />
              </svg>
            </div>

            <div className="ca-stats">
              <button type="button" className="ca-card" onClick={() => setTab("orders")}><span className="ca-num">{active.length}</span>Active orders</button>
              <button type="button" className="ca-card" onClick={() => setTab("addresses")}><span className="ca-num">{addresses.length}</span>Saved addresses</button>
              <button type="button" className="ca-card" onClick={() => setTab("wishlist")}><span className="ca-num">{wishlistCount}</span>Wishlist items</button>
            </div>

            {active[0] ? (
              <div className="ca-card">
                <div className="ca-top">
                  <h2>Order {active[0].id} in progress</h2>
                  <button type="button" className="ca-btn ca-yel" onClick={() => onNavigate("/track-order")}>Track order</button>
                </div>
                <OrderProgress status={active[0].status} />
              </div>
            ) : (
              <div className="ca-card">
                <div className="ca-top">
                  <p>No active orders. Pick something fresh from the menu.</p>
                  <button type="button" className="ca-btn ca-yel" onClick={() => onNavigate("/menu")}>Order now</button>
                </div>
              </div>
            )}

            {again.length > 0 && (
              <div className="ca-card">
                <h2>Order again</h2>
                <div className="ca-chips">
                  {again.map((i) => (
                    <button key={i.id} type="button" className="ca-btn" onClick={() => reorder(i)}>{i.name} · Reorder</button>
                  ))}
                </div>
              </div>
            )}

            <div className="ca-cards">
              <button type="button" className="ca-card" onClick={() => setTab("orders")}><Package size={24} aria-hidden="true" /><h3>Order History</h3><p>Track active orders, inspect snapshots, and reorder.</p></button>
              <button type="button" className="ca-card" onClick={() => setTab("addresses")}><MapPin size={24} aria-hidden="true" /><h3>Saved Addresses</h3><p>Manage Mangaluru delivery addresses and default pick.</p></button>
              <button type="button" className="ca-card" onClick={() => setTab("profile")}><User size={24} aria-hidden="true" /><h3>Profile Details</h3><p>Update your name and contact phone.</p></button>
            </div>

            {import.meta.env.DEV && (
              <div className="ca-dev">
                <span>Development only:</span>
                <button type="button" className="ca-btn" onClick={() => { setDevMsg(seedDemo(user)); bump(); }}>Load demo data</button>
                <button type="button" className="ca-btn" onClick={() => { setDevMsg(removeDemo()); bump(); }}>Remove demo data</button>
                {devMsg && <span role="status">{devMsg}</span>}
              </div>
            )}
          </>
        ) : (
          <>
            <h1 style={{ marginBottom: 22 }}>{current.label}</h1>
            {tab === "orders" && <OrdersPanel orders={orders} go={onNavigate} />}
            {tab === "addresses" && <AddressesPanel bump={bump} />}
            {tab === "invoices" && <InvoicesPanel />}
            {tab === "profile" && <ProfilePanel user={user} />}
            {tab === "wishlist" && (panels.wishlist || <div className="ca-empty">Your wishlist page goes here. Pass it with the <code>panels</code> prop.</div>)}
          </>
        )}
      </section>
    </main>
  );
}