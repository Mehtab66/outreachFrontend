import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Users, Send, Eye, Reply, XOctagon, Mail, UserPlus } from 'lucide-react';
import { api, setViewUser } from '../api.js';
import { useLoad, Loading, ErrorBox, Stat, Empty, Badge } from '../components/ui.jsx';
import ActivityChart from '../components/ActivityChart.jsx';
import { ActivityFeed } from '../components/Activity.jsx';
import { num, pct, timeAgo, fmtDate } from '../utils.js';

export default function AdminOverview() {
  const [days, setDays] = useState(30);
  const d = useLoad(() => api.get(`/admin/overview?days=${days}`), [days]);
  const navigate = useNavigate();

  if (d.loading && !d.data) return <div className="page"><Loading /></div>;
  if (d.error) return <div className="page"><ErrorBox error={d.error} /></div>;
  const { totals: t, users, series, activity } = d.data;
  const view = (u) => { setViewUser(u); navigate('/'); };

  return (
    <div className="page">
      <div className="page-head">
        <div><h1>Overview</h1><p>Everything across all {num(t.users)} user account{t.users === 1 ? '' : 's'}. Open any account to see its campaigns, emails and replies (read only).</p></div>
        <div className="chips">
          {[7, 30, 90].map((x) => <button key={x} className={`chip ${days === x ? 'on' : ''}`} onClick={() => setDays(x)}>Last {x} days</button>)}
        </div>
      </div>

      <div className="stats">
        <Stat icon={Users} label="Users" value={num(t.users)} sub={`${num(t.active_users)} active`} />
        <Stat icon={Send} label="Campaigns" value={num(t.campaigns || 0)} sub={`${num(t.active_campaigns || 0)} running`} />
        <Stat icon={Mail} label="Emails sent" value={num(t.emails_sent || 0)} sub={`${num(t.contacts || 0)} contacts`} />
        <Stat icon={Eye} label="Open rate" value={pct(t.opened, t.delivered)} sub={`${num(t.opened || 0)} opened`} />
        <Stat icon={Reply} label="Reply rate" value={pct(t.replied, t.delivered)} sub={`${num(t.replied || 0)} replied`} />
        <Stat icon={XOctagon} label="Bounce rate" value={pct(t.bounced, t.emails_sent)} sub={`${num(t.bounced || 0)} bounced`} />
      </div>

      <div className="card mb">
        <div className="card-head"><h2>Users</h2><Link className="btn sm" to="/admin/users"><UserPlus size={14} />Manage users</Link></div>
        {!users.length ? (
          <Empty icon={Users} title="No users yet" action={<Link className="btn primary" to="/admin/users"><UserPlus size={15} />Create a user</Link>}>Create accounts for your team. Each user runs their own campaigns.</Empty>
        ) : (
          <div className="table-wrap">
            <table>
              <thead><tr>
                <th>User</th><th>Status</th><th className="num">Campaigns</th><th className="num">Contacts</th><th className="num">Sent</th>
                <th className="num">Opens</th><th className="num">Replies</th><th className="num">Bounces</th><th>Last active</th><th />
              </tr></thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id} className="clickable" onClick={() => view(u)}>
                    <td><div className="person"><b>{u.name || u.email}</b><span>{u.email}</span></div></td>
                    <td>{u.is_active ? <Badge color="green">active</Badge> : <Badge>deactivated</Badge>}{u.must_change_password && <div className="faint small nowrap">temp password</div>}</td>
                    <td className="num">{num(u.campaigns)}{u.active_campaigns ? <div className="faint small">{u.active_campaigns} running</div> : null}</td>
                    <td className="num">{num(u.contacts)}</td>
                    <td className="num">{num(u.emails_sent)}</td>
                    <td className="num">{pct(u.opened, u.delivered)}</td>
                    <td className="num"><b>{num(u.replied)}</b></td>
                    <td className="num">{pct(u.bounced, u.emails_sent)}</td>
                    <td className="nowrap faint small" title={fmtDate(u.last_login_at)}>{u.last_login_at ? `logged in ${timeAgo(u.last_login_at)}` : 'never logged in'}{u.last_sent_at && <div>sent {timeAgo(u.last_sent_at)}</div>}</td>
                    <td><button className="icon-btn" title="View this account" onClick={(e) => { e.stopPropagation(); view(u); }}><Eye size={16} /></button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="grid grid-main">
        <div className="card">
          <div className="card-head"><h2>All users: daily activity</h2></div>
          <div className="card-body">{t.emails_sent ? <ActivityChart data={series} /> : <p className="muted" style={{ margin: 0 }}>Nothing sent yet.</p>}</div>
        </div>
        <div className="card">
          <div className="card-head"><h2>Latest activity</h2></div>
          <div className="card-body tight" style={{ maxHeight: 360, overflowY: 'auto' }}>
            {activity.length ? (
              <ActivityFeed events={activity.map((a) => ({ ...a, campaign_name: `${a.user_name || a.user_email || ''}${a.campaign_name ? ` · ${a.campaign_name}` : ''}` }))} showContact={false} />
            ) : <p className="muted" style={{ padding: 18, margin: 0 }}>No activity yet.</p>}
          </div>
        </div>
      </div>
    </div>
  );
}
