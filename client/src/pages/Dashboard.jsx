import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Area, AreaChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { AlertTriangle, IndianRupee, PackageX, ReceiptText, RefreshCw, ScanBarcode, TrendingUp, Wallet } from 'lucide-react';
import { api } from '../api';
import { inr, inr0 } from '../config';

const PAY_COLORS = { UPI: '#059669', Cash: '#f59e0b', Card: '#0ea5e9' };

function Stat({ icon: Icon, label, value, hint, tone = 'em' }) {
  return (
    <div className={'stat ' + tone}>
      <div className="stat-icon"><Icon size={20} /></div>
      <span className="stat-label">{label}</span>
      <strong className="stat-value">{value}</strong>
      {hint && <span className="stat-hint">{hint}</span>}
    </div>
  );
}

export default function Dashboard() {
  const [d, setD] = useState(null);
  const load = () => api('/dashboard').then(setD);
  useEffect(() => { load(); }, []);

  if (!d) return <div className="center-screen"><div className="spinner" /></div>;
  const hour = new Date().getHours();
  const greet = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';

  return (
    <>
      <div className="page-head">
        <div>
          <h1>{greet} ☀️</h1>
          <p className="muted">Here's how your store is doing today · {new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
        </div>
        <div className="row">
          <button className="btn ghost" onClick={load}><RefreshCw size={16} /> Refresh</button>
          <Link className="btn saffron" to="/billing"><ScanBarcode size={16} /> New bill</Link>
        </div>
      </div>

      <div className="stats">
        <Stat icon={IndianRupee} label="Today's sales" value={inr0(d.todaySales)} hint={`${d.todayBills} bills today`} />
        <Stat icon={Wallet} label="Avg. bill value" value={inr0(d.avgBill)} hint={`Est. profit ${inr0(d.todayProfit)}`} tone="sky" />
        <Stat icon={ReceiptText} label="Total bills" value={d.totalBills} hint={`${d.productCount} products listed`} tone="violet" />
        <Stat icon={AlertTriangle} label="Stock alerts" value={d.lowStock.length + d.outOfStock.length} hint={`${d.outOfStock.length} out of stock`} tone="saffron" />
      </div>

      <div className="grid-2-1">
        <div className="card">
          <div className="card-head">
            <div><h3>Sales this week</h3><p className="muted small">Daily revenue, last 7 days</p></div>
            <span className="pill"><TrendingUp size={14} /> {inr0(d.week.reduce((s, w) => s + w.sales, 0))}</span>
          </div>
          <ResponsiveContainer width="100%" height={260}>
            <AreaChart data={d.week} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
              <defs>
                <linearGradient id="g" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#059669" stopOpacity={0.35} />
                  <stop offset="100%" stopColor="#059669" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke="#eef2ef" vertical={false} />
              <XAxis dataKey="label" tickLine={false} axisLine={false} fontSize={12} />
              <YAxis tickLine={false} axisLine={false} fontSize={12} tickFormatter={(v) => '₹' + (v >= 1000 ? (v / 1000).toFixed(1) + 'k' : v)} />
              <Tooltip formatter={(v) => [inr(v), 'Sales']} contentStyle={{ borderRadius: 12, border: '1px solid #e7e5df' }} />
              <Area type="monotone" dataKey="sales" stroke="#047857" strokeWidth={2.5} fill="url(#g)" />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        <div className="card">
          <div className="card-head"><div><h3>Payment mix</h3><p className="muted small">Last 30 days</p></div></div>
          <ResponsiveContainer width="100%" height={170}>
            <PieChart>
              <Pie data={d.payments} dataKey="amount" nameKey="mode" innerRadius={48} outerRadius={75} paddingAngle={3}>
                {d.payments.map((p) => <Cell key={p.mode} fill={PAY_COLORS[p.mode]} />)}
              </Pie>
              <Tooltip formatter={(v) => inr(v)} />
            </PieChart>
          </ResponsiveContainer>
          <div className="legend">
            {d.payments.map((p) => (
              <div key={p.mode}><i style={{ background: PAY_COLORS[p.mode] }} />{p.mode}<b>{inr0(p.amount)}</b></div>
            ))}
          </div>
        </div>
      </div>

      <div className="grid-3">
        <div className="card">
          <div className="card-head"><div><h3>Best sellers</h3><p className="muted small">Top 5 by units, last 30 days</p></div></div>
          {d.topProducts.map((t, i) => {
            const max = d.topProducts[0]?.qty || 1;
            return (
              <div className="bar-row" key={t.name}>
                <span className="rank">{i + 1}</span>
                <div className="grow">
                  <div className="between"><strong>{t.name}</strong><span className="muted small">{t.qty} units</span></div>
                  <div className="bar"><div style={{ width: `${(t.qty / max) * 100}%` }} /></div>
                </div>
              </div>
            );
          })}
        </div>

        <div className="card">
          <div className="card-head"><div><h3>Stock alerts</h3><p className="muted small">Restock these soon</p></div><Link to="/inventory" className="link">Inventory →</Link></div>
          {d.outOfStock.length + d.lowStock.length === 0 && <p className="muted">All products are well stocked 🎉</p>}
          {d.outOfStock.map((p) => (
            <div className="alert-row danger" key={p._id}><PackageX size={16} /><span>{p.name}</span><b>Out of stock</b></div>
          ))}
          {d.lowStock.map((p) => (
            <div className="alert-row warn" key={p._id}><AlertTriangle size={16} /><span>{p.name}</span><b>{p.stock} left</b></div>
          ))}
        </div>

        <div className="card">
          <div className="card-head"><div><h3>Recent bills</h3><p className="muted small">Latest checkouts</p></div><Link to="/sales" className="link">All →</Link></div>
          {d.recentBills.map((b) => (
            <div className="mini-bill" key={b._id}>
              <div><strong>{b.billNo}</strong><span className="muted small">{b.customerName || 'Walk-in'} · {new Date(b.createdAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}</span></div>
              <div className="right"><strong>{inr(b.total)}</strong><span className={'tag ' + b.paymentMode.toLowerCase()}>{b.paymentMode}</span></div>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}
