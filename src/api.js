const API_BASE = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');
const TOKEN_KEY = 'outreach_token';
const VIEW_KEY = 'outreach_view_user';

export const getToken = () => localStorage.getItem(TOKEN_KEY);
export const setToken = (t) => {
  if (t) localStorage.setItem(TOKEN_KEY, t);
  else { localStorage.removeItem(TOKEN_KEY); localStorage.removeItem(VIEW_KEY); }
};

/* ---- Who is logged in, and (for the super admin) whose account is being viewed ---- */
let role = null;
export const setRole = (r) => { role = r; };
export const isSuperAdmin = () => role === 'super_admin';
export const getViewUser = () => {
  try { return JSON.parse(localStorage.getItem(VIEW_KEY) || 'null'); } catch { return null; }
};
export const setViewUser = (u) => (u ? localStorage.setItem(VIEW_KEY, JSON.stringify({ id: u.id, name: u.name, email: u.email })) : localStorage.removeItem(VIEW_KEY));

export const VIEW_ONLY_MESSAGE = "View only: as super admin you can see everything in this account, but you can't change, send or delete anything.";

async function request(method, path, body) {
  const headers = {};
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  const adminOrAuth = path.startsWith('/admin') || path.startsWith('/auth');
  if (isSuperAdmin() && !adminOrAuth) {
    // The super admin reads a user's data but never changes it (the server enforces this too)
    if (method !== 'GET') throw new Error(VIEW_ONLY_MESSAGE);
    const view = getViewUser();
    if (view) headers['X-View-User'] = String(view.id);
  }
  let payload;
  if (body instanceof FormData) payload = body;
  else if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    payload = JSON.stringify(body);
  }
  const res = await fetch(`${API_BASE}/api${path}`, { method, headers, body: payload });
  if (res.status === 401 && path !== '/auth/login') {
    setToken(null);
    window.location.href = '/login';
    throw new Error('Session expired');
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (data.code === 'MUST_CHANGE_PASSWORD' && window.location.pathname !== '/change-password') window.location.href = '/change-password';
    if (data.code === 'CHOOSE_USER' && !window.location.pathname.startsWith('/admin')) window.location.href = '/admin';
    const err = new Error(data.error || `Request failed (${res.status})`);
    err.code = data.code;
    err.status = res.status;
    throw err;
  }
  return data;
}

export const api = {
  get: (p) => request('GET', p),
  post: (p, b) => request('POST', p, b ?? {}),
  put: (p, b) => request('PUT', p, b),
  del: (p) => request('DELETE', p),
};

export const qs = (o) => {
  const s = new URLSearchParams(Object.entries(o).filter(([, v]) => v !== undefined && v !== null && v !== '')).toString();
  return s ? `?${s}` : '';
};
