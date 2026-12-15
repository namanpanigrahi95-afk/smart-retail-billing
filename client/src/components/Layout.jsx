// The frame around every page: top navigation bar + page content.
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { BarChart3, Boxes, LogOut, ReceiptText, ScanBarcode, Sparkles, Users } from 'lucide-react';
import { useAuth } from '../AuthContext';
import { DEMO } from '../api';
import { resetDemo } from '../demo/mockServer';

const LINKS = [
  { to: '/dashboard', label: 'Overview', icon: BarChart3, admin: true },
  { to: '/billing', label: 'Billing Counter', icon: ScanBarcode },
  { to: '/inventory', label: 'Inventory', icon: Boxes, admin: true },
  { to: '/sales', label: 'Sales History', icon: ReceiptText },
  { to: '/insights', label: 'AI Insights', icon: Sparkles, admin: true },
  { to: '/staff', label: 'Staff & Security', icon: Users, admin: true },
];

export default function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const links = LINKS.filter((l) => !l.admin || user.role === 'admin');
  const initials = user.name.split(' ').map((w) => w[0]).join('').slice(0, 2);

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <img src={import.meta.env.BASE_URL + 'logo.svg'} alt="" />
          <div>
            <strong>Billora</strong>
            <span>Smart Retail Billing</span>
          </div>
        </div>
        <nav className="nav">
          {links.map(({ to, label, icon: Icon }) => (
            <NavLink key={to} to={to} className={({ isActive }) => 'nav-link' + (isActive ? ' active' : '')}>
              <Icon size={17} />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>
        <div className="userbox">
          <div className="avatar">{initials}</div>
          <div className="who">
            <strong>{user.name}</strong>
            <span className={'role ' + user.role}>{user.role}</span>
          </div>
          <button className="icon-btn" title="Log out" onClick={() => { logout(); navigate('/login'); }}>
            <LogOut size={18} />
          </button>
        </div>
      </header>
      {DEMO && (
        <div className="demo-bar">
          <span>Live demo · data is saved in your browser only.</span>
          <button onClick={async () => { await resetDemo(); window.location.reload(); }}>Reset demo data</button>
        </div>
      )}
      <main className="page">
        <Outlet />
      </main>
    </div>
  );
}
