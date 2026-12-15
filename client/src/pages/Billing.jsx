// The billing counter: pick products on the left, cart + totals on the right.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Banknote, CreditCard, Minus, Plus, Search, ShoppingCart, Smartphone, Trash2, X } from 'lucide-react';
import { api } from '../api';
import { inr } from '../config';
import Receipt from '../components/Receipt';

const r2 = (n) => Math.round(n * 100) / 100;
const MODES = [
  { id: 'UPI', icon: Smartphone },
  { id: 'Cash', icon: Banknote },
  { id: 'Card', icon: CreditCard },
];

export default function Billing() {
  const [products, setProducts] = useState([]);
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('All');
  const [cart, setCart] = useState([]); // [{ product, qty }]
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [discount, setDiscount] = useState('');
  const [paymentMode, setPaymentMode] = useState('UPI');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [bill, setBill] = useState(null);
  const searchRef = useRef();

  const load = () => api('/products').then(setProducts);
  useEffect(() => { load(); searchRef.current?.focus(); }, []);

  const categories = ['All', ...new Set(products.map((p) => p.category))];
  const visible = products.filter(
    (p) => (cat === 'All' || p.category === cat) &&
      (!q || p.name.toLowerCase().includes(q.toLowerCase()) || p.barcode.includes(q))
  );

  const qtyInCart = (id) => cart.find((c) => c.product._id === id)?.qty || 0;

  const add = (p) => {
    setError('');
    if (qtyInCart(p._id) >= p.stock) return setError(`Only ${p.stock} ${p.name} in stock`);
    setCart((c) => (c.some((x) => x.product._id === p._id)
      ? c.map((x) => (x.product._id === p._id ? { ...x, qty: x.qty + 1 } : x))
      : [...c, { product: p, qty: 1 }]));
  };
  const changeQty = (id, delta) =>
    setCart((c) => c.map((x) => (x.product._id === id ? { ...x, qty: Math.min(x.qty + delta, x.product.stock) } : x)).filter((x) => x.qty > 0));
  const remove = (id) => setCart((c) => c.filter((x) => x.product._id !== id));

  // Barcode scanners type the code and press Enter -> add the exact match
  const onSearchKey = (e) => {
    if (e.key !== 'Enter') return;
    const exact = products.find((p) => p.barcode === q.trim()) || (visible.length === 1 ? visible[0] : null);
    if (exact) { add(exact); setQ(''); }
  };

  // Live preview of totals (the server calculates the final, trusted numbers)
  const t = useMemo(() => {
    const subtotal = r2(cart.reduce((s, x) => s + x.product.price * x.qty, 0));
    const disc = Math.min(Math.max(Number(discount) || 0, 0), subtotal);
    const total = r2(subtotal - disc);
    const f = subtotal ? total / subtotal : 0;
    const taxable = r2(cart.reduce((s, x) => s + (x.product.price * x.qty * f * 100) / (100 + x.product.gstRate), 0));
    const gst = r2(total - taxable);
    return { subtotal, disc, total, taxable, cgst: r2(gst / 2), sgst: r2(gst - r2(gst / 2)), items: cart.reduce((s, x) => s + x.qty, 0) };
  }, [cart, discount]);

  const checkout = async () => {
    setBusy(true);
    setError('');
    try {
      const saved = await api('/bills', {
        method: 'POST',
        body: {
          items: cart.map((x) => ({ productId: x.product._id, qty: x.qty })),
          discount: t.disc, paymentMode, customerName, customerPhone,
        },
      });
      setBill(saved);
      setCart([]); setCustomerName(''); setCustomerPhone(''); setDiscount('');
      load(); // refresh stock numbers
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="pos">
      <section className="pos-left">
        <div className="card pos-search">
          <div className="input-icon big"><Search size={18} />
            <input ref={searchRef} value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={onSearchKey} placeholder="Search product or scan barcode, then press Enter" />
            {q && <button className="icon-btn" onClick={() => setQ('')}><X size={16} /></button>}
          </div>
          <div className="chips">
            {categories.map((c) => (
              <button key={c} className={'chip' + (c === cat ? ' on' : '')} onClick={() => setCat(c)}>{c}</button>
            ))}
          </div>
        </div>
        <div className="product-grid">
          {visible.map((p) => {
            const inCart = qtyInCart(p._id);
            const out = p.stock === 0;
            const low = !out && p.stock <= p.lowStockLimit;
            return (
              <button key={p._id} className={'product' + (out ? ' out' : '') + (inCart ? ' in' : '')} disabled={out} onClick={() => add(p)}>
                <div className="between">
                  <span className="cat">{p.category}</span>
                  <span className={'stock' + (out ? ' danger' : low ? ' warn' : '')}>{out ? 'Out of stock' : `${p.stock} left`}</span>
                </div>
                <strong>{p.name}</strong>
                <span className="muted small">{p.unit} · {p.barcode}</span>
                <div className="between end">
                  <span className="price">{inr(p.price)}</span>
                  {inCart ? <span className="badge">×{inCart}</span> : <span className="add"><Plus size={16} /></span>}
                </div>
              </button>
            );
          })}
          {visible.length === 0 && <p className="muted">No products match “{q}”.</p>}
        </div>
      </section>

      <aside className="card cart">
        <div className="card-head">
          <div><h3><ShoppingCart size={18} /> Current bill</h3><p className="muted small">{t.items} item(s)</p></div>
          {cart.length > 0 && <button className="link danger" onClick={() => setCart([])}>Clear</button>}
        </div>
        <div className="row gap">
          <input placeholder="Customer name (optional)" value={customerName} onChange={(e) => setCustomerName(e.target.value)} />
          <input placeholder="Mobile no." value={customerPhone} onChange={(e) => setCustomerPhone(e.target.value.replace(/[^\d+]/g, ''))} maxLength={13} />
        </div>
        <div className="cart-items">
          {cart.length === 0 && (
            <div className="empty"><ShoppingCart size={34} /><p>Tap a product to start the bill</p></div>
          )}
          {cart.map(({ product: p, qty }) => (
            <div className="cart-item" key={p._id}>
              <div className="grow">
                <strong>{p.name}</strong>
                <span className="muted small">{inr(p.price)} · GST {p.gstRate}%</span>
              </div>
              <div className="qty">
                <button onClick={() => changeQty(p._id, -1)}><Minus size={14} /></button>
                <span>{qty}</span>
                <button onClick={() => changeQty(p._id, 1)}><Plus size={14} /></button>
              </div>
              <strong className="line">{inr(p.price * qty)}</strong>
              <button className="icon-btn" onClick={() => remove(p._id)}><Trash2 size={15} /></button>
            </div>
          ))}
        </div>
        <div className="totals">
          <div><span>Subtotal</span><span>{inr(t.subtotal)}</span></div>
          <div><span>Discount (₹)</span><input className="mini" type="number" min="0" value={discount} onChange={(e) => setDiscount(e.target.value)} placeholder="0" /></div>
          <div className="muted"><span>CGST</span><span>{inr(t.cgst)}</span></div>
          <div className="muted"><span>SGST</span><span>{inr(t.sgst)}</span></div>
          <div className="grand"><span>Total payable</span><span>{inr(t.total)}</span></div>
        </div>
        <div className="paymodes">
          {MODES.map(({ id, icon: Icon }) => (
            <button key={id} className={'paymode' + (paymentMode === id ? ' on' : '')} onClick={() => setPaymentMode(id)}><Icon size={16} />{id}</button>
          ))}
        </div>
        {error && <div className="alert">{error}</div>}
        <button className="btn full saffron big" disabled={!cart.length || busy} onClick={checkout}>
          {busy ? 'Generating…' : `Generate bill · ${inr(t.total)}`}
        </button>
      </aside>

      {bill && <Receipt bill={bill} onClose={() => { setBill(null); searchRef.current?.focus(); }} />}
    </div>
  );
}
