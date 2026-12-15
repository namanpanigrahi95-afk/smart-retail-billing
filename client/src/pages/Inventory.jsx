import { useEffect, useState } from 'react';
import { Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { api } from '../api';
import { inr } from '../config';
import Modal from '../components/Modal';

const EMPTY = { name: '', barcode: '', category: '', unit: 'pc', costPrice: '', price: '', gstRate: 5, stock: '', lowStockLimit: 10 };

function status(p) {
  if (p.stock === 0) return ['Out of stock', 'danger'];
  if (p.stock <= p.lowStockLimit) return ['Low stock', 'warn'];
  return ['In stock', 'ok'];
}

export default function Inventory() {
  const [products, setProducts] = useState([]);
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('All');
  const [editing, setEditing] = useState(null); // product being added/edited
  const [error, setError] = useState('');

  const load = () => api('/products').then(setProducts);
  useEffect(() => { load(); }, []);

  const categories = ['All', ...new Set(products.map((p) => p.category))];
  const rows = products.filter((p) => (cat === 'All' || p.category === cat) &&
    (!q || p.name.toLowerCase().includes(q.toLowerCase()) || p.barcode.includes(q)));
  const stockValue = products.reduce((s, p) => s + p.costPrice * p.stock, 0);

  const save = async (e) => {
    e.preventDefault();
    setError('');
    const body = { ...editing };
    ['costPrice', 'price', 'gstRate', 'stock', 'lowStockLimit'].forEach((k) => (body[k] = Number(body[k])));
    try {
      if (editing._id) await api(`/products/${editing._id}`, { method: 'PUT', body });
      else await api('/products', { method: 'POST', body });
      setEditing(null);
      load();
    } catch (err) {
      setError(err.message);
    }
  };

  const del = async (p) => {
    if (!confirm(`Delete ${p.name}?`)) return;
    await api(`/products/${p._id}`, { method: 'DELETE' });
    load();
  };

  const field = (k) => ({ value: editing[k], onChange: (e) => setEditing({ ...editing, [k]: e.target.value }) });

  return (
    <>
      <div className="page-head">
        <div><h1>Inventory</h1><p className="muted">{products.length} products · stock value {inr(stockValue)} at cost</p></div>
        <div className="row">
          <div className="input-icon search-sm"><Search size={16} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name or barcode" /></div>
          <button className="btn" onClick={() => { setError(''); setEditing({ ...EMPTY }); }}><Plus size={16} /> Add product</button>
        </div>
      </div>
      <div className="chips mb">
        {categories.map((c) => <button key={c} className={'chip' + (c === cat ? ' on' : '')} onClick={() => setCat(c)}>{c}</button>)}
      </div>
      <div className="card table-card">
        <table className="table">
          <thead><tr><th>Product</th><th>Barcode</th><th>Category</th><th className="num">Cost</th><th className="num">Price</th><th className="num">Margin</th><th>GST</th><th className="num">Stock</th><th>Status</th><th></th></tr></thead>
          <tbody>
            {rows.map((p) => {
              const [label, tone] = status(p);
              const margin = p.price - p.costPrice;
              return (
                <tr key={p._id}>
                  <td><strong>{p.name}</strong><div className="muted small">{p.unit}</div></td>
                  <td className="mono">{p.barcode}</td>
                  <td>{p.category}</td>
                  <td className="num">{inr(p.costPrice)}</td>
                  <td className="num">{inr(p.price)}</td>
                  <td className="num">{inr(margin)} <span className="muted small">({Math.round((margin / p.price) * 100)}%)</span></td>
                  <td>{p.gstRate}%</td>
                  <td className="num"><strong>{p.stock}</strong></td>
                  <td><span className={'status ' + tone}>{label}</span></td>
                  <td className="actions">
                    <button className="icon-btn" title="Edit" onClick={() => { setError(''); setEditing({ ...p }); }}><Pencil size={15} /></button>
                    <button className="icon-btn danger" title="Delete" onClick={() => del(p)}><Trash2 size={15} /></button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {editing && (
        <Modal title={editing._id ? 'Edit product' : 'Add product'} onClose={() => setEditing(null)}>
          <form className="form-grid" onSubmit={save}>
            <label className="span-2">Product name<input required {...field('name')} /></label>
            <label>Barcode<input required {...field('barcode')} /></label>
            <label>Category<input required list="cats" {...field('category')} /></label>
            <datalist id="cats">{categories.filter((c) => c !== 'All').map((c) => <option key={c} value={c} />)}</datalist>
            <label>Unit / size<input {...field('unit')} placeholder="1 kg" /></label>
            <label>GST rate
              <select {...field('gstRate')}>{[0, 5, 12, 18, 28].map((g) => <option key={g} value={g}>{g}%</option>)}</select>
            </label>
            <label>Cost price (₹)<input required type="number" min="0" step="0.01" {...field('costPrice')} /></label>
            <label>Selling price / MRP (₹)<input required type="number" min="0" step="0.01" {...field('price')} /></label>
            <label>Stock (units)<input required type="number" min="0" {...field('stock')} /></label>
            <label>Low-stock alert at<input required type="number" min="0" {...field('lowStockLimit')} /></label>
            {error && <div className="alert span-2">{error}</div>}
            <div className="modal-actions span-2">
              <button type="button" className="btn ghost" onClick={() => setEditing(null)}>Cancel</button>
              <button className="btn">{editing._id ? 'Save changes' : 'Add product'}</button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}
