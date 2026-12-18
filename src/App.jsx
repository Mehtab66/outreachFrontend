import { useEffect, useState } from 'react';
import { NavLink, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { LayoutDashboard, Send, Users, Mail, Inbox as InboxIcon, LogOut } from 'lucide-react';
import { api, getToken, setToken } from './api.js';
import Login from './pages/Login.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Campaigns from './pages/Campaigns.jsx';
import CampaignDetail from './pages/CampaignDetail.jsx';
import Contacts from './pages/Contacts.jsx';
import ContactDetail from './pages/ContactDetail.jsx';
import Mailboxes from './pages/Mailboxes.jsx';
import Inbox from './pages/Inbox.jsx';

function Layout({ me, children }) {
  const [unread, setUnread] = useState(0);
  const location = useLocation();
  useEffect(() => {
    api.get('/stats/overview?days=7').then((d) => setUnread(d.totals.unread_replies)).catch(() => {});
  }, [location.pathname]);

  const nav = [
    { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
    { to: '/campaigns', label: 'Campaigns', icon: Send },
    { to: '/contacts', label: 'Contacts', icon: Users },
    { to: '/inbox', label: 'Replies', icon: InboxIcon, count: unread },
    { to: '/mailboxes', label: 'Mailboxes', icon: Mail },
  ];
  return (
    <div className="app">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-logo"><Send size={15} color="#fff" /></div>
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
          <button onClick={() => { setToken(null); window.location.href = '/login'; }} title="Log out"><LogOut size={15} /></button>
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
