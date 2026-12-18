import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Send, Users, Eye, MousePointerClick, Reply, XOctagon, UserMinus, Plus } from 'lucide-react';
import { api } from '../api.js';
import { useLoad, Loading, ErrorBox, Stat, Alert, Empty } from '../components/ui.jsx';
import { ActivityFeed } from '../components/Activity.jsx';
import ActivityChart from '../components/ActivityChart.jsx';
import { num, pct } from '../utils.js';

export default function Dashboard({ me }) {
  const [days, setDays] = useState(14);
  const overview = useLoad(() => api.get(`/stats/overview?days=${days}`), [days]);
  const activity = useLoad(() => api.get('/activity?limit=25'), []);
  const mailboxes = useLoad(() => api.get('/mailboxes'), []);

  if (overview.loading && !overview.data) return <div className="page"><Loading /></div>;
  if (overview.error) return <div className="page"><ErrorBox error={overview.error} /></div>;
  const t = overview.data.totals;
  const localhost = /localhost|127\.0\.0\.1/.test(me?.public_url || '');
  const broken = (mailboxes.data || []).filter((m) => m.last_error);

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>Dashboard</h1>
          <p>{t.active_campaigns} running campaign{t.active_campaigns === 1 ? '' : 's'} · {num(t.contacts)} contacts</p>
        </div>
        <div className="chips">
          {[7, 14, 30, 90].map((d) => (
            <button key={d} className={`chip ${days === d ? 'on' : ''}`} onClick={() => setDays(d)}>Last {d} days</button>
          ))}
        </div>
      </div>

      {localhost && (
        <Alert type="warn">
          <b>Tracking URL is localhost.</b> Opens, clicks and unsubscribes from real recipients can't reach your computer.
          Set <code>PUBLIC_URL</code> in <code>server/.env</code> to an ngrok URL or your tracking domain, then restart the server.
        </Alert>
      )}
      {me && !me.workers && <Alert type="info">Workers are off (<code>DISABLE_WORKERS=true</code>), so nothing will be sent or synced.</Alert>}
      {broken.map((m) => (
        <Alert key={m.id} type="error"><b>{m.email}:</b> {m.last_error} — <Link to="/mailboxes">check mailbox</Link></Alert>
      ))}
      {t.unread_replies > 0 && (
        <Alert type="ok"><b>{t.unread_replies} new repl{t.unread_replies === 1 ? 'y' : 'ies'}</b> waiting for you. <Link to="/inbox">Open replies →</Link></Alert>
      )}

      <div className="stats">
        <Stat icon={Users} label="People contacted" value={num(t.people_contacted)} sub={`${num(t.sent)} emails sent`} />
        <Stat icon={Send} label="Delivered" value={pct(t.delivered, t.sent)} sub={`${num(t.delivered)} emails`} />
        <Stat icon={Eye} label="Open rate" value={pct(t.opened, t.delivered)} sub={`${num(t.opened)} opened`} />
        <Stat icon={MousePointerClick} label="Click rate" value={pct(t.clicked, t.delivered)} sub={`${num(t.clicked)} clicked`} />
        <Stat icon={Reply} label="Reply rate" value={pct(t.replied, t.delivered)} sub={`${num(t.replied)} replied`} />
        <Stat icon={XOctagon} label="Bounce rate" value={pct(t.bounced, t.sent)} sub={`${num(t.bounced)} bounced`} />
        <Stat icon={UserMinus} label="Unsubscribed" value={num(t.unsubscribed)} sub={pct(t.unsubscribed, t.people_contacted)} />
      </div>

      <div className="grid grid-main">
        <div className="card">
          <div className="card-head"><h2>Daily activity</h2><span className="faint small">Opens exclude security-scanner hits</span></div>
          <div className="card-body">
            {t.sent ? <ActivityChart data={overview.data.series} /> : (
              <Empty icon={Send} title="Nothing sent yet" action={<Link className="btn primary" to="/campaigns"><Plus size={15} />Create a campaign</Link>}>
                Add a mailbox, import contacts and start a campaign. Your numbers will show up here.
              </Empty>
            )}
          </div>
        </div>
        <div className="card">
          <div className="card-head"><h2>Live activity</h2></div>
          <div className="card-body tight" style={{ maxHeight: 360, overflowY: 'auto' }}>
            {activity.data?.length ? <ActivityFeed events={activity.data} /> : <p className="muted" style={{ padding: 18 }}>No activity yet.</p>}
          </div>
        </div>
      </div>
      <p className="faint small mt">
        Open tracking is an estimate: Apple Mail loads images automatically (inflating opens) and some apps block images (hiding opens). Trust replies and clicks most.
      </p>
    </div>
  );
}
