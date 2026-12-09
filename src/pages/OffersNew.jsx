import { useEffect, useRef, useState } from "react";
import { Copy, Check, Ticket } from "lucide-react";
import { getCoupons, loadCoupons, describe, copyText, money } from "../lib/coupons";

const css = `
.of{--cream:#fff8ee;--ink:#1b2a3a;--muted:#6b7785;--line:#eadfce;--yellow:#f6a81c;--yd:#d98f0b;--navy:#12365c;
max-width:1120px;margin:0 auto;padding:48px 24px 80px;background:var(--cream);color:var(--ink);font-family:"Nunito Sans",system-ui,sans-serif}
.of *{box-sizing:border-box}
.of h1{font-size:clamp(1.8rem,3vw,2.3rem);font-weight:800;margin:0 0 6px}
.of-sub{color:var(--muted);margin:0 0 28px}
.of-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(290px,1fr));gap:18px}
.of-card{background:#fff;border:1px solid var(--line);border-radius:18px;padding:20px;display:grid;gap:10px;align-content:start}
.of-code{font-family:ui-monospace,Consolas,monospace;font-size:1.25rem;font-weight:700;letter-spacing:.06em;border:2px dashed var(--yellow);border-radius:12px;padding:10px 14px;background:#fffaf0;user-select:all}
.of-card h2{margin:0;font-size:1.05rem;font-weight:800}
.of-card p{margin:0;color:var(--muted);font-size:.92rem;line-height:1.5}
.of-big{color:var(--navy);font-weight:800}
.of-row{display:flex;gap:10px;flex-wrap:wrap;margin-top:4px}
.of-btn{font:inherit;font-weight:700;cursor:pointer;display:inline-flex;align-items:center;gap:6px;border:1px solid var(--line);background:#fff;color:var(--ink);border-radius:999px;padding:9px 16px}
.of-btn:hover{border-color:var(--yellow)}
.of-yel{background:var(--yellow);border-color:var(--yellow);color:#1b1300}
.of-yel:hover{background:var(--yd);border-color:var(--yd)}
.of-btn:focus-visible{outline:3px solid var(--yellow);outline-offset:2px}
.of-empty{background:#fff;border:1px dashed var(--line);border-radius:18px;padding:40px 20px;text-align:center;color:var(--muted)}
.of-error{background:#fdecea;border:1px solid #f3b8b2;border-radius:12px;padding:14px 16px;color:#8c1d18;margin-bottom:18px}
`;

export default function Offers({ onNavigate = (p) => window.location.assign(p) }) {
  const [status, setStatus] = useState("loading");
  const [copied, setCopied] = useState("");
  const refs = useRef({});

  useEffect(() => {
    let alive = true;
    loadCoupons().then((ok) => {
      if (alive) setStatus(ok ? "ready" : "error");
    });
    return () => {
      alive = false;
    };
  }, []);

  const coupons = status === "ready" ? getCoupons() : [];

  const copy = async (code) => {
    const ok = await copyText(code, refs.current[code]);
    setCopied(ok ? code : "");
    if (ok) setTimeout(() => setCopied(""), 2000);
  };

  const handleUseInCart = (code) => {
    localStorage.setItem("fr_applied_coupon", JSON.stringify(code));
    onNavigate("/cart");
  };

  return (
    <main className="of">
      <style>{css}</style>
      <h1>Offers</h1>
      <p className="of-sub"></p>

      {status === "loading" && <div className="of-empty">Loading offers…</div>}

      {status === "error" && (
        <div className="of-error" role="alert">
          Offers could not be loaded. Refresh the page to try again. If it keeps happening, open the
          browser console (F12) for details.
        </div>
      )}

      {status === "ready" && coupons.length === 0 && (
        <div className="of-empty">No offers available right now. Check back soon.</div>
      )}

      {status === "ready" && coupons.length > 0 && (
        <div className="of-grid">
          {coupons.map((c) => (
            <article className="of-card" key={c.code}>
              <div className="of-code" ref={(el) => (refs.current[c.code] = el)}>
                {c.code}
              </div>
              <h2>{c.title || "Freshora offer"}</h2>
              <p className="of-big">
                <Ticket size={15} aria-hidden="true" style={{ verticalAlign: "-2px" }} /> {describe(c)}
              </p>
              {c.minOrder > 0 && <p>Minimum order {money(c.minOrder)}</p>}
              {c.expiresAt && (
                <p>
                  Valid until{" "}
                  {new Date(c.expiresAt).toLocaleDateString("en-IN", {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                  })}
                </p>
              )}
              <div className="of-row">
                <button type="button" className="of-btn of-yel" onClick={() => copy(c.code)}>
                  {copied === c.code ? (
                    <Check size={16} aria-hidden="true" />
                  ) : (
                    <Copy size={16} aria-hidden="true" />
                  )}
                  {copied === c.code ? "Copied" : "Copy code"}
                </button>
                <button type="button" className="of-btn" onClick={() => handleUseInCart(c.code)}>
                  Use in cart
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      <div aria-live="polite" style={{ position: "absolute", left: -9999 }}>
        {copied ? `${copied} copied` : ""}
      </div>
    </main>
  );
}