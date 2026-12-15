// Page routing: which URL shows which page, and who is allowed to see it.
import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './AuthContext';
import Layout from './components/Layout';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Billing from './pages/Billing';
import Inventory from './pages/Inventory';
import Sales from './pages/Sales';
import Insights from './pages/Insights';
import Staff from './pages/Staff';

function Protected({ children, adminOnly }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="center-screen"><div className="spinner" /></div>;
  if (!user) return <Navigate to="/login" replace />;
  if (adminOnly && user.role !== 'admin') return <Navigate to="/billing" replace />;
  return children;
}

export default function App() {
  const { user } = useAuth();
  const home = user?.role === 'admin' ? '/dashboard' : '/billing';
  return (
    <Routes>
      <Route path="/login" element={user ? <Navigate to={home} replace /> : <Login />} />
      <Route element={<Protected><Layout /></Protected>}>
        <Route path="/dashboard" element={<Protected adminOnly><Dashboard /></Protected>} />
        <Route path="/billing" element={<Billing />} />
        <Route path="/inventory" element={<Protected adminOnly><Inventory /></Protected>} />
        <Route path="/sales" element={<Sales />} />
        <Route path="/insights" element={<Protected adminOnly><Insights /></Protected>} />
        <Route path="/staff" element={<Protected adminOnly><Staff /></Protected>} />
      </Route>
      <Route path="*" element={<Navigate to={user ? home : '/login'} replace />} />
    </Routes>
  );
}
