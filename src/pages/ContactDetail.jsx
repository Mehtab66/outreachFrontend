import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Trash2, UserMinus, UserCheck, Eye, MousePointerClick, Reply } from 'lucide-react';
import { api } from '../api.js';
import { useLoad, Loading, ErrorBox, Badge, Modal, useToast } from '../components/ui.jsx';
import { ActivityFeed } from '../components/Activity.jsx';
import { contactBadge } from './Contacts.jsx';
import { fullName, fmtDate, timeAgo } from '../utils.js';

export default function ContactDetail() {
  const { id } = useParams();
  const d = useLoad(() => api.get(`/contacts/${id}`), [id]);
  const [viewing, setViewing] = useState(null);
  const toast = useToast();
  const navigate = useNavigate();

  if (d.loading && !d.data) return <div className="page"><Loading /></div>;
  if (d.error) return <div className="page"><ErrorBox error={d.error} /></div>;
  const { contact: c, enrollments, messages, events, replies } = d.data;
  const repliedAt = enrollments.find((e) => e.replied_at)?.replied_at;

  async function action(path, msg) {
    try { await api.post(`/contacts/${id}/${path}`); toast(msg); d.reload(); } catch (err) { toast(err.message, 'error'); }
  }
  async function remove() {
    if (!confirm(`Delete ${c.email} and all their history?`)) return;
    await api.del(`/contacts/${id}`);
    navigate('/contacts');
  }

  return (
    <div className="page">
      <Link to="/contacts" className="muted small row" style={{ marginBottom: 10 }}><ArrowLeft size={14} />All contacts</Link>
      <div className="page-head">
        <div>
          <div className="row"><h1>{fullName(c)}</h1>{contactBadge({ ...c, replied_at: repliedAt, emails_sent: messages.length })}</div>
          <p>{c.email}{c.company ? ` · ${c.title ? `${c.title}, ` : ''}${c.company}` : ''}</p>
        </div>
        <div className="row">
          {c.unsubscribed_at
            ? <button className="btn" onClick={() => action('resubscribe', 'Contact can be emailed again')}><UserCheck size={15} />Resubscribe</button>
            : <button className="btn" onClick={() => action('unsubscribe', 'Contact unsubscribed')}><UserMinus size={15} />Unsubscribe</button>}
          <button className="btn danger" onClick={remove}><Trash2 size={15} />Delete</button>
        </div>
      </div>

      <div className="grid grid-main">
        <div>
          {replies.length > 0 && (
            <div className="card mb">
              <div className="card-head"><h2>Replies</h2></div>
              <div className="card-body">
                {replies.map((r) => (
                  <div key={r.id} style={{ marginBottom: 14 }}>
                    <div className="row small"><b>{r.subject}</b>{r.is_auto_reply && <Badge>auto-reply</Badge>}<div className="spacer" /><span className="faint">{fmtDate(r.received_at)}</span></div>
                    <div className="reply-body" style={{ marginTop: 8, paddingTop: 8, fontSize: 13 }}>{r.body_text.slice(0, 1500)}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="card mb">
            <div className="card-head"><h2>Emails sent</h2><span className="faint small">{messages.length} total</span></div>
            {messages.length ? (
              <div className="table-wrap">
                <table>
                  <thead><tr><th>Email</th><th>Status</th><th>Sent</th><th className="num">Opens</th><th className="num">Clicks</th><th /></tr></thead>
                  <tbody>
                    {messages.map((m) => (
                      <tr key={m.id}>
                        <td><div className="person"><b className="truncate" style={{ maxWidth: 280 }}>{m.subject}</b><span>#{m.step_number} · {m.campaign_name} · from {m.mailbox_email}</span></div></td>
                        <td>
                          <div className="row wrap" style={{ gap: 4 }}>
                            <Badge status={m.status} />
                            {m.first_opened_at && <Badge color="violet">opened</Badge>}
                            {m.first_clicked_at && <Badge color="blue">clicked</Badge>}
                            {m.replied_at && <Badge color="green">replied</Badge>}
                          </div>
                          {(m.bounce_reason || m.error) && <div className="faint small truncate" style={{ maxWidth: 240 }} title={m.bounce_reason || m.error}>{m.bounce_reason || m.error}</div>}
                        </td>
                        <td className="nowrap" title={fmtDate(m.sent_at)}>{timeAgo(m.sent_at)}</td>
                        <td className="num" title={m.first_opened_at ? `First ${fmtDate(m.first_opened_at)} · last ${fmtDate(m.last_opened_at)}` : ''}>{m.open_count}</td>
                        <td className="num">{m.click_count}</td>
                        <td><button className="btn sm ghost" onClick={() => setViewing(m)}>View</button></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : <p className="muted" style={{ padding: 18, margin: 0 }}>Nothing sent yet.</p>}
          </div>

          <div className="card">
            <div className="card-head"><h2>Full timeline</h2></div>
            <div className="card-body tight">
              {events.length ? <ActivityFeed events={events} showContact={false} /> : <p className="muted" style={{ padding: 18, margin: 0 }}>No activity yet.</p>}
            </div>
          </div>
        </div>

        <div>
          <div className="card mb">
            <div className="card-head"><h2>Details</h2></div>
            <div className="card-body">
              <dl className="kv">
                <dt>Email</dt><dd>{c.email}</dd>
                <dt>Name</dt><dd>{fullName(c)}</dd>
                <dt>Company</dt><dd>{c.company || '—'}</dd>
                <dt>Title</dt><dd>{c.title || '—'}</dd>
                <dt>Website</dt><dd>{c.website || '—'}</dd>
                <dt>Phone</dt><dd>{c.phone || '—'}</dd>
                {Object.entries(c.custom || {}).map(([k, v]) => <FragmentKV key={k} k={k} v={v} />)}
                <dt>Tags</dt><dd>{c.tags.length ? c.tags.map((t) => <span key={t} className="tag">{t}</span>) : '—'}</dd>
                <dt>Added</dt><dd>{fmtDate(c.created_at)}</dd>
                {c.unsubscribed_at && <><dt>Unsubscribed</dt><dd>{fmtDate(c.unsubscribed_at)}</dd></>}
                {c.bounced_at && <><dt>Bounced</dt><dd>{fmtDate(c.bounced_at)}</dd></>}
              </dl>
            </div>
          </div>
          <div className="card">
            <div className="card-head"><h2>Campaigns</h2></div>
            <div className="card-body tight">
              {enrollments.length ? (
                <ul className="feed">
                  {enrollments.map((e) => (
                    <li key={e.id}>
                      <div className="feed-text">
                        <Link to={`/campaigns/${e.campaign_id}?tab=contacts`}><b>{e.campaign_name}</b></Link>
                        <div className="faint small">Email {e.current_step} of {e.total_steps}{e.mailbox_email ? ` · ${e.mailbox_email}` : ''}</div>
                        {e.status === 'active' && e.next_send_at && <div className="faint small">Next email {timeAgo(e.next_send_at)}</div>}
                      </div>
                      <Badge status={e.status} />
                    </li>
                  ))}
                </ul>
              ) : <p className="muted" style={{ padding: 18, margin: 0 }}>Not in any campaign.</p>}
            </div>
          </div>
        </div>
      </div>

      {viewing && (
        <Modal wide title={viewing.subject} onClose={() => setViewing(null)}>
          <div className="row wrap mb small muted">
            <span><Eye size={13} /> {viewing.open_count} opens</span>
            <span><MousePointerClick size={13} /> {viewing.click_count} clicks</span>
            {viewing.replied_at && <span><Reply size={13} /> replied {fmtDate(viewing.replied_at)}</span>}
            <span>Sent {fmtDate(viewing.sent_at)}</span>
          </div>
          <div className="email-preview"><div className="email-preview-body" dangerouslySetInnerHTML={{ __html: viewing.body_html.replace(/<img[^>]*\/t\/o\/[^>]*>/g, '') }} /></div>
        </Modal>
      )}
    </div>
  );
}

const FragmentKV = ({ k, v }) => <><dt>{k.replace(/_/g, ' ')}</dt><dd>{String(v)}</dd></>;
