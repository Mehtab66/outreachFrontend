import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Inbox as InboxIcon, RefreshCw } from 'lucide-react';
import { api, isSuperAdmin } from '../api.js';
import { useLoad, Loading, Empty, Badge, useToast } from '../components/ui.jsx';
import { fullName, fmtDate, timeAgo } from '../utils.js';

export default function Inbox() {
  const [filter, setFilter] = useState('inbox');
  const list = useLoad(() => api.get(`/replies?filter=${filter}`), [filter]);
  const [sel, setSel] = useState(null);
  const [syncing, setSyncing] = useState(false);
  const toast = useToast();
  const current = list.data?.find((r) => r.id === sel);

  useEffect(() => { setSel(null); }, [filter]);

  async function open(r) {
    setSel(r.id);
    if (!r.is_read && !isSuperAdmin()) {
      try {
        await api.post(`/replies/${r.id}/read`, { read: true });
        list.setData(list.data.map((x) => (x.id === r.id ? { ...x, is_read: true } : x)));
      } catch { /* not critical */ }
    }
  }
  async function syncNow() {
    setSyncing(true);
    try {
      const mbs = await api.get('/mailboxes');
      let n = 0;
      for (const m of mbs.filter((x) => x.is_active)) n += (await api.post(`/mailboxes/${m.id}/sync`)).processed;
      toast(`Checked ${mbs.length} inbox(es), ${n} new message(s)`);
      list.reload();
    } catch (err) { toast(err.message, 'error'); } finally { setSyncing(false); }
  }

  return (
    <div className="page">
      <div className="page-head">
        <div><h1>Replies</h1><p>Replies are pulled from your mailboxes automatically every couple of minutes.</p></div>
        <div className="row">
          <div className="chips">
            {[['inbox', 'Replies'], ['unread', 'Unread'], ['auto', 'Out of office']].map(([k, l]) => (
              <button key={k} className={`chip ${filter === k ? 'on' : ''}`} onClick={() => setFilter(k)}>{l}</button>
            ))}
          </div>
          <button className="btn" onClick={syncNow} disabled={syncing}><RefreshCw size={15} className={syncing ? 'spin' : ''} />{syncing ? 'Checking…' : 'Check now'}</button>
        </div>
      </div>
      <div className="card">
        {list.loading && !list.data ? <Loading /> : !list.data?.length ? (
          <Empty icon={InboxIcon} title="No replies yet">When someone replies, it shows up here and their follow-ups stop automatically.</Empty>
        ) : (
          <div className="inbox">
            <div className="inbox-list">
              {list.data.map((r) => (
                <div key={r.id} className={`inbox-item ${sel === r.id ? 'sel' : ''} ${!r.is_read && !r.is_auto_reply ? 'unread' : ''}`} onClick={() => open(r)}>
                  <div className="row"><b className="truncate">{fullName({ ...r, email: r.from_email })}</b><div className="spacer" /><span className="faint small nowrap">{timeAgo(r.received_at)}</span></div>
                  <div className="small truncate" style={{ marginTop: 2 }}>{r.subject}</div>
                  <div className="faint small truncate" style={{ marginTop: 2 }}>{r.body_text.slice(0, 120)}</div>
                </div>
              ))}
            </div>
            <div className="inbox-view">
              {!current ? <p className="muted">Select a reply to read it.</p> : (
                <>
                  <div className="row wrap">
                    <h2 style={{ fontSize: 18 }}>{current.subject || '(no subject)'}</h2>
                    {current.is_auto_reply && <Badge>auto-reply</Badge>}
                  </div>
                  <div className="small muted" style={{ marginTop: 8, lineHeight: 1.7 }}>
                    <div><b style={{ color: 'var(--text)' }}>{fullName({ ...current, email: current.from_email })}</b> &lt;{current.from_email}&gt;{current.company ? ` · ${current.company}` : ''}</div>
                    <div>To {current.mailbox_email} · {fmtDate(current.received_at)}</div>
                    <div>In reply to email #{current.step_number || '?'} of <Link to={`/campaigns/${current.campaign_id}`}>{current.campaign_name}</Link></div>
                  </div>
                  <div className="row mt">
                    <Link className="btn sm" to={`/contacts/${current.contact_id}`}>View contact & history</Link>
                    <a className="btn sm" href={`mailto:${current.from_email}?subject=${encodeURIComponent(`Re: ${current.subject.replace(/^re:\s*/i, '')}`)}`}>Reply from my email app</a>
                    <button className="btn sm ghost" onClick={async () => { await api.post(`/replies/${current.id}/read`, { read: false }); list.reload(); }}>Mark unread</button>
                  </div>
                  <div className="reply-body">{current.body_text || '(empty)'}</div>
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
