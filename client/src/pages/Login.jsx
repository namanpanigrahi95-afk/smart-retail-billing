import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Lock, Mail, ShieldCheck, Sparkles, Zap } from 'lucide-react';
import { useAuth } from '../AuthContext';

// Demo accounts so anyone reviewing the app can try both roles
const DEMO = {
  admin: { email: 'admin@billora.in', password: 'admin123' },
  cashier: { email: 'cashier@billora.in', password: 'cashier123' },
};

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const user = await login(email, password);
      navigate(user.role === 'admin' ? '/dashboard' : '/billing');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="login">
      <section className="login-hero">
        <div className="brand big">
          <img src={import.meta.env.BASE_URL + 'logo.svg'} alt="" />
          <div><strong>Billora</strong><span>Smart Retail Billing</span></div>
        </div>
        <h1>Billing that keeps up with your <em>busiest</em> hour.</h1>
        <p>GST-ready bills in seconds, live stock tracking, and an AI advisor that tells you what to restock.</p>
        <ul>
          <li><Zap size={18} /> Fast counter with barcode search</li>
          <li><ShieldCheck size={18} /> CGST/SGST split, UPI QR & WhatsApp bills</li>
          <li><Sparkles size={18} /> Gemini-powered sales insights</li>
        </ul>
      </section>
      <section className="login-panel">
        <form className="login-card" onSubmit={submit}>
          <h2>Welcome back 👋</h2>
          <p className="muted">Sign in to open your store counter</p>
          <div className="demo-row">
            {Object.entries(DEMO).map(([role, c]) => (
              <button type="button" key={role} className="chip" onClick={() => { setEmail(c.email); setPassword(c.password); }}>
                Try as {role}
              </button>
            ))}
          </div>
          <label>Email</label>
          <div className="input-icon"><Mail size={16} /><input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@store.in" required /></div>
          <label>Password</label>
          <div className="input-icon"><Lock size={16} /><input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" required /></div>
          {error && <div className="alert">{error}</div>}
          <button className="btn full" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
          <p className="small muted center">Use the demo buttons above and try a sale. Nothing here touches real money.</p>
        </form>
      </section>
    </div>
  );
}
