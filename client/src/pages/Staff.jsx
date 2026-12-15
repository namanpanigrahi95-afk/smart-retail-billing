import { useEffect, useState } from 'react';
import { CheckCircle2, ShieldAlert, UserPlus } from 'lucide-react';
import { api } from '../api';
import { useAuth } from '../AuthContext';
import Modal from '../components/Modal';

export default function Staff() {
  const { user: me } = useAuth();
  const [users, setUsers] = useState([]);
  const [logs, setLogs] = useState([]);
  const [tab, setTab] = useState('staff');
  const [form, setForm] = useState(null);
  const [error, setError] = useState('');

  const load = () => { api('/users').then(setUsers); api('/logs').then(setLogs); };
  useEffect(load, []);

  const toggle = async (u) => { await api(`/users/${u._id}`, { method: 'PATCH', body: { active: !u.active } }); load(); };
  const create = async (e) => {
    e.preventDefault();
    setError('');
    try { await api('/users', { method: 'POST', body: form }); setForm(null); load(); } catch (err) { setError(err.message); }
  };
  const failed = logs.filter((l) => !l.success).length;

  return (
    <>
      <div className="page-head">
        <div><h1>Staff & Security</h1><p className="muted">Manage who can use the counter and review every login</p></div>
        <button className="btn" onClick={() => { setError(''); setForm({ name: '', email: '', password: '', role: 'cashier' }); }}><UserPlus size={16} /> Add staff</button>
      </div>

      <div className="stats three">
        <div className="stat em"><span className="stat-label">Active staff</span><strong className="stat-value">{users.filter((u) => u.active).length}</strong><span className="stat-hint">{users.length} accounts total</span></div>
        <div className="stat sky"><span className="stat-label">Successful logins</span><strong className="stat-value">{logs.length - failed}</strong><span className="stat-hint">last 100 attempts</span></div>
        <div className="stat saffron"><span className="stat-label">Failed attempts</span><strong className="stat-value">{failed}</strong><span className="stat-hint">wrong password / disabled</span></div>
      </div>

      <div className="tabs">
        <button className={tab === 'staff' ? 'on' : ''} onClick={() => setTab('staff')}>Staff accounts</button>
        <button className={tab === 'logs' ? 'on' : ''} onClick={() => setTab('logs')}>Login activity</button>
      </div>

      {tab === 'staff' ? (
        <div className="card table-card">
          <table className="table">
            <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Status</th><th>Joined</th><th></th></tr></thead>
            <tbody>
              {users.map((u) => (
                <tr key={u._id}>
                  <td><strong>{u.name}</strong></td>
                  <td>{u.email}</td>
                  <td><span className={'role ' + u.role}>{u.role}</span></td>
                  <td><span className={'status ' + (u.active ? 'ok' : 'danger')}>{u.active ? 'Active' : 'Disabled'}</span></td>
                  <td>{new Date(u.createdAt).toLocaleDateString('en-IN')}</td>
                  <td className="actions">
                    {u._id === me._id ? <span className="muted small">You</span> : (
                      <button className={'btn sm ' + (u.active ? 'ghost' : '')} onClick={() => toggle(u)}>{u.active ? 'Disable' : 'Enable'}</button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="card table-card">
          <table className="table">
            <thead><tr><th>Time</th><th>Email</th><th>Result</th><th>IP address</th><th>Device</th></tr></thead>
            <tbody>
              {logs.map((l) => (
                <tr key={l._id}>
                  <td>{new Date(l.createdAt).toLocaleString('en-IN')}</td>
                  <td>{l.email}</td>
                  <td>{l.success
                    ? <span className="status ok"><CheckCircle2 size={13} /> Success</span>
                    : <span className="status danger"><ShieldAlert size={13} /> {l.reason}</span>}</td>
                  <td className="mono">{l.ip}</td>
                  <td className="small muted ua">{l.userAgent}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {form && (
        <Modal title="Add staff member" onClose={() => setForm(null)}>
          <form className="form-grid" onSubmit={create}>
            <label className="span-2">Full name<input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
            <label className="span-2">Email<input required type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></label>
            <label>Password<input required minLength={6} type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} /></label>
            <label>Role
              <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}><option value="cashier">Cashier</option><option value="admin">Admin</option></select>
            </label>
            {error && <div className="alert span-2">{error}</div>}
            <div className="modal-actions span-2">
              <button type="button" className="btn ghost" onClick={() => setForm(null)}>Cancel</button>
              <button className="btn">Create account</button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}
