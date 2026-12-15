import { useEffect, useState } from 'react';
import { Search } from 'lucide-react';
import { api } from '../api';
import { inr } from '../config';
import Receipt from '../components/Receipt';

export default function Sales() {
  const [bills, setBills] = useState([]);
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(null);

  useEffect(() => {
    const id = setTimeout(() => api('/bills?q=' + encodeURIComponent(q)).then(setBills), 250); // wait for typing to pause
    return () => clearTimeout(id);
  }, [q]);

  const total = bills.reduce((s, b) => s + b.total, 0);

  return (
    <>
      <div className="page-head">
        <div><h1>Sales history</h1><p className="muted">{bills.length} bills · {inr(total)}</p></div>
        <div className="input-icon search-sm"><Search size={16} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Bill no, customer or phone" /></div>
      </div>
      <div className="card table-card">
        <table className="table">
          <thead><tr><th>Bill no</th><th>Date & time</th><th>Customer</th><th>Items</th><th>Payment</th><th>Cashier</th><th className="num">Total</th></tr></thead>
          <tbody>
            {bills.map((b) => (
              <tr key={b._id} className="clickable" onClick={() => setOpen(b)}>
                <td><span className="mono">{b.billNo}</span></td>
                <td>{new Date(b.createdAt).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</td>
                <td>{b.customerName || <span className="muted">Walk-in</span>}{b.customerPhone && <div className="muted small">{b.customerPhone}</div>}</td>
                <td>{b.items.reduce((s, i) => s + i.qty, 0)}</td>
                <td><span className={'tag ' + b.paymentMode.toLowerCase()}>{b.paymentMode}</span></td>
                <td>{b.cashierName}</td>
                <td className="num"><strong>{inr(b.total)}</strong></td>
              </tr>
            ))}
          </tbody>
        </table>
        {bills.length === 0 && <p className="muted pad">No bills found.</p>}
      </div>
      {open && <Receipt bill={open} onClose={() => setOpen(null)} />}
    </>
  );
}
