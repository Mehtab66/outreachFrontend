import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft, Play, Pause, UserPlus, Plus, Trash2, Eye, Save, FlaskConical, Search, Upload, CheckCircle2, Circle, MoreHorizontal, Clock, Pencil, Mail, Send, Target, ExternalLink, Sparkles, PenLine, ChevronRight, Undo2,
} from 'lucide-react';
import { api, qs } from '../api.js';
import {
  useLoad, Loading, ErrorBox, Empty, CampaignBadge, Badge, Modal, Field, Check, Alert, Pager, useToast, useDebounced, Stat,
} from '../components/ui.jsx';
import { ActivityFeed } from '../components/Activity.jsx';
import ActivityChart from '../components/ActivityChart.jsx';
import { num, pct, timeAgo, fmtDate, fullName, TIMEZONES, DAYS } from '../utils.js';

const VARIABLES = ['first_name', 'last_name', 'company', 'title', 'website', 'sender_name'];

export default function CampaignDetail() {
  const { id } = useParams();
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') || 'overview';
  const setTab = (t) => setParams({ tab: t });
  const campaign = useLoad(() => api.get(`/campaigns/${id}`), [id]);
  const [adding, setAdding] = useState(false);
  const toast = useToast();

  if (campaign.loading && !campaign.data) return <div className="page"><Loading /></div>;
  if (campaign.error) return <div className="page"><ErrorBox error={campaign.error} /></div>;
  const c = campaign.data;

  async function toggle() {
    try {
      const next = await api.post(`/campaigns/${id}/${c.status === 'active' ? 'pause' : 'start'}`);
      campaign.setData({ ...c, ...next });
      toast(next.status === 'active' ? 'Campaign is running. Emails go out inside your sending window.' : 'Campaign paused');
    } catch (err) {
      toast(err.message, 'error');
    }
  }

  const pendingReview = c.sequence_review === 'pending';
  const manual = c.kind === 'manual';
  const goNeeds = () => setParams({ tab: 'contacts', filter: 'needs_emails' });
  const checklist = [
    manual ? { ok: c.steps.length > 0, label: 'Choose how many emails and when they go out', tab: 'edit' } : { ok: c.steps.length > 0, label: 'Write your emails', tab: 'edit' },
    ...(pendingReview ? [{ ok: false, label: 'Review and approve the AI-written emails', tab: 'emails' }] : []),
    { ok: c.mailbox_ids.length > 0, label: 'Choose mailboxes to send from', tab: 'settings' },
    { ok: c.stats.enrolled > 0, label: 'Add contacts', action: () => setAdding(true) },
    ...(manual ? [{ ok: c.stats.enrolled > 0 && !c.emails_missing, label: c.emails_missing ? `Write the emails for each contact (${c.emails_missing} still to write)` : 'Write the emails for each contact', action: goNeeds }] : []),
  ];

  return (
    <div className="page">
      <Link to="/campaigns" className="muted small row" style={{ marginBottom: 10 }}><ArrowLeft size={14} />All campaigns</Link>
      <div className="page-head">
        <div>
          <div className="row"><h1>{c.name}</h1><CampaignBadge status={c.status} />{c.kind === 'personalized' && <Badge color="violet">personal emails</Badge>}{c.kind === 'manual' && <Badge color="blue">written by you</Badge>}</div>
          {c.description && <p style={{ color: 'var(--text)', maxWidth: 720 }}>{c.description}</p>}
          <p>{c.steps.length} email{c.steps.length === 1 ? '' : 's'}{c.kind === 'manual' ? ' per contact' : ''} · sends {c.send_days.map((d) => DAYS[d]).join(', ')} {c.start_hour}:00–{c.end_hour}:00 ({c.timezone})</p>
        </div>
        <div className="row">
          <button className="btn" onClick={() => setAdding(true)}><UserPlus size={15} />Add contacts</button>
          {c.status !== 'completed' && (
            <button className={`btn ${c.status === 'active' ? '' : 'primary'}`} onClick={toggle} disabled={pendingReview && c.status !== 'active'} title={pendingReview ? 'Approve the emails first' : ''}>
              {c.status === 'active' ? <><Pause size={15} />Pause</> : <><Play size={15} />{c.status === 'draft' ? 'Launch' : 'Resume'}</>}
            </button>
          )}
        </div>
      </div>

      {c.status === 'paused' && c.paused_reason && <Alert type="warn">{c.paused_reason}</Alert>}
      {pendingReview && tab !== 'emails' && (
        <Alert type="warn"><b>The AI wrote this campaign's emails.</b> Read the first email and all follow-ups, edit anything you want, then approve them. The campaign can't launch until you do. <a href="#" onClick={(e) => { e.preventDefault(); setTab('emails'); }}>Review emails →</a></Alert>
      )}
      {c.kind === 'personalized' && c.approved_waiting > 0 && (
        <Alert type="info">{c.approved_waiting} more contact(s) have approved personal emails for “{c.brief?.name}” but aren't in this campaign yet. <a href="#" onClick={(e) => { e.preventDefault(); setAdding(true); }}>Add them</a></Alert>
      )}
      {manual && c.emails_missing > 0 && c.status !== 'draft' && (
        <Alert type="warn"><b>{c.emails_missing} contact{c.emails_missing === 1 ? '' : 's'} still need{c.emails_missing === 1 ? 's' : ''} emails written.</b> Nothing is sent to them until you write them{c.status === 'active' ? ' (they wait, everyone else keeps going)' : ''}. <a href="#" onClick={(e) => { e.preventDefault(); goNeeds(); }}>Write them →</a></Alert>
      )}
      {c.status === 'completed' && <Alert type="ok">Everyone in this campaign has finished the sequence. Add more contacts to start it again.</Alert>}
      {c.status === 'draft' && (
        <div className="card mb"><div className="card-body">
          <h3 style={{ marginBottom: 10 }}>Before you launch</h3>
          {checklist.map((s) => (
            <div key={s.label} className="row" style={{ marginBottom: 6 }}>
              {s.ok ? <CheckCircle2 size={17} color="var(--green)" /> : <Circle size={17} color="var(--text-3)" />}
              {s.ok ? <span className="muted">{s.label}</span> : (
                <a href="#" onClick={(e) => { e.preventDefault(); s.action ? s.action() : setTab(s.tab); }}>{s.label}</a>
              )}
            </div>
          ))}
        </div></div>
      )}

      <div className="tabs">
        {[
          ['overview', 'Overview'],
          ['emails', `Emails (${c.steps.length})`],
          ['sent', `Sent emails (${num(c.stats.emails_sent)})`],
          ['contacts', `Contacts (${num(c.stats.enrolled)})`],
          ['edit', manual ? 'Timing' : 'Edit sequence'],
          ['settings', 'Settings'],
        ].map(([k, l]) => (
          <button key={k} className={`tab ${tab === k ? 'active' : ''}`} onClick={() => setTab(k)}>{l}</button>
        ))}
      </div>

      {tab === 'overview' && <Overview c={c} goTo={setTab} />}
      {tab === 'emails' && <EmailsTab goNeeds={goNeeds} c={c} goTo={(t, extra) => setParams({ tab: t, ...(extra || {}) })} onApproved={(d) => campaign.setData({ ...c, ...d })} />}
      {tab === 'sent' && <SentTab c={c} initialStep={params.get('step') || ''} />}
      {tab === 'contacts' && <ContactsTab key={params.get('filter') || 'all'} c={c} initialFilter={params.get('filter') || 'all'} onChange={campaign.reload} onAdd={() => setAdding(true)} />}
      {(tab === 'edit' || tab === 'sequence') && <SequenceTab c={c} onSaved={(d) => campaign.setData({ ...c, ...d })} />}
      {tab === 'settings' && <SettingsTab c={c} onSaved={(d) => campaign.setData({ ...c, ...d })} />}

      {adding && <AddContactsModal c={c} onClose={() => setAdding(false)} onDone={() => { setAdding(false); campaign.reload(); }} />}
    </div>
  );
}

/* ================= Overview ================= */
function Overview({ c, goTo }) {
  const s = c.stats;
  const yesNo = (v) => (v ? <Badge color="green">On</Badge> : <Badge>Off</Badge>);
  const series = useLoad(() => api.get(`/stats/overview?days=30&campaign_id=${c.id}`), [c.id]);
  const activity = useLoad(() => api.get(`/activity?limit=30&campaign_id=${c.id}`), [c.id]);
  const base = s.contacted || 0;
  const funnel = [
    ['Contacted', s.contacted, s.enrolled],
    ['Opened', s.opened, base],
    ['Clicked', s.clicked, base],
    ['Replied', s.replied, base],
    ['Bounced', s.bounced, base],
    ['Unsubscribed', s.unsubscribed, base],
  ];
  return (
    <>
      <div className="card mb">
        <div className="card-head"><h2><Target size={15} style={{ verticalAlign: -2, marginRight: 6 }} />What this campaign is for</h2>
          <button className="btn sm ghost" onClick={() => goTo('settings')}><Pencil size={13} />Edit</button></div>
        <div className="card-body">
          {c.description ? <p style={{ margin: 0, whiteSpace: 'pre-wrap', lineHeight: 1.6 }}>{c.description}</p>
            : <p className="muted" style={{ margin: 0 }}>No description yet. <a href="#" onClick={(e) => { e.preventDefault(); goTo('settings'); }}>Add one</a> so you remember who it targets and what you want from it.</p>}
        </div>
      </div>

      <div className="stats">
        <Stat label="Contacts" value={num(s.enrolled)} sub={`${num(s.active)} still in sequence`} />
        <Stat label="Emails sent" value={num(s.emails_sent)} sub={`${num(s.contacted)} people`} />
        <Stat label="Open rate" value={pct(s.opened, base)} sub={`${num(s.opened)} people`} />
        <Stat label="Reply rate" value={pct(s.replied, base)} sub={`${num(s.replied)} people`} />
        <Stat label="Bounce rate" value={pct(s.bounced, base)} sub={`limit ${c.max_bounce_rate}%`} />
      </div>
      <div className="grid grid-details mb">
        <div className="card">
          <div className="card-head"><h2>Campaign details</h2></div>
          <div className="card-body">
            <dl className="kv">
              <dt>Status</dt><dd><CampaignBadge status={c.status} />{c.paused_reason && c.status === 'paused' ? <span className="faint small"> · {c.paused_reason}</span> : null}</dd>
              <dt>Created</dt><dd>{fmtDate(c.created_at)}</dd>
              <dt>Last updated</dt><dd>{fmtDate(c.updated_at)}</dd>
              <dt>Type</dt><dd>{c.kind === 'personalized' ? 'Personal emails (each contact gets their own approved emails)' : c.kind === 'manual' ? 'Written by you (every contact gets the emails you wrote for them)' : 'Same sequence for everyone'}</dd>
              <dt>Brief</dt><dd>{c.brief ? <Link to="/ai?tab=briefs">{c.brief.name}</Link> : <span className="faint">none</span>}</dd>
              <dt>Sending from</dt><dd>{c.mailboxes?.length ? c.mailboxes.map((m) => <div key={m.id}>{m.from_name ? `${m.from_name} <${m.email}>` : m.email}{m.last_error && <Badge color="red">error</Badge>}</div>) : <span className="faint">No mailbox selected</span>}</dd>
              <dt>Sending days</dt><dd>{c.send_days.map((d) => DAYS[d]).join(', ') || '—'}</dd>
              <dt>Sending hours</dt><dd>{String(c.start_hour).padStart(2, '0')}:00 – {String(c.end_hour).padStart(2, '0')}:00 ({c.timezone})</dd>
              <dt>Open tracking</dt><dd>{yesNo(c.track_opens)}</dd>
              <dt>Click tracking</dt><dd>{yesNo(c.track_clicks)}</dd>
              <dt>Stop on reply</dt><dd>{yesNo(c.stop_on_reply)}</dd>
              <dt>Unsubscribe link</dt><dd>{yesNo(c.include_unsubscribe)}</dd>
              <dt>Bounce limit</dt><dd>Auto-pause above {c.max_bounce_rate}%</dd>
            </dl>
          </div>
        </div>
        <div className="card">
          <div className="card-head"><h2>Emails in this campaign</h2><button className="btn sm ghost" onClick={() => goTo('emails')}>View all</button></div>
          <div className="table-wrap">
            <table>
              <thead><tr><th>Email</th><th className="num">Sent</th><th className="num">Opened</th><th className="num">Clicked</th><th className="num">Replied</th><th className="num">Bounced</th></tr></thead>
              <tbody>
                {c.steps.map((st, i) => {
                  const r = (c.step_stats || []).find((x) => x.step_number === st.step_number) || {};
                  return (
                    <tr key={st.id} className="clickable" onClick={() => goTo('emails')}>
                      <td><div className="person"><b className="truncate" style={{ maxWidth: 220 }}>{c.kind !== 'standard' ? (i === 0 ? (c.kind === 'manual' ? 'First email' : 'Personal first email') : (c.kind === 'manual' ? `Follow-up ${i}` : `Personal follow-up ${i}`)) : stepSubject(c, st)}</b><span>#{st.step_number} · {stepTiming(st, i)}</span></div></td>
                      <td className="num">{num(r.sent)}</td>
                      <td className="num">{pct(r.opened, r.sent)}</td>
                      <td className="num">{pct(r.clicked, r.sent)}</td>
                      <td className="num"><b>{num(r.replied)}</b></td>
                      <td className="num">{num(r.bounced)}</td>
                    </tr>
                  );
                })}
                {!c.steps.length && <tr><td colSpan={6} className="muted">No emails yet.</td></tr>}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <div className="grid grid-2 mb">
        <div className="card">
          <div className="card-head"><h2>Funnel</h2><span className="faint small">% of people contacted</span></div>
          <div className="card-body funnel">
            {funnel.map(([label, v, of]) => (
              <div className="funnel-row" key={label}>
                <span>{label}</span>
                <div className="funnel-bar"><div style={{ width: of ? `${(v / of) * 100}%` : 0, background: label === 'Bounced' ? 'var(--red)' : label === 'Unsubscribed' ? 'var(--amber)' : undefined }} /></div>
                <span className="v"><b>{num(v)}</b> · {pct(v, of)}</span>
              </div>
            ))}
          </div>
        </div>
        <div className="card">
          <div className="card-head"><h2>Activity</h2></div>
          <div className="card-body tight" style={{ maxHeight: 300, overflowY: 'auto' }}>
            {activity.data?.length ? <ActivityFeed events={activity.data} showCampaign={false} /> : <p className="muted" style={{ padding: 18 }}>No activity yet.</p>}
          </div>
        </div>
      </div>
      <div className="card">
        <div className="card-head"><h2>Last 30 days</h2></div>
        <div className="card-body">{series.data ? <ActivityChart data={series.data.series} /> : <Loading />}</div>
      </div>
    </>
  );
}

const stepSubject = (c, st) => (st.step_number > 1 && st.thread_reply ? `Re: ${c.steps[0]?.subject || ''}` : st.subject || '(no subject)');
const stepTiming = (st, i) => (i === 0 ? (st.delay_days ? `${st.delay_days} day(s) after adding` : 'Right away') : `${st.delay_days} day(s) later, if no reply`);

/* ================= Emails in the campaign (read-only list) ================= */
function EmailsTab({ c, goTo, onApproved, goNeeds }) {
  const [preview, setPreview] = useState(null);
  const [approving, setApproving] = useState(false);
  const toast = useToast();
  async function approveSequence() {
    setApproving(true);
    try { onApproved(await api.post(`/campaigns/${c.id}/approve-sequence`)); toast('Emails approved. You can launch the campaign now.'); } catch (err) { toast(err.message, 'error'); } finally { setApproving(false); }
  }
  async function open(step) {
    try { setPreview({ step, ...(await api.get(`/campaigns/${c.id}/preview?step=${step}`)) }); } catch (err) { toast(err.message, 'error'); }
  }
  if (c.kind === 'manual') {
    const written = c.stats.enrolled - (c.emails_missing || 0);
    return (
      <>
        <Alert type="info">In this campaign <b>you write every email yourself</b>: the first email and each follow-up, separately for every contact. Open a contact on the <b>Contacts</b> tab and click <b>Write emails</b>.</Alert>
        <div className="stats" style={{ gridTemplateColumns: 'repeat(3, minmax(0,1fr))' }}>
          <Stat icon={PenLine} label="Emails per contact" value={c.steps.length} sub={c.steps.map((s, i) => (i === 0 ? 'first' : `+${s.delay_days}d`)).join(' · ')} />
          <Stat icon={CheckCircle2} label="Contacts ready" value={num(Math.max(0, written))} sub={`of ${num(c.stats.enrolled)} in this campaign`} />
          <Stat icon={Circle} label="Still to write" value={num(c.emails_missing || 0)} sub={c.emails_missing ? 'not sent until written' : 'all done'} />
        </div>
        <div className="row">
          {c.emails_missing > 0 && <button className="btn primary" onClick={goNeeds}><PenLine size={15} />Write the missing emails</button>}
          <button className="btn" onClick={() => goTo('contacts')}>All contacts</button>
          <button className="btn ghost" onClick={() => goTo('edit')}><Clock size={15} />Change timing</button>
        </div>
      </>
    );
  }
  if (c.kind === 'personalized') {
    return (
      <>
        <Alert type="info">
          In this campaign every contact gets <b>their own emails</b>, written by AI from their company research and <b>approved by you</b>. See and edit them in <Link to="/ai?tab=emails&status=approved">AI research → Personal emails</Link>. Below is the timing, plus a preview using the first contact.
        </Alert>
        <div className="seq">
          {c.steps.map((st, i) => {
            const r = (c.step_stats || []).find((x) => x.step_number === st.step_number) || {};
            return (
              <div key={st.id}>
                {i > 0 && <div className="seq-wait"><Clock size={15} /> Wait {st.delay_days} day{st.delay_days === 1 ? '' : 's'}, then if no reply:</div>}
                <div className="seq-step">
                  <div className="seq-step-head">
                    <div className="step-num">{i + 1}</div>
                    <div className="person"><b>{i === 0 ? 'Personal first email' : `Personal follow-up ${i}`}</b><span>{stepTiming(st, i)}{i > 0 ? ' · same thread' : ''}</span></div>
                    <div className="spacer" />
                    <span className="faint small">{num(r.sent)} sent · {pct(r.opened, r.sent)} opened · {num(r.replied)} replied</span>
                    <button className="btn sm ghost" onClick={() => open(st.step_number)}><Eye size={14} />Preview</button>
                    <button className="btn sm ghost" onClick={() => goTo('sent', { step: String(st.step_number) })}><Send size={14} />See sent</button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
        {preview && (
          <Modal wide title={`Preview: email ${preview.step} for ${fullName(preview.contact)}`} onClose={() => setPreview(null)}>
            <div className="email-preview">
              <div className="email-preview-head">
                <div><span className="faint">From:</span> {preview.from || <i className="faint">no mailbox selected</i>}</div>
                <div><span className="faint">To:</span> {fullName(preview.contact)} &lt;{preview.contact.email}&gt;</div>
                <div><span className="faint">Subject:</span> <b>{preview.step > 1 ? 'Re: (their first email subject)' : preview.subject}</b></div>
              </div>
              <div className="email-preview-body" dangerouslySetInnerHTML={{ __html: preview.html }} />
            </div>
          </Modal>
        )}
      </>
    );
  }
  if (!c.steps.length) {
    return <div className="card"><Empty icon={Mail} title="No emails in this campaign yet" action={<button className="btn primary" onClick={() => goTo('edit')}><Pencil size={15} />Write your emails</button>}>Add your first email and follow-ups.</Empty></div>;
  }
  return (
    <>
      {c.sequence_review === 'pending' ? (
        <div className="review-bar mb">
          <div>
            <b>Review the AI-written emails</b>
            <div className="small">Read the first email and all {c.steps.length - 1} follow-ups below. Use <a href="#" onClick={(e) => { e.preventDefault(); goTo('edit'); }}>Edit sequence</a> to change anything, then approve. Nothing is sent before you approve and launch.</div>
          </div>
          <button className="btn primary" onClick={approveSequence} disabled={approving}><CheckCircle2 size={15} />{approving ? 'Approving…' : 'Approve all emails'}</button>
        </div>
      ) : c.sequence_approved_at ? (
        <Alert type="ok">You approved these emails on {fmtDate(c.sequence_approved_at)}.</Alert>
      ) : null}
      <div className="row mb">
        <p className="muted" style={{ margin: 0 }}>These are the emails each contact receives, in this order. Follow-ups are only sent if the person hasn't replied.</p>
        <div className="spacer" />
        <button className="btn" onClick={() => goTo('edit')}><Pencil size={15} />Edit emails</button>
      </div>
      <div className="seq">
        {c.steps.map((st, i) => {
          const r = (c.step_stats || []).find((x) => x.step_number === st.step_number) || {};
          return (
            <div key={st.id}>
              {i > 0 && <div className="seq-wait"><Clock size={15} /> Wait {st.delay_days} day{st.delay_days === 1 ? '' : 's'}, then if no reply:</div>}
              <div className="seq-step">
                <div className="seq-step-head">
                  <div className="step-num">{i + 1}</div>
                  <div className="person" style={{ minWidth: 0 }}>
                    <b className="truncate">{stepSubject(c, st)}</b>
                    <span>{i === 0 ? 'First email' : `Follow-up ${i}`} · {stepTiming(st, i)}{i > 0 && st.thread_reply ? ' · same thread' : ''}</span>
                  </div>
                  <div className="spacer" />
                  <button className="btn sm ghost" onClick={() => open(st.step_number)}><Eye size={14} />Preview</button>
                  <button className="btn sm ghost" onClick={() => goTo('sent', { step: String(st.step_number) })}><Send size={14} />See sent ({num(r.sent)})</button>
                </div>
                <div className="card-body">
                  <div style={{ whiteSpace: 'pre-wrap', lineHeight: 1.6, fontSize: 13.5 }}>{st.body}</div>
                  <div className="mb-stats" style={{ gridTemplateColumns: 'repeat(5, 1fr)' }}>
                    <div><b>{num(r.sent)}</b><span>sent</span></div>
                    <div><b>{pct(r.opened, r.sent)}</b><span>opened</span></div>
                    <div><b>{pct(r.clicked, r.sent)}</b><span>clicked</span></div>
                    <div><b>{num(r.replied)}</b><span>replied</span></div>
                    <div><b>{num(r.bounced)}</b><span>bounced</span></div>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
      {preview && (
        <Modal wide title={`Preview: email ${preview.step}`} onClose={() => setPreview(null)}>
          <div className="email-preview">
            <div className="email-preview-head">
              <div><span className="faint">From:</span> {preview.from || <i className="faint">no mailbox selected</i>}</div>
              <div><span className="faint">To:</span> {fullName(preview.contact)} &lt;{preview.contact.email}&gt;</div>
              <div><span className="faint">Subject:</span> <b>{preview.step > 1 && c.steps[preview.step - 1]?.thread_reply ? 'Re: (subject of the first email)' : preview.subject}</b></div>
            </div>
            <div className="email-preview-body" dangerouslySetInnerHTML={{ __html: preview.html }} />
          </div>
          <p className="faint small">Shown with sample contact data. Variables like {'{{first_name}}'} are filled in for each person.</p>
        </Modal>
      )}
    </>
  );
}

/* ================= Every email sent by this campaign ================= */
const SENT_FILTERS = [['all', 'All'], ['sent', 'Delivered'], ['opened', 'Opened'], ['not_opened', 'Not opened'], ['clicked', 'Clicked'], ['replied', 'Replied'], ['bounced', 'Bounced'], ['failed', 'Failed']];

function messageBadges(m) {
  return (
    <div className="row wrap" style={{ gap: 4 }}>
      {m.status === 'sent' && <Badge color="blue">delivered</Badge>}
      {m.status === 'bounced' && <Badge color="red">bounced</Badge>}
      {m.status === 'failed' && <Badge color="red">failed</Badge>}
      {m.first_opened_at && <Badge color="violet">opened</Badge>}
      {m.first_clicked_at && <Badge color="blue">clicked</Badge>}
      {m.replied_at && <Badge color="green">replied</Badge>}
    </div>
  );
}

function SentTab({ c, initialStep }) {
  const [status, setStatus] = useState('all');
  const [step, setStep] = useState(initialStep);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(null);
  const q = useDebounced(search);
  const list = useLoad(() => api.get(`/campaigns/${c.id}/messages${qs({ status, step, search: q, page })}`), [c.id, status, step, q, page]);
  const counts = list.data?.counts || {};

  return (
    <>
      <div className="row wrap mb">
        <div className="chips">
          {SENT_FILTERS.map(([k, l]) => (
            <button key={k} className={`chip ${status === k ? 'on' : ''}`} onClick={() => { setStatus(k); setPage(1); }}>{l}<span className="n">{num(counts[k])}</span></button>
          ))}
        </div>
        <div className="spacer" />
        <select className="select" style={{ width: 170, height: 30 }} value={step} onChange={(e) => { setStep(e.target.value); setPage(1); }}>
          <option value="">All emails</option>
          {c.steps.map((st, i) => <option key={st.id} value={st.step_number}>#{st.step_number} {i === 0 ? 'First email' : `Follow-up ${i}`}</option>)}
        </select>
        <div className="search-wrap" style={{ width: 230 }}>
          <Search size={15} />
          <input className="input search" placeholder="Search person or subject" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
        </div>
      </div>
      <div className="card">
        {list.loading && !list.data ? <Loading /> : !list.data?.rows.length ? (
          <Empty icon={Send} title={status === 'all' && !step && !q ? 'Nothing sent yet' : 'No emails match'}>
            {status === 'all' && !step && !q ? 'Emails appear here as soon as the campaign sends them.' : 'Try another filter.'}
          </Empty>
        ) : (
          <>
            <div className="table-wrap">
              <table>
                <thead><tr><th>To</th><th>Email</th><th>Status</th><th>Sent</th><th className="num">Opens</th><th className="num">Clicks</th><th>From</th></tr></thead>
                <tbody>
                  {list.data.rows.map((m) => (
                    <tr key={m.id} className="clickable" onClick={() => setOpen(m.id)}>
                      <td><div className="person"><b>{fullName({ ...m, email: m.to_email })}</b><span>{m.to_email}{m.company ? ` · ${m.company}` : ''}</span></div></td>
                      <td><div className="person"><b className="truncate" style={{ maxWidth: 240, fontWeight: 500 }}>{m.subject}</b><span>#{m.step_number} · {m.step_number === 1 ? 'First email' : `Follow-up ${m.step_number - 1}`}</span></div></td>
                      <td>{messageBadges(m)}{(m.bounce_reason || m.error) && <div className="faint small truncate" style={{ maxWidth: 200 }} title={m.bounce_reason || m.error}>{m.bounce_reason || m.error}</div>}</td>
                      <td className="nowrap" title={fmtDate(m.sent_at)}>{timeAgo(m.sent_at)}</td>
                      <td className="num">{m.open_count || <span className="faint">0</span>}</td>
                      <td className="num">{m.click_count || <span className="faint">0</span>}</td>
                      <td className="faint small">{m.mailbox_email}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pager page={page} limit={list.data.limit} total={list.data.total} onPage={setPage} />
          </>
        )}
      </div>
      {open && <MessageModal c={c} id={open} onClose={() => setOpen(null)} />}
    </>
  );
}

const EVENT_TEXT = {
  sent: 'Sent', open: 'Opened', click: 'Clicked a link', reply: 'Replied', auto_reply: 'Out-of-office reply',
  bounce: 'Bounced', soft_bounce: 'Temporary bounce', unsubscribe: 'Unsubscribed', failed: 'Send failed',
};

function MessageModal({ c, id, onClose }) {
  const d = useLoad(() => api.get(`/campaigns/${c.id}/messages/${id}`), [id]);
  const m = d.data?.message;
  return (
    <Modal wide title={m ? m.subject : 'Email'} onClose={onClose}>
      {d.loading ? <Loading /> : d.error ? <ErrorBox error={d.error} /> : (
        <>
          <div className="email-preview-head" style={{ border: '1px solid var(--border)', borderRadius: 9, marginBottom: 14 }}>
            <div><span className="faint">From:</span> {m.from_name ? `${m.from_name} <${m.mailbox_email}>` : m.mailbox_email}</div>
            <div><span className="faint">To:</span> <Link to={`/contacts/${m.contact_id}`}>{fullName({ ...m, email: m.to_email })}</Link> &lt;{m.to_email}&gt;</div>
            <div><span className="faint">Email:</span> #{m.step_number} {m.step_number === 1 ? 'First email' : `Follow-up ${m.step_number - 1}`} · sent {fmtDate(m.sent_at)}</div>
            <div className="row" style={{ marginTop: 6 }}>{messageBadges(m)}</div>
          </div>
          <div className="grid grid-2">
            <div>
              <h3 style={{ marginBottom: 8 }}>What happened</h3>
              <ul className="feed card" style={{ boxShadow: 'none' }}>
                {d.data.events.map((ev) => (
                  <li key={ev.id}>
                    <div className="feed-text">
                      <b>{EVENT_TEXT[ev.type] || ev.type}</b>
                      {ev.type === 'click' && ev.meta?.url && <div className="faint small truncate"><ExternalLink size={11} /> {ev.meta.url}</div>}
                      {(ev.type === 'bounce' || ev.type === 'soft_bounce') && ev.meta?.reason && <div className="faint small">{ev.meta.reason}</div>}
                      {ev.type === 'failed' && ev.meta?.error && <div className="faint small">{ev.meta.error}</div>}
                      {ev.type === 'open' && ev.meta?.proxy === 'gmail' && <div className="faint small">via Gmail</div>}
                    </div>
                    <span className="feed-time">{fmtDate(ev.created_at)}</span>
                  </li>
                ))}
                {!d.data.events.length && <li className="muted">Nothing recorded yet.</li>}
              </ul>
              {d.data.replies.map((r) => (
                <div key={r.id} className="card mt" style={{ boxShadow: 'none' }}>
                  <div className="card-head"><b className="small">{r.is_auto_reply ? 'Out-of-office reply' : 'Their reply'}</b><span className="faint small">{fmtDate(r.received_at)}</span></div>
                  <div className="card-body small" style={{ whiteSpace: 'pre-wrap' }}>{r.body_text.slice(0, 2000)}</div>
                </div>
              ))}
            </div>
            <div>
              <h3 style={{ marginBottom: 8 }}>The email they received</h3>
              <div className="email-preview"><div className="email-preview-body" dangerouslySetInnerHTML={{ __html: m.body_html.replace(/<img[^>]*\/t\/o\/[^>]*>/g, '') }} /></div>
            </div>
          </div>
        </>
      )}
    </Modal>
  );
}

/* ================= Contacts in campaign ================= */
const FILTERS = [
  ['all', 'All', 'enrolled'], ['active', 'In sequence', 'active'], ['not_opened', 'Not opened'], ['opened_no_reply', 'Opened, no reply'],
  ['clicked', 'Clicked', 'clicked'], ['replied', 'Replied', 'replied'], ['bounced', 'Bounced', 'bounced'],
  ['unsubscribed', 'Unsubscribed', 'unsubscribed'], ['completed', 'Finished', 'completed'], ['failed', 'Failed', 'failed'],
];

function ContactsTab({ c, onChange, onAdd, initialFilter = 'all' }) {
  const [filter, setFilter] = useState(initialFilter);
  const [writing, setWriting] = useState(null); // index into the current page
  const manual = c.kind === 'manual';
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const q = useDebounced(search);
  const list = useLoad(() => api.get(`/campaigns/${c.id}/enrollments${qs({ filter, search: q, page })}`), [c.id, filter, q, page]);
  const [menu, setMenu] = useState(null);
  const toast = useToast();
  const total = c.steps.length;

  async function act(e, action) {
    setMenu(null);
    if (action === 'remove' && !confirm(`Remove ${e.email} from this campaign?`)) return;
    try {
      await api.post(`/campaigns/${c.id}/enrollments/${e.id}/${action}`);
      list.reload(); onChange();
    } catch (err) { toast(err.message, 'error'); }
  }

  return (
    <>
      <div className="row wrap mb">
        <div className="chips">
          {[...FILTERS.slice(0, 1), ...(manual ? [['needs_emails', 'Needs emails']] : [['own_emails', 'Own emails']]), ...FILTERS.slice(1)].map(([k, label, statKey]) => (
            <button key={k} className={`chip ${filter === k ? 'on' : ''}`} onClick={() => { setFilter(k); setPage(1); }}>
              {label}{statKey && <span className="n">{num(c.stats[statKey])}</span>}
            </button>
          ))}
        </div>
        <div className="spacer" />
        <div className="search-wrap" style={{ width: 240 }}>
          <Search size={15} />
          <input className="input search" placeholder="Search contacts" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
        </div>
      </div>
      <div className="card">
        {list.loading && !list.data ? <Loading /> : !list.data?.rows.length ? (
          <Empty title={filter === 'all' ? 'No contacts in this campaign' : 'Nobody here'} action={filter === 'all' && <button className="btn primary" onClick={onAdd}><UserPlus size={15} />Add contacts</button>}>
            {filter === 'all' ? 'Add contacts to start sending.' : 'No contacts match this filter yet.'}
          </Empty>
        ) : (
          <>
            <div className="table-wrap">
              <table>
                <thead><tr>
                  <th>Contact</th><th>Status</th><th>Emails</th><th>Progress</th><th>Last sent</th><th>Next email</th>
                  <th className="num">Opens</th><th className="num">Clicks</th><th>Sending from</th><th />
                </tr></thead>
                <tbody>
                  {list.data.rows.map((e) => (
                    <tr key={e.id}>
                      <td><Link to={`/contacts/${e.contact_id}`} className="person"><b>{fullName(e)}</b><span>{e.email}{e.company ? ` · ${e.company}` : ''}</span></Link></td>
                      <td>
                        <Badge status={e.status} />
                        {e.replied_at && e.status !== 'replied' && <> <Badge color="green">replied</Badge></>}
                        {e.status === 'bounced' && e.bounce_reason && <div className="faint small truncate" style={{ maxWidth: 200 }} title={e.bounce_reason}>{e.bounce_reason}</div>}
                      </td>
                      <td className="nowrap">
                        {manual ? (
                          e.needs_emails
                            ? <>
                                <button className="btn sm primary" onClick={() => setWriting(list.data.rows.indexOf(e))}><PenLine size={13} />Write emails</button>
                                {e.own_steps > 0 && <div className="faint small">{e.own_steps} of {total} written</div>}
                              </>
                            : <button className="btn sm ghost" onClick={() => setWriting(list.data.rows.indexOf(e))} title="View or edit"><CheckCircle2 size={14} color="var(--green)" />Written</button>
                        ) : (
                          e.own_steps
                            ? <button className="btn sm ghost" onClick={() => setWriting(list.data.rows.indexOf(e))}><PenLine size={13} />Own ({e.own_steps}/{total})</button>
                            : <button className="btn sm ghost faint" onClick={() => setWriting(list.data.rows.indexOf(e))} title="Rewrite this person's emails yourself">{c.kind === 'personalized' ? 'Personal' : 'Template'}</button>
                        )}
                        {e.waiting_for_emails && <div className="faint small">waiting for you</div>}
                      </td>
                      <td className="nowrap">{e.current_step} / {total}</td>
                      <td className="nowrap" title={fmtDate(e.last_sent_at)}>{timeAgo(e.last_sent_at)}</td>
                      <td className="nowrap" title={fmtDate(e.next_send_at)}>{e.status === 'active' && e.next_send_at ? timeAgo(e.next_send_at) : '—'}</td>
                      <td className="num" title={e.last_opened_at ? `Last opened ${fmtDate(e.last_opened_at)}` : 'Not opened'}>
                        {e.opens ? <b>{e.opens}</b> : <span className="faint">0</span>}
                      </td>
                      <td className="num">{e.clicks ? <b>{e.clicks}</b> : <span className="faint">0</span>}</td>
                      <td className="faint small">{e.mailbox_email || '—'}</td>
                      <td style={{ position: 'relative' }}>
                        <button className="icon-btn" onClick={() => setMenu(menu === e.id ? null : e.id)}><MoreHorizontal size={16} /></button>
                        {menu === e.id && (
                          <RowMenu onClose={() => setMenu(null)} items={[
                            [manual ? 'Write / edit emails' : 'Write own emails for this person', () => { setMenu(null); setWriting(list.data.rows.indexOf(e)); }],
                            e.status === 'active' && ['Pause for this person', () => act(e, 'pause')],
                            ['paused', 'failed', 'stopped'].includes(e.status) && ['Resume', () => act(e, 'resume')],
                            !e.replied_at && ['Mark as replied (stops follow-ups)', () => act(e, 'mark-replied')],
                            ['Remove from campaign', () => act(e, 'remove'), true],
                          ].filter(Boolean)} />
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pager page={page} limit={list.data.limit} total={list.data.total} onPage={setPage} />
          </>
        )}
      </div>
      {writing !== null && list.data?.rows[writing] && (
        <WriteEmailsModal
          c={c}
          enrollment={list.data.rows[writing]}
          position={{ index: writing, count: list.data.rows.length }}
          onNext={writing < list.data.rows.length - 1 ? () => setWriting(writing + 1) : null}
          onClose={() => { setWriting(null); list.reload(); onChange(); }}
        />
      )}
    </>
  );
}

/* ================= Write one contact's emails yourself ================= */
function WriteEmailsModal({ c, enrollment, position, onNext, onClose }) {
  const data = useLoad(() => api.get(`/campaigns/${c.id}/enrollments/${enrollment.id}/emails`), [enrollment.id]);
  const [steps, setSteps] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const toast = useToast();
  const manual = c.kind === 'manual';

  useEffect(() => {
    if (data.data) setSteps(data.data.steps.map((st) => ({ subject: st.own?.subject || '', body: st.own?.body || '' })));
    setError(null);
  }, [data.data]);

  const set = (i, patch) => setSteps(steps.map((x, j) => (j === i ? { ...x, ...patch } : x)));

  async function save(andNext) {
    setBusy(true); setError(null);
    try {
      const r = await api.put(`/campaigns/${c.id}/enrollments/${enrollment.id}/emails`, { steps });
      toast(manual && !r.complete ? `Saved ${r.own_steps} of ${r.total} emails for ${enrollment.email}. Nothing is sent to them until all are written.` : `Saved emails for ${enrollment.email}`);
      if (andNext && onNext) onNext(); else onClose();
    } catch (err) { setError(err); } finally { setBusy(false); }
  }

  const d = data.data;
  const name = d ? fullName(d.contact) : enrollment.email;
  return (
    <Modal wide title={`Emails for ${name}`} onClose={onClose} footer={<>
      <span className="faint small" style={{ marginRight: 'auto' }}>Contact {position.index + 1} of {position.count} on this page</span>
      <button className="btn" onClick={onClose}>Cancel</button>
      <button className="btn" disabled={busy || !steps} onClick={() => save(false)}><Save size={15} />Save</button>
      {onNext && <button className="btn primary" disabled={busy || !steps} onClick={() => save(true)}>Save &amp; next contact<ChevronRight size={15} /></button>}
    </>}>
      {data.loading || !steps ? <Loading /> : data.error ? <ErrorBox error={data.error} /> : (
        <>
          <div className="row mb" style={{ gap: 6 }}>
            <span className="muted">{d.contact.email}</span>
            {d.contact.title && <span className="faint">· {d.contact.title}</span>}
            {d.contact.company && <span className="faint">· {d.contact.company}</span>}
          </div>
          {manual
            ? <p className="muted small" style={{ marginTop: 0 }}>Write every email for this person (you can save and finish later; nothing is sent to them until all are written). Follow-ups only go out if they haven't replied. You can still use {'{{first_name}}'} and other variables if you like.</p>
            : <p className="muted small" style={{ marginTop: 0 }}>Leave an email empty to send the {c.kind === 'personalized' ? 'approved personal' : 'template'} version (shown in grey). Write something to send your own version to this person only.</p>}
          <ErrorBox error={error} />
          {d.steps.map((st, i) => {
            const label = i === 0 ? 'First email' : `Follow-up ${i}`;
            const when = i === 0 ? (st.delay_days ? `${st.delay_days} day(s) after being added` : 'right away') : `${st.delay_days} day(s) later, if no reply`;
            if (st.sent) {
              return (
                <div key={i} className="own-step sent">
                  <div className="own-step-head"><div className="step-num">{i + 1}</div><b>{label}</b><Badge color="green">sent {timeAgo(st.sent.sent_at)}</Badge></div>
                  <div className="small"><b>{st.sent.subject}</b></div>
                  <div className="faint small">Already sent, so it can't be changed.</div>
                </div>
              );
            }
            const tpl = st.template;
            return (
              <div key={i} className="own-step">
                <div className="own-step-head">
                  <div className="step-num">{i + 1}</div><b>{label}</b><span className="faint small">{when}</span>
                  <div className="spacer" />
                  {!manual && tpl && !steps[i].body && <button className="btn sm ghost" onClick={() => set(i, { subject: st.needs_subject ? tpl.subject : '', body: tpl.body })}><Pencil size={13} />Start from {c.kind === 'personalized' ? 'their email' : 'template'}</button>}
                  {!manual && steps[i].body && <button className="btn sm ghost" onClick={() => set(i, { subject: '', body: '' })}><Undo2 size={13} />Use {c.kind === 'personalized' ? 'their email' : 'template'}</button>}
                </div>
                {st.needs_subject
                  ? <input className="input mb" placeholder={tpl?.subject ? `Subject (template: ${tpl.subject})` : 'Subject'} value={steps[i].subject} onChange={(e) => set(i, { subject: e.target.value })} />
                  : <div className="faint small mb">Sent as a reply in the same thread (subject “Re: …”).</div>}
                <textarea className="textarea" rows={i === 0 ? 7 : 5} placeholder={tpl?.body || (i === 0 ? `Hi ${d.contact.first_name || 'there'},\n\n…` : 'Write this follow-up…')} value={steps[i].body} onChange={(e) => set(i, { body: e.target.value })} />
              </div>
            );
          })}
        </>
      )}
    </Modal>
  );
}

function RowMenu({ items, onClose }) {
  const ref = useRef();
  useEffect(() => {
    const h = (ev) => ref.current && !ref.current.contains(ev.target) && onClose();
    setTimeout(() => document.addEventListener('mousedown', h));
    return () => document.removeEventListener('mousedown', h);
  }, [onClose]);
  return (
    <div ref={ref} className="card" style={{ position: 'absolute', right: 10, top: 36, zIndex: 10, minWidth: 230, padding: 4, boxShadow: 'var(--shadow-lg)' }}>
      {items.map(([label, fn, danger]) => (
        <button key={label} className={`btn ghost sm ${danger ? 'danger' : ''}`} style={{ width: '100%', justifyContent: 'flex-start' }} onClick={fn}>{label}</button>
      ))}
    </div>
  );
}

/* ================= Sequence editor ================= */
function SequenceTab({ c, onSaved }) {
  if (c.kind !== 'standard') return <PersonalTiming c={c} onSaved={onSaved} />;
  return <TemplateSequence c={c} onSaved={onSaved} />;
}

function PersonalTiming({ c, onSaved }) {
  const manual = c.kind === 'manual';
  const [delays, setDelays] = useState(c.steps.map((s) => s.delay_days));
  const toast = useToast();
  async function save() {
    try {
      const steps = delays.map((d, i) => ({ ...(c.steps[i] || { subject: '', body: '', thread_reply: true }), delay_days: d }));
      const d = await api.put(`/campaigns/${c.id}`, { steps });
      onSaved(d); toast('Timing saved');
    } catch (err) { toast(err.message, 'error'); }
  }
  return (
    <div className="card" style={{ maxWidth: 640 }}>
      <div className="card-head"><h2>Timing</h2></div>
      <div className="card-body">
        {manual
          ? <p className="muted" style={{ marginTop: 0 }}>You write the text of every email per contact (Contacts tab → <b>Write emails</b>). Here you choose how many follow-ups there are and when each one goes out. Follow-ups stop as soon as someone replies.</p>
          : <p className="muted" style={{ marginTop: 0 }}>The text of each email is personal and approved per contact in <Link to="/ai?tab=emails">AI research → Personal emails</Link>. Here you only set when each one goes out.</p>}
        {delays.map((delay, i) => (
          <div key={i} className="row" style={{ marginBottom: 10 }}>
            <div className="step-num">{i + 1}</div>
            <b style={{ width: 150 }}>{i === 0 ? 'First email' : `Follow-up ${i}`}</b>
            <input className="input" type="number" min="0" style={{ width: 80 }} value={delay} onChange={(e) => setDelays(delays.map((d, j) => (j === i ? Number(e.target.value) : d)))} />
            <span className="muted small">{i === 0 ? 'days after being added' : 'days after the previous email, if no reply'}</span>
            {manual && i > 0 && i === delays.length - 1 && <button className="icon-btn" title="Remove this follow-up" onClick={() => setDelays(delays.slice(0, -1))}><Trash2 size={15} /></button>}
          </div>
        ))}
        <div className="row mt">
          {manual && delays.length < 10 && <button className="btn" onClick={() => setDelays([...delays, 3])}><Plus size={15} />Add a follow-up</button>}
          <button className="btn primary" onClick={save}><Save size={15} />Save timing</button>
        </div>
        {manual && delays.length > c.steps.length && <p className="faint small">After saving, write the new follow-up for each contact too.</p>}
      </div>
    </div>
  );
}

function TemplateSequence({ c, onSaved }) {
  const [steps, setSteps] = useState(c.steps.length ? c.steps.map((s) => ({ ...s })) : [{ delay_days: 0, subject: '', body: '', thread_reply: true }]);
  const [aiOpen, setAiOpen] = useState(false);
  const [aiWritten, setAiWritten] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [preview, setPreview] = useState(null);
  const [testing, setTesting] = useState(null);
  const refs = useRef({});
  const toast = useToast();

  const update = (i, patch) => { setSteps((s) => s.map((x, j) => (j === i ? { ...x, ...patch } : x))); setDirty(true); };
  const insertVar = (i, field, v) => {
    const el = refs.current[`${i}-${field}`];
    const token = `{{${v}}}`;
    const val = steps[i][field] || '';
    const pos = el ? el.selectionStart : val.length;
    update(i, { [field]: val.slice(0, pos) + token + val.slice(pos) });
    setTimeout(() => { if (el) { el.focus(); el.selectionStart = el.selectionEnd = pos + token.length; } });
  };

  async function save() {
    setSaving(true);
    try {
      const d = await api.put(`/campaigns/${c.id}`, { steps, ai_written: aiWritten });
      onSaved(d); setSteps(d.steps.map((s) => ({ ...s }))); setDirty(false);
      toast(aiWritten ? 'Saved. Review the emails on the Emails tab and approve them before launching.' : 'Sequence saved');
      setAiWritten(false);
      return true;
    } catch (err) { toast(err.message, 'error'); return false; } finally { setSaving(false); }
  }

  async function openPreview(stepNumber) {
    if (dirty && !(await save())) return;
    try { setPreview({ step: stepNumber, ...(await api.get(`/campaigns/${c.id}/preview?step=${stepNumber}`)) }); } catch (err) { toast(err.message, 'error'); }
  }

  return (
    <div className="grid grid-main">
      <div>
        {c.status === 'active' && <Alert type="info">This campaign is running. Changes apply to emails that haven't been sent yet.</Alert>}
        <div className="seq">
          {steps.map((s, i) => (
            <div key={i}>
              {i > 0 && (
                <div className="seq-wait">
                  <Clock size={15} /> Wait
                  <input className="input" type="number" min="0" value={s.delay_days} onChange={(e) => update(i, { delay_days: e.target.value })} />
                  days, then if no reply:
                </div>
              )}
              {i === 0 && <div className="faint small" style={{ marginBottom: 8 }}>Sent as soon as a contact is added (inside your sending window)</div>}
              <div className="seq-step">
                <div className="seq-step-head">
                  <div className="step-num">{i + 1}</div>
                  <b>{i === 0 ? 'First email' : `Follow-up ${i}`}</b>
                  <div className="spacer" />
                  <button className="btn sm ghost" onClick={() => openPreview(i + 1)}><Eye size={14} />Preview</button>
                  <button className="btn sm ghost" onClick={async () => { if (dirty && !(await save())) return; setTesting(i + 1); }}><FlaskConical size={14} />Send test</button>
                  {steps.length > 1 && <button className="icon-btn" title="Delete step" onClick={() => { setSteps(steps.filter((_, j) => j !== i)); setDirty(true); }}><Trash2 size={15} /></button>}
                </div>
                <div className="card-body">
                  {i > 0 && (
                    <Check checked={s.thread_reply} onChange={(v) => update(i, { thread_reply: v })}
                      label="Send as a reply in the same thread" hint='Subject becomes "Re: <first subject>". Usually gets more replies.' />
                  )}
                  {(i === 0 || !s.thread_reply) && (
                    <Field label="Subject">
                      <input className="input" ref={(el) => (refs.current[`${i}-subject`] = el)} value={s.subject} onChange={(e) => update(i, { subject: e.target.value })} placeholder="Quick question, {{first_name}}" />
                    </Field>
                  )}
                  <Field label="Body">
                    <textarea className="textarea" rows={9} ref={(el) => (refs.current[`${i}-body`] = el)} value={s.body} onChange={(e) => update(i, { body: e.target.value })} />
                    <div className="vars">
                      {VARIABLES.map((v) => <button key={v} type="button" className="var-btn" onClick={() => insertVar(i, 'body', v)}>{`{{${v}}}`}</button>)}
                    </div>
                  </Field>
                </div>
              </div>
            </div>
          ))}
        </div>
        <div className="row mt">
          <button className="btn" onClick={() => { setSteps([...steps, { delay_days: 3, subject: '', body: '', thread_reply: true }]); setDirty(true); }}><Plus size={15} />Add follow-up</button>
          <button className="btn" onClick={() => setAiOpen(true)}><Sparkles size={15} />Write with AI</button>
          <div className="spacer" />
          {dirty && <span className="faint small">Unsaved changes</span>}
          <button className="btn primary" onClick={save} disabled={saving || !dirty}><Save size={15} />{saving ? 'Saving…' : 'Save sequence'}</button>
        </div>
      </div>

      <div>
        <div className="card" style={{ position: 'sticky', top: 20 }}>
          <div className="card-head"><h2>Writing tips</h2></div>
          <div className="card-body small" style={{ lineHeight: 1.65 }}>
            <p style={{ marginTop: 0 }}><b>Variables:</b> <code>{'{{first_name}}'}</code> is replaced by each contact's data. Add a fallback with a pipe: <code>{'{{first_name|there}}'}</code>. Any extra CSV column works too, e.g. <code>{'{{industry}}'}</code>.</p>
            <p><b>Spintax:</b> <code>{'{Hi|Hello|Hey}'}</code> picks one at random, so emails aren't identical.</p>
            <p><b>Links:</b> paste a URL, or write <code>[text](https://url)</code>. Links are click-tracked.</p>
            <p><b>Signature</b> and an unsubscribe link are added automatically (set them in Mailboxes and Settings).</p>
            <p style={{ marginBottom: 0 }}><b>Deliverability:</b> keep it short and plain, 1–2 links max, no images or attachments, and ask one simple question.</p>
          </div>
        </div>
      </div>

      {preview && (
        <Modal wide title={`Preview: email ${preview.step}`} onClose={() => setPreview(null)}>
          {preview.missing.length > 0 && <Alert type="warn">This contact has no value for: {preview.missing.map((m) => <code key={m} style={{ marginRight: 4 }}>{m}</code>)}. Add a fallback like <code>{`{{${preview.missing[0]}|...}}`}</code>.</Alert>}
          <div className="email-preview">
            <div className="email-preview-head">
              <div><span className="faint">From:</span> {preview.from || <i className="faint">no mailbox selected</i>}</div>
              <div><span className="faint">To:</span> {fullName(preview.contact)} &lt;{preview.contact.email}&gt;</div>
              <div><span className="faint">Subject:</span> <b>{preview.step > 1 && steps[preview.step - 1]?.thread_reply ? `Re: ${preview.subject || '(first email subject)'}` : preview.subject}</b></div>
            </div>
            <div className="email-preview-body" dangerouslySetInnerHTML={{ __html: preview.html }} />
          </div>
          <p className="faint small">Shown with the first contact in this campaign (or sample data). Spintax picks change every time.</p>
        </Modal>
      )}
      {testing && <TestSendModal c={c} step={testing} onClose={() => setTesting(null)} />}
      {aiOpen && <AiWriteModal c={c} onClose={() => setAiOpen(false)} onDone={(newSteps) => { setSteps(newSteps); setDirty(true); setAiWritten(true); setAiOpen(false); toast('AI draft added. Edit it, click Save sequence, then approve it on the Emails tab.'); }} />}
    </div>
  );
}

function AiWriteModal({ c, onClose, onDone }) {
  const briefs = useLoad(() => api.get('/ai/briefs'), []);
  const [briefId, setBriefId] = useState(String(c.brief_id || localStorage.getItem('brief_id') || ''));
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  async function write() {
    setBusy(true);
    try {
      const r = await api.post('/ai/general-sequence', { brief_id: Number(briefId), audience_note: note });
      if (!c.brief_id) await api.put(`/campaigns/${c.id}`, { brief_id: Number(briefId) });
      onDone(r.steps);
    } catch (err) { toast(err.message, 'error'); } finally { setBusy(false); }
  }
  return (
    <Modal title="Write this sequence with AI" onClose={onClose} footer={<>
      <button className="btn" onClick={onClose}>Cancel</button>
      <button className="btn primary" onClick={write} disabled={busy || !briefId}>{busy ? 'Writing…' : <><Sparkles size={15} />Write first email + 3 follow-ups</>}</button>
    </>}>
      <Alert type="info">The AI writes one sequence for everyone in this campaign, using {'{{first_name|there}}'} and {'{{company|your team}}'} so it works even when you only have an email address. It replaces the emails in the editor (nothing is saved or sent until you click Save).</Alert>
      <Field label="Brief (what you are marketing)">
        <select className="select" value={briefId} onChange={(e) => setBriefId(e.target.value)}>
          <option value="">Choose a brief…</option>
          {(briefs.data || []).map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
        </select>
      </Field>
      {!briefs.loading && !briefs.data?.length && <Alert type="warn">No briefs yet. <Link to="/ai?tab=briefs">Create one</Link> first.</Alert>}
      <Field label="Anything about these readers? (optional)" hint="e.g. 'Mostly solo doctors with Gmail addresses'"><input className="input" value={note} onChange={(e) => setNote(e.target.value)} /></Field>
    </Modal>
  );
}

function TestSendModal({ c, step, onClose }) {
  const [to, setTo] = useState('');
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  async function send() {
    setBusy(true);
    try { await api.post(`/campaigns/${c.id}/test`, { to, step }); toast(`Test sent to ${to}`); onClose(); } catch (err) { toast(err.message, 'error'); } finally { setBusy(false); }
  }
  return (
    <Modal title={`Send test of email ${step}`} onClose={onClose} footer={<>
      <button className="btn" onClick={onClose}>Cancel</button>
      <button className="btn primary" onClick={send} disabled={busy || !to}>{busy ? 'Sending…' : 'Send test'}</button>
    </>}>
      <Field label="Send to" hint="Uses the first contact's data and your first selected mailbox. Test emails aren't tracked.">
        <input className="input" type="email" value={to} onChange={(e) => setTo(e.target.value)} placeholder="you@gmail.com" autoFocus />
      </Field>
    </Modal>
  );
}

/* ================= Settings ================= */
function SettingsTab({ c, onSaved }) {
  const [s, setS] = useState({
    name: c.name, description: c.description || '', brief_id: c.brief_id || null, timezone: c.timezone, send_days: c.send_days, start_hour: c.start_hour, end_hour: c.end_hour,
    track_opens: c.track_opens, track_clicks: c.track_clicks, stop_on_reply: c.stop_on_reply, include_unsubscribe: c.include_unsubscribe,
    unsubscribe_text: c.unsubscribe_text, max_bounce_rate: c.max_bounce_rate, mailbox_ids: c.mailbox_ids,
  });
  const mailboxes = useLoad(() => api.get('/mailboxes'), []);
  const [saving, setSaving] = useState(false);
  const toast = useToast();
  const navigate = useNavigate();
  const set = (patch) => setS((x) => ({ ...x, ...patch }));
  const toggleIn = (arr, v) => (arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v].sort((a, b) => a - b));

  async function save() {
    setSaving(true);
    try { onSaved(await api.put(`/campaigns/${c.id}`, { ...s, max_bounce_rate: Number(s.max_bounce_rate) })); toast('Settings saved'); } catch (err) { toast(err.message, 'error'); } finally { setSaving(false); }
  }
  async function remove() {
    if (!confirm(`Delete "${c.name}" and all its stats? This can't be undone.`)) return;
    await api.del(`/campaigns/${c.id}`);
    navigate('/campaigns');
  }

  return (
    <div className="grid grid-2">
      <div className="card"><div className="card-body">
        <Field label="Campaign name"><input className="input" value={s.name} onChange={(e) => set({ name: e.target.value })} /></Field>
        <BriefSelect value={s.brief_id} onChange={(v) => set({ brief_id: v })} disabled={c.kind === 'personalized'} />
        <Field label="What is this campaign for?" hint="Who you're targeting and what you want, e.g. 'SaaS founders in UAE — book a 15-min demo'.">
          <textarea className="textarea" rows={3} value={s.description} onChange={(e) => set({ description: e.target.value })} />
        </Field>
        <div className="form-section">Send from</div>
        {mailboxes.data?.length ? mailboxes.data.map((m) => (
          <Check key={m.id} checked={s.mailbox_ids.includes(m.id)} onChange={() => set({ mailbox_ids: toggleIn(s.mailbox_ids, m.id) })}
            label={`${m.from_name || m.name} <${m.email}>`} hint={`${m.effective_limit}/day${m.is_active ? '' : ' · disabled'}${m.last_error ? ' · has an error' : ''}`} />
        )) : <Alert type="warn">No mailboxes yet. <Link to="/mailboxes">Add one first</Link>.</Alert>}
        <p className="hint">With several mailboxes, new contacts are spread across them. Follow-ups always come from the same mailbox as the first email.</p>

        <div className="form-section">Sending window</div>
        <Field label="Timezone" hint="Use your recipients' timezone, so emails land during their workday.">
          <select className="select" value={s.timezone} onChange={(e) => set({ timezone: e.target.value })}>
            {TIMEZONES.map((t) => <option key={t}>{t}</option>)}
          </select>
        </Field>
        <Field label="Days">
          <div className="day-pick">
            {DAYS.map((d, i) => <button type="button" key={d} className={s.send_days.includes(i) ? 'on' : ''} onClick={() => set({ send_days: toggleIn(s.send_days, i) })}>{d}</button>)}
          </div>
        </Field>
        <div className="form-grid">
          <Field label="From">
            <select className="select" value={s.start_hour} onChange={(e) => set({ start_hour: Number(e.target.value) })}>
              {Array.from({ length: 24 }, (_, h) => <option key={h} value={h}>{String(h).padStart(2, '0')}:00</option>)}
            </select>
          </Field>
          <Field label="Until">
            <select className="select" value={s.end_hour} onChange={(e) => set({ end_hour: Number(e.target.value) })}>
              {Array.from({ length: 24 }, (_, h) => h + 1).map((h) => <option key={h} value={h}>{h === 24 ? '24:00 (midnight)' : `${String(h).padStart(2, '0')}:00`}</option>)}
            </select>
          </Field>
        </div>
      </div></div>

      <div>
        <div className="card mb"><div className="card-body">
          <div className="form-section" style={{ marginTop: 0 }}>Tracking</div>
          <Check checked={s.track_opens} onChange={(v) => set({ track_opens: v })} label="Track opens" hint="Adds an invisible 1×1 image. Turning this off can slightly improve deliverability." />
          <Check checked={s.track_clicks} onChange={(v) => set({ track_clicks: v })} label="Track link clicks" hint="Links go through your tracking domain first." />
          <div className="form-section">Behaviour</div>
          <Check checked={s.stop_on_reply} onChange={(v) => set({ stop_on_reply: v })} label="Stop follow-ups when someone replies" hint="Also stops them in your other campaigns. Out-of-office replies don't count." />
          <Check checked={s.include_unsubscribe} onChange={(v) => set({ include_unsubscribe: v })} label="Include an unsubscribe link" hint="Strongly recommended, and legally required in many countries." />
          {s.include_unsubscribe && <Field label="Unsubscribe link text"><input className="input" value={s.unsubscribe_text} onChange={(e) => set({ unsubscribe_text: e.target.value })} /></Field>}
          <Field label="Auto-pause if bounce rate goes above (%)" hint="Checked after 20 emails. Protects your domain's reputation.">
            <input className="input" type="number" min="1" max="100" step="0.5" value={s.max_bounce_rate} onChange={(e) => set({ max_bounce_rate: e.target.value })} />
          </Field>
          <button className="btn primary" onClick={save} disabled={saving}><Save size={15} />{saving ? 'Saving…' : 'Save settings'}</button>
        </div></div>
        <div className="card"><div className="card-body row">
          <div><h3>Delete campaign</h3><p className="faint small" style={{ margin: '4px 0 0' }}>Removes the campaign and its stats. Contacts stay.</p></div>
          <div className="spacer" />
          <button className="btn danger" onClick={remove}><Trash2 size={15} />Delete</button>
        </div></div>
      </div>
    </div>
  );
}

function BriefSelect({ value, onChange, disabled }) {
  const briefs = useLoad(() => api.get('/ai/briefs'), []);
  return (
    <Field label="Brief" hint={disabled ? 'Personal-email campaigns stay linked to the brief their emails were written for.' : 'Used when you click “Write with AI”.'}>
      <select className="select" value={value || ''} onChange={(e) => onChange(e.target.value ? Number(e.target.value) : null)} disabled={disabled}>
        <option value="">No brief</option>
        {(briefs.data || []).map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
      </select>
    </Field>
  );
}

/* ================= Add contacts ================= */
function AddContactsModal({ c, onClose, onDone }) {
  const [mode, setMode] = useState('csv');
  const [tag, setTag] = useState('');
  const [file, setFile] = useState(null);
  const [importTag, setImportTag] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const tags = useLoad(() => api.get('/contacts/tags'), []);
  const toast = useToast();

  async function submit() {
    setBusy(true);
    try {
      if (mode === 'csv') {
        const fd = new FormData();
        fd.append('file', file);
        fd.append('campaign_id', c.id);
        if (importTag) fd.append('tags', importTag);
        setResult(await api.post('/contacts/import', fd));
      } else {
        const r = await api.post(`/campaigns/${c.id}/enroll`, mode === 'tag' ? { tag } : { all: true });
        toast(`${r.added} contact${r.added === 1 ? '' : 's'} added`);
        onDone();
      }
    } catch (err) { toast(err.message, 'error'); } finally { setBusy(false); }
  }

  if (c.kind === 'personalized') {
    const addApproved = async () => {
      setBusy(true);
      try { const r = await api.post(`/campaigns/${c.id}/enroll`, { approved_drafts: true }); toast(`${r.added} contact(s) added`); onDone(); } catch (err) { toast(err.message, 'error'); } finally { setBusy(false); }
    };
    return (
      <Modal title="Add contacts" onClose={onClose} footer={<>
        <button className="btn" onClick={onClose}>Cancel</button>
        <button className="btn primary" onClick={addApproved} disabled={busy || !c.approved_waiting}>Add {c.approved_waiting} approved contact(s)</button>
      </>}>
        <p style={{ marginTop: 0 }}>Only people whose personal emails you approved can join this campaign.</p>
        <p className="muted">{c.approved_waiting ? `${c.approved_waiting} contact(s) with approved emails for “${c.brief?.name}” are waiting.` : 'Nobody is waiting right now.'} To add more, approve their emails in <Link to="/ai?tab=emails">AI research → Personal emails</Link>.</p>
      </Modal>
    );
  }

  if (result) {
    return (
      <Modal title="Import finished" onClose={onDone} footer={<button className="btn primary" onClick={onDone}>Done</button>}>
        <ImportSummary r={result} />
      </Modal>
    );
  }

  return (
    <Modal title="Add contacts to campaign" onClose={onClose} footer={<>
      <button className="btn" onClick={onClose}>Cancel</button>
      <button className="btn primary" disabled={busy || (mode === 'csv' && !file) || (mode === 'tag' && !tag)} onClick={submit}>{busy ? 'Adding…' : 'Add contacts'}</button>
    </>}>
      <div className="chips mb">
        <button className={`chip ${mode === 'csv' ? 'on' : ''}`} onClick={() => setMode('csv')}><Upload size={13} />Upload CSV / Excel</button>
        <button className={`chip ${mode === 'tag' ? 'on' : ''}`} onClick={() => setMode('tag')}>By tag</button>
        <button className={`chip ${mode === 'all' ? 'on' : ''}`} onClick={() => setMode('all')}>All contacts</button>
      </div>
      {mode === 'csv' && <>
        <Field label="CSV or Excel (.xlsx) file" hint="Needs an email column. first_name, last_name, company, title, website are recognised automatically; any other column becomes a {{variable}}.">
          <input className="input" type="file" accept=".csv,.tsv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" onChange={(e) => setFile(e.target.files[0])} style={{ paddingTop: 6 }} />
        </Field>
        <Field label="Tag these contacts (optional)"><input className="input" value={importTag} onChange={(e) => setImportTag(e.target.value)} placeholder="e.g. saas-founders" /></Field>
      </>}
      {mode === 'tag' && (
        <Field label="Tag">
          <select className="select" value={tag} onChange={(e) => setTag(e.target.value)}>
            <option value="">Choose a tag…</option>
            {(tags.data || []).map((t) => <option key={t}>{t}</option>)}
          </select>
        </Field>
      )}
      {mode === 'all' && <p className="muted">Adds every contact in your list who isn't already in this campaign.</p>}
      <p className="faint small">Unsubscribed and bounced contacts are skipped automatically.</p>
    </Modal>
  );
}

export function ImportSummary({ r }) {
  return (
    <>
      <div className="stats" style={{ gridTemplateColumns: 'repeat(3,1fr)' }}>
        <Stat label="New contacts" value={num(r.created)} />
        <Stat label="Updated" value={num(r.updated)} />
        <Stat label={r.enrolled !== undefined ? 'Added to campaign' : 'Rows in file'} value={num(r.enrolled ?? r.total)} />
      </div>
      {r.duplicates_in_file > 0 && <Alert type="info">{r.duplicates_in_file} duplicate row(s) in the file were skipped.</Alert>}
      {r.invalid.length > 0 && (
        <Alert type="warn">
          {r.invalid.length} row(s) had an invalid email and were skipped:
          <div className="small" style={{ marginTop: 4 }}>{r.invalid.slice(0, 10).map((x) => `row ${x.row}: "${x.email}"`).join(', ')}{r.invalid.length > 10 ? '…' : ''}</div>
        </Alert>
      )}
    </>
  );
}
