import { useEffect, useState } from 'react';
import { NavLink, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { LayoutDashboard, Send, Users, Mail, Inbox as InboxIcon, LogOut, Sparkles, Sun, Moon, KeyRound, Shield, UserCog, Eye, X } from 'lucide-react';
import { api, getToken, setToken, setRole, getViewUser, setViewUser } from './api.js';
import { currentTheme, setTheme } from './theme.js';
import Login from './pages/Login.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Campaigns from './pages/Campaigns.jsx';
import CampaignDetail from './pages/CampaignDetail.jsx';
import Contacts from './pages/Contacts.jsx';
import ContactDetail from './pages/ContactDetail.jsx';
import Mailboxes from './pages/Mailboxes.jsx';
import Inbox from './pages/Inbox.jsx';
import AiOutreach from './pages/AiOutreach.jsx';
import ImportWizard from './pages/ImportWizard.jsx';
import AdminOverview from './pages/AdminOverview.jsx';
import AdminUsers from './pages/AdminUsers.jsx';
import { ChangePasswordModal, ForceChangePassword } from './pages/Password.jsx';

const USER_NAV = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/campaigns', label: 'Campaigns', icon: Send },
  { to: '/contacts', label: 'Contacts', icon: Users },
  { to: '/ai', label: 'AI research', icon: Sparkles, countKey: 'review' },
  { to: '/inbox', label: 'Replies', icon: InboxIcon, countKey: 'unread' },
  { to: '/mailboxes', label: 'Mailboxes', icon: Mail },
];

function Layout({ me, children }) {
  const superAdmin = me.role === 'super_admin';
  const [viewing, setViewing] = useState(getViewUser());
  const [counts, setCounts] = useState({});
  const [theme, setThemeState] = useState(currentTheme());
  const [pwOpen, setPwOpen] = useState(false);
  const [users, setUsers] = useState([]);
  const location = useLocation();
  const navigate = useNavigate();
  const showUserNav = !superAdmin || viewing;

  useEffect(() => {
    if (superAdmin) api.get('/admin/users').then((u) => setUsers(u.filter((x) => x.role === 'user'))).catch(() => {});
  }, [superAdmin, location.pathname]);

  useEffect(() => {
    if (!showUserNav) return;
    api.get('/stats/overview?days=7').then((d) => setCounts((c) => ({ ...c, unread: d.totals.unread_replies }))).catch(() => {});
    api.get('/ai/status').then((d) => setCounts((c) => ({ ...c, review: d.companies.review + d.drafts.review + (d.sequences_pending?.length || 0) }))).catch(() => {});
  }, [location.pathname, location.search, viewing?.id, showUserNav]);

  const toggleTheme = () => { const t = theme === 'dark' ? 'light' : 'dark'; setTheme(t); setThemeState(t); };
  const chooseUser = (id) => {
    const u = users.find((x) => String(x.id) === String(id));
    setViewUser(u || null); setViewing(u ? { id: u.id, name: u.name, email: u.email } : null);
    navigate(u ? '/' : '/admin');
  };

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-logo"><Send size={15} /></div>
          Outreach
        </div>

        {superAdmin && (
          <>
            <div className="nav-section">Super admin</div>
            <NavLink to="/admin" end className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}><Shield size={17} /> Overview</NavLink>
            <NavLink to="/admin/users" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}><UserCog size={17} /> Users</NavLink>
            <div className="nav-section">View an account</div>
            <select className="select view-select" value={viewing?.id || ''} onChange={(e) => chooseUser(e.target.value)}>
              <option value="">Choose a user…</option>
              {users.map((u) => <option key={u.id} value={u.id}>{u.name || u.email}{u.is_active ? '' : ' (deactivated)'}</option>)}
            </select>
          </>
        )}

        {showUserNav && USER_NAV.map(({ to, label, icon: Icon, end, countKey }) => (
          <NavLink key={to} to={to} end={end} className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
            <Icon size={17} /> {label}
            {countKey && counts[countKey] > 0 && <span className="nav-count">{counts[countKey]}</span>}
          </NavLink>
        ))}

        <div className="sidebar-foot">
          <div className="person" style={{ minWidth: 0 }}>
            <b className="truncate" style={{ color: 'var(--text)', fontSize: 12.5 }}>{me.name || me.email}</b>
            <span className="truncate">{superAdmin ? 'Super admin' : me.email}</span>
          </div>
          <div className="row" style={{ gap: 0 }}>
            <button onClick={() => setPwOpen(true)} title="Change password" aria-label="Change password"><KeyRound size={15} /></button>
            <button onClick={toggleTheme} title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'} aria-label="Toggle dark mode">{theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}</button>
            <button onClick={() => { setToken(null); window.location.href = '/login'; }} title="Log out" aria-label="Log out"><LogOut size={15} /></button>
          </div>
        </div>
      </aside>
      <main className="main">
        {superAdmin && viewing && !location.pathname.startsWith('/admin') && (
          <div className="viewing-bar">
            <Eye size={15} />
            <span>You're viewing <b>{viewing.name || viewing.email}</b>'s account ({viewing.email}). <b>Read only:</b> you can see everything but can't change anything.</span>
            <div className="spacer" />
            <button className="btn sm" onClick={() => chooseUser('')}><X size={14} />Stop viewing</button>
          </div>
        )}
        {children}
      </main>
      {pwOpen && <ChangePasswordModal onClose={() => setPwOpen(false)} />}
    </div>
  );
}

export default function App() {
  const [me, setMe] = useState(null);
  const [checked, setChecked] = useState(false);
  const location = useLocation();

  const loadMe = () => api.get('/auth/me').then((u) => { setRole(u.role); setMe(u); return u; });

  useEffect(() => {
    if (!getToken()) { setChecked(true); return; }
    loadMe().catch(() => setToken(null)).finally(() => setChecked(true));
  }, []);

  if (!checked) return null;
  if (!me && location.pathname !== '/login') return <Navigate to="/login" replace />;
  if (me?.must_change_password && location.pathname !== '/change-password') return <Navigate to="/change-password" replace />;

  const superAdmin = me?.role === 'super_admin';
  const viewing = getViewUser();
  // The super admin only sees user pages while viewing a user's account
  const userPage = (el) => (superAdmin && !viewing ? <Navigate to="/admin" replace /> : el);
  const home = superAdmin && !viewing ? <Navigate to="/admin" replace /> : <Dashboard me={me} />;

  return (
    <Routes>
      <Route path="/login" element={me ? <Navigate to="/" replace /> : <Login onLogin={() => loadMe()} />} />
      <Route path="/change-password" element={!me ? <Navigate to="/login" replace /> : me.must_change_password ? <ForceChangePassword me={me} onDone={() => loadMe()} /> : <Navigate to="/" replace />} />
      <Route path="*" element={me && (
        <Layout me={me}>
          <Routes>
            <Route path="/" element={home} />
            <Route path="/admin" element={superAdmin ? <AdminOverview /> : <Navigate to="/" replace />} />
            <Route path="/admin/users" element={superAdmin ? <AdminUsers me={me} /> : <Navigate to="/" replace />} />
            <Route path="/campaigns" element={userPage(<Campaigns />)} />
            <Route path="/campaigns/:id" element={userPage(<CampaignDetail />)} />
            <Route path="/contacts" element={userPage(<Contacts />)} />
            <Route path="/contacts/import" element={userPage(<ImportWizard />)} />
            <Route path="/contacts/:id" element={userPage(<ContactDetail />)} />
            <Route path="/ai" element={userPage(<AiOutreach />)} />
            <Route path="/inbox" element={userPage(<Inbox />)} />
            <Route path="/mailboxes" element={userPage(<Mailboxes />)} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Layout>
      )} />
    </Routes>
  );
}
