import { Link } from 'react-router-dom';
import { Send, Eye, MousePointerClick, Reply, XOctagon, UserMinus, AlertTriangle, Activity as ActivityIcon, Clock } from 'lucide-react';
import { EVENT_LABEL, fullName, timeAgo, fmtDate } from '../utils.js';

const ICONS = {
  sent: [Send, 'ic-sent'],
  open: [Eye, 'ic-open'],
  click: [MousePointerClick, 'ic-click'],
  reply: [Reply, 'ic-reply'],
  auto_reply: [Clock, 'ic-other'],
  bounce: [XOctagon, 'ic-bounce'],
  soft_bounce: [AlertTriangle, 'ic-soft'],
  unsubscribe: [UserMinus, 'ic-unsub'],
  failed: [AlertTriangle, 'ic-failed'],
};

export function EventIcon({ type }) {
  const [Icon, cls] = ICONS[type] || [ActivityIcon, 'ic-other'];
  return <div className={`feed-icon ${cls}`}><Icon size={14} /></div>;
}

function detail(ev) {
  const m = ev.meta || {};
  if (ev.type === 'click' && m.url) return <span className="faint"> · {m.url}</span>;
  if ((ev.type === 'bounce' || ev.type === 'soft_bounce') && m.reason) return <span className="faint"> · {m.reason}</span>;
  if (ev.type === 'failed' && m.error) return <span className="faint"> · {m.error}</span>;
  if (ev.type === 'campaign_paused' && m.reason) return <span className="faint"> · {m.reason === 'manual' ? 'by you' : m.reason}</span>;
  if (ev.type === 'open' && m.proxy === 'gmail') return <span className="faint"> · via Gmail</span>;
  return null;
}

/** Feed of events. showContact=false on the contact page (we already know who). */
export function ActivityFeed({ events, showContact = true, showCampaign = true }) {
  return (
    <ul className="feed">
      {events.map((ev) => (
        <li key={ev.id}>
          <EventIcon type={ev.type} />
          <div className="feed-text">
            {showContact && ev.contact_id && (
              <><Link to={`/contacts/${ev.contact_id}`}><b>{fullName(ev)}</b></Link>{' '}</>
            )}
            <span className={showContact && ev.contact_id ? 'muted' : ''}>
              {showContact && ev.contact_id ? (EVENT_LABEL[ev.type] || ev.type).toLowerCase() : EVENT_LABEL[ev.type] || ev.type}
            </span>
            {ev.step_number ? <span className="faint"> · email {ev.step_number}</span> : null}
            {detail(ev)}
            {showCampaign && ev.campaign_name && (
              <div className="faint small truncate">{ev.campaign_name}</div>
            )}
          </div>
          <span className="feed-time" title={fmtDate(ev.created_at)}>{timeAgo(ev.created_at)}</span>
        </li>
      ))}
    </ul>
  );
}
