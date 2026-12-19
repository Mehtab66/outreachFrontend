import { useEffect, useState } from 'react';
import { NavLink, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { LayoutDashboard, Send, Users, Mail, Inbox as InboxIcon, LogOut, Sparkles, Sun, Moon } from 'lucide-react';
import { currentTheme, setTheme } from './theme.js';
import { api, getToken, setToken } from './api.js';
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

function Layout({ me, children }) {
  const [unread, setUnread] = useState(0);
  const [toReview, setToReview] = useState(0);
  const [theme, setThemeState] = useState(currentTheme());
  const toggleTheme = () => { const t = theme === 'dark' ? 'light' : 'dark'; setTheme(t); setThemeState(t); };
  const location = useLocation();
  useEffect(() => {
    api.get('/stats/overview?days=7').then((d) => setUnread(d.totals.unread_replies)).catch(() => {});
    api.get('/ai/status').then((d) => setToReview(d.companies.review + d.drafts.review + (d.sequences_pending?.length || 0))).catch(() => {});
  }, [location.pathname, location.search]);

  const nav = [
    { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
    { to: '/campaigns', label: 'Campaigns', icon: Send },
    { to: '/contacts', label: 'Contacts', icon: Users },
    { to: '/ai', label: 'AI research', icon: Sparkles, count: toReview },
    { to: '/inbox', label: 'Replies', icon: InboxIcon, count: unread },
    { to: '/mailboxes', label: 'Mailboxes', icon: Mail },
  ];
  return (
    <div className="app">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-logo"><Send size={15} /></div>
          Outreach
        </div>
        {nav.map(({ to, label, icon: Icon, end, count }) => (
          <NavLink key={to} to={to} end={end} className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
            <Icon size={17} /> {label}
            {count > 0 && <span className="nav-count">{count}</span>}
          </NavLink>
        ))}
        <div className="sidebar-foot">
          <span className="truncate">{me?.email}</span>
          <div className="row" style={{ gap: 2 }}>
            <button onClick={toggleTheme} title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'} aria-label="Toggle dark mode">{theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}</button>
            <button onClick={() => { setToken(null); window.location.href = '/login'; }} title="Log out" aria-label="Log out"><LogOut size={15} /></button>
          </div>
        </div>
      </aside>
      <main className="main">{children}</main>
    </div>
  );
}

export default function App() {
  const [me, setMe] = useState(null);
  const [checked, setChecked] = useState(false);
  const location = useLocation();

  useEffect(() => {
    if (!getToken()) { setChecked(true); return; }
    api.get('/auth/me').then(setMe).catch(() => setToken(null)).finally(() => setChecked(true));
  }, []);

  if (!checked) return null;
  if (!me && location.pathname !== '/login') return <Navigate to="/login" replace />;

  return (
    <Routes>
      <Route path="/login" element={me ? <Navigate to="/" replace /> : <Login onLogin={setMe} />} />
      <Route path="*" element={
        <Layout me={me}>
          <Routes>
            <Route path="/" element={<Dashboard me={me} />} />
            <Route path="/campaigns" element={<Campaigns />} />
            <Route path="/campaigns/:id" element={<CampaignDetail />} />
            <Route path="/contacts" element={<Contacts />} />
            <Route path="/contacts/import" element={<ImportWizard />} />
            <Route path="/ai" element={<AiOutreach />} />
            <Route path="/contacts/:id" element={<ContactDetail />} />
            <Route path="/inbox" element={<Inbox />} />
            <Route path="/mailboxes" element={<Mailboxes />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Layout>
      } />
    </Routes>
  );
}
