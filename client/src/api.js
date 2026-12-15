// One small helper for every call to the backend.
// It adds the login token and turns errors into readable messages.
import { mockApi } from './demo/mockServer';

const TOKEN_KEY = 'billora_token';

// DEMO mode (GitHub Pages build): answer API calls inside the browser instead of calling the Express server
export const DEMO = import.meta.env.VITE_DEMO === 'true';

export const getToken = () => localStorage.getItem(TOKEN_KEY);
export const setToken = (t) => (t ? localStorage.setItem(TOKEN_KEY, t) : localStorage.removeItem(TOKEN_KEY));

export async function api(path, { method = 'GET', body } = {}) {
  if (DEMO) {
    try {
      return await mockApi(path, { method, body }, getToken());
    } catch (e) {
      if (e.status === 401 && path !== '/auth/login') { setToken(null); window.location.reload(); }
      throw e;
    }
  }
  const res = await fetch(`/api${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(getToken() ? { Authorization: `Bearer ${getToken()}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && path !== '/auth/login') {
    setToken(null);
    window.location.href = import.meta.env.BASE_URL + 'login'; // session expired -> back to login
  }
  if (!res.ok) throw new Error(data.message || 'Request failed');
  return data;
}
