import { useState } from 'react';
import { Plus, Mail, Plug, RefreshCw, Send, Pencil, Trash2 } from 'lucide-react';
import { api } from '../api.js';
import { useLoad, Loading, ErrorBox, Empty, Badge, Modal, Field, Check, Alert, useToast } from '../components/ui.jsx';
import { timeAgo, fmtDate, pct, num } from '../utils.js';

const PRESETS = {
  google: { label: 'Google Workspace / Gmail', smtp_host: 'smtp.gmail.com', smtp_port: 465, smtp_secure: true, imap_host: 'imap.gmail.com', imap_port: 993, imap_secure: true,
    help: 'Turn on 2-Step Verification for the account, then create an App Password at myaccount.google.com/apppasswords and paste it below (not your normal password). IMAP must be enabled in Gmail settings → Forwarding and POP/IMAP.' },
  zoho: { label: 'Zoho Mail', smtp_host: 'smtp.zoho.com', smtp_port: 465, smtp_secure: true, imap_host: 'imap.zoho.com', imap_port: 993, imap_secure: true,
    help: 'Enable IMAP in Zoho Mail settings. If you use 2FA, generate an app-specific password. EU/IN data centres use smtp.zoho.eu / smtp.zoho.in.' },
  outlook: { label: 'Microsoft 365 / Outlook', smtp_host: 'smtp.office365.com', smtp_port: 587, smtp_secure: false, imap_host: 'outlook.office365.com', imap_port: 993, imap_secure: true,
    help: 'Microsoft has switched off password login (basic auth) for most Microsoft 365 tenants, so this often fails. Google Workspace or Zoho are much easier for this system.' },
  custom: { label: 'Other (custom SMTP / IMAP)', smtp_host: '', smtp_port: 465, smtp_secure: true, imap_host: '', imap_port: 993, imap_secure: true,
    help: 'Get the SMTP and IMAP server details from your email provider.' },
};

const BLANK = { name: '', email: '', from_name: '', signature: '', password: '', smtp_user: '', imap_user: '', daily_limit: 40, min_gap_seconds: 120, ramp_enabled: true, ramp_start: 10, ramp_step: 5, is_active: true, ...PRESETS.google };

export default function Mailboxes() {
  const list = useLoad(() => api.get('/mailboxes'), []);
  const [editing, setEditing] = useState(null);
  const [busy, setBusy] = useState({});
  const [testTo, setTestTo] = useState(null);
  const toast = useToast();

  async function run(m, key, fn) {
    setBusy((b) => ({ ...b, [`${m.id}${key}`]: true }));
    try { await fn(); } catch (err) { toast(err.message, 'error'); } finally { setBusy((b) => ({ ...b, [`${m.id}${key}`]: false })); list.reload(); }
  }
  const test = (m) => run(m, 'test', async () => {
    const r = await api.post(`/mailboxes/${m.id}/test`);
    if (r.smtp.ok && r.imap.ok) toast('Sending (SMTP) and inbox (IMAP) both work');
    else toast([!r.smtp.ok && `SMTP: ${r.smtp.error}`, !r.imap.ok && `IMAP: ${r.imap.error}`].filter(Boolean).join(' — '), 'error');
  });
  const sync = (m) => run(m, 'sync', async () => { const r = await api.post(`/mailboxes/${m.id}/sync`); toast(`Inbox checked: ${r.processed} new message(s)`); });
  const remove = (m) => { if (confirm(`Remove ${m.email}? Its sent history stays.`)) run(m, 'del', () => api.del(`/mailboxes/${m.id}`)); };

  return (
    <div className="page">
      <div className="page-head">
        <div><h1>Mailboxes</h1><p>The inboxes you send from. Use a separate domain from your main one to protect it.</p></div>
        <button className="btn primary" onClick={() => setEditing(BLANK)}><Plus size={15} />Add mailbox</button>
      </div>
      <ErrorBox error={list.error} />
      {list.loading && !list.data ? <Loading /> : !list.data?.length ? (
        <div className="card"><Empty icon={Mail} title="No mailboxes yet" action={<button className="btn primary" onClick={() => setEditing(BLANK)}><Plus size={15} />Add mailbox</button>}>
          Connect a Google Workspace or Zoho inbox using SMTP (to send) and IMAP (to read replies and bounces).
        </Empty></div>
      ) : (
        <div className="grid grid-2">
          {list.data.map((m) => (
            <div key={m.id} className="card mb-card">
              <div className="card-head">
                <div className="person"><b>{m.from_name || m.name}</b><span>{m.email}</span></div>
                {!m.is_active ? <Badge>disabled</Badge> : m.last_error ? <Badge color="red">error</Badge> : <Badge color="green">healthy</Badge>}
              </div>
              <div className="card-body">
                {m.last_error && <Alert type="error">{m.last_error}</Alert>}
                <div className="row small"><span className="muted">Sent today</span><div className="spacer" /><b>{m.sent_today} / {m.effective_limit}</b></div>
                <div className="meter"><div style={{ width: `${Math.min(100, (m.sent_today / Math.max(1, m.effective_limit)) * 100)}%` }} /></div>
                {m.ramp_enabled && m.effective_limit < m.daily_limit && (
                  <div className="faint small" style={{ marginTop: 6 }}>Warming up: limit grows by {m.ramp_step}/day until {m.daily_limit}/day</div>
                )}
                <div className="mb-stats">
                  <div><b>{num(m.total_sent)}</b><span>sent all time</span></div>
                  <div><b>{pct(m.total_replied, m.total_sent)}</b><span>reply rate</span></div>
                  <div><b style={{ color: m.total_sent && m.total_bounced / m.total_sent > 0.03 ? 'var(--red)' : undefined }}>{pct(m.total_bounced, m.total_sent)}</b><span>bounce rate</span></div>
                </div>
                <div className="faint small mt">Last sent {timeAgo(m.last_sent_at)} · inbox checked <span title={fmtDate(m.last_sync_at)}>{timeAgo(m.last_sync_at)}</span></div>
                <div className="row wrap mt">
                  <button className="btn sm" onClick={() => test(m)} disabled={busy[`${m.id}test`]}><Plug size={14} />{busy[`${m.id}test`] ? 'Testing…' : 'Test connection'}</button>
                  <button className="btn sm" onClick={() => sync(m)} disabled={busy[`${m.id}sync`]}><RefreshCw size={14} />{busy[`${m.id}sync`] ? 'Checking…' : 'Check inbox'}</button>
                  <button className="btn sm" onClick={() => setTestTo(m)}><Send size={14} />Send test</button>
                  <div className="spacer" />
                  <button className="icon-btn" title="Edit" onClick={() => setEditing({ ...m, password: '' })}><Pencil size={15} /></button>
                  <button className="icon-btn" title="Remove" onClick={() => remove(m)}><Trash2 size={15} /></button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
      {editing && <MailboxForm initial={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); list.reload(); }} />}
      {testTo && <SendTestModal m={testTo} onClose={() => setTestTo(null)} />}
    </div>
  );
}

function MailboxForm({ initial, onClose, onSaved }) {
  const isNew = !initial.id;
  const [f, setF] = useState(initial);
  const [preset, setPreset] = useState(isNew ? 'google' : 'custom');
  const [advanced, setAdvanced] = useState(!isNew);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);
  const set = (patch) => setF((x) => ({ ...x, ...patch }));
  const inp = (k, type = 'text') => ({ value: f[k] ?? '', type, onChange: (e) => set({ [k]: type === 'number' ? Number(e.target.value) : e.target.value }) });

  async function save() {
    setBusy(true); setErr(null);
    try {
      const body = { ...f, smtp_user: f.smtp_user || f.email, imap_user: f.imap_user || f.smtp_user || f.email };
      if (!body.password) delete body.password;
      const saved = isNew ? await api.post('/mailboxes', body) : await api.put(`/mailboxes/${f.id}`, body);
      // Immediately check the connection so problems show up now, not when sending
      const t = await api.post(`/mailboxes/${saved.id}/test`);
      if (!t.smtp.ok || !t.imap.ok) {
        setErr(new Error(`Saved, but the connection test failed. ${!t.smtp.ok ? `SMTP: ${t.smtp.error}. ` : ''}${!t.imap.ok ? `IMAP: ${t.imap.error}` : ''}`));
        setF({ ...f, id: saved.id });
        return;
      }
      onSaved();
    } catch (e) { setErr(e); } finally { setBusy(false); }
  }

  return (
    <Modal wide title={isNew ? 'Add mailbox' : `Edit ${initial.email}`} onClose={onClose} footer={<>
      <button className="btn" onClick={onClose}>{err && f.id ? 'Close' : 'Cancel'}</button>
      <button className="btn primary" onClick={save} disabled={busy || !f.email || !f.smtp_host || !f.imap_host || (isNew && !f.password)}>{busy ? 'Saving & testing…' : 'Save & test connection'}</button>
    </>}>
      <ErrorBox error={err} />
      {isNew && (
        <Field label="Email provider">
          <div className="chips">
            {Object.entries(PRESETS).map(([k, p]) => (
              <button key={k} type="button" className={`chip ${preset === k ? 'on' : ''}`} onClick={() => {
                setPreset(k);
                const { label, help, ...conn } = p;
                set(conn);
                if (k === 'custom') setAdvanced(true);
              }}>{p.label}</button>
            ))}
          </div>
        </Field>
      )}
      {isNew && <Alert type={preset === 'outlook' ? 'warn' : 'info'}>{PRESETS[preset].help}</Alert>}

      <div className="form-grid">
        <Field label="Email address"><input className="input" {...inp('email', 'email')} placeholder="ali@getmyproduct.com" /></Field>
        <Field label={isNew ? 'Password / App password' : 'New password (leave empty to keep)'}><input className="input" {...inp('password', 'password')} autoComplete="new-password" /></Field>
        <Field label="Sender name" hint="Shown as the 'From' name"><input className="input" {...inp('from_name')} placeholder="Ali Khan" /></Field>
        <Field label="Internal label"><input className="input" {...inp('name')} placeholder="Ali – main" /></Field>
      </div>
      <Field label="Signature" hint="Added under every email from this mailbox. Plain text; links are allowed.">
        <textarea className="textarea" rows={3} value={f.signature} onChange={(e) => set({ signature: e.target.value })} placeholder={'Ali Khan\nFounder, MyProduct\nhttps://myproduct.com'} />
      </Field>

      <div className="form-section">Sending limits</div>
      <div className="form-grid">
        <Field label="Max emails per day" hint="30–50 per inbox is safe for cold email"><input className="input" {...inp('daily_limit', 'number')} min="1" /></Field>
        <Field label="Minimum seconds between emails" hint="A random extra delay is added"><input className="input" {...inp('min_gap_seconds', 'number')} min="10" /></Field>
      </div>
      <Check checked={f.ramp_enabled} onChange={(v) => set({ ramp_enabled: v })} label="Warm-up ramp" hint="Start low and increase the daily limit gradually. Recommended for new inboxes." />
      {f.ramp_enabled && (
        <div className="form-grid">
          <Field label="Start at (emails/day)"><input className="input" {...inp('ramp_start', 'number')} min="1" /></Field>
          <Field label="Increase by (per day)"><input className="input" {...inp('ramp_step', 'number')} min="0" /></Field>
        </div>
      )}
      <Check checked={f.is_active} onChange={(v) => set({ is_active: v })} label="Active" hint="Turn off to stop sending from and syncing this mailbox." />

      <button type="button" className="btn ghost sm" onClick={() => setAdvanced(!advanced)}>{advanced ? 'Hide' : 'Show'} server settings</button>
      {advanced && (
        <>
          <div className="form-section">SMTP (sending)</div>
          <div className="form-grid">
            <Field label="SMTP host"><input className="input" {...inp('smtp_host')} /></Field>
            <Field label="SMTP port" hint="465 = SSL, 587 = STARTTLS"><input className="input" {...inp('smtp_port', 'number')} /></Field>
            <Field label="SMTP username" hint="Usually your email address"><input className="input" {...inp('smtp_user')} placeholder={f.email} /></Field>
            <Field label=" "><Check checked={f.smtp_secure} onChange={(v) => set({ smtp_secure: v })} label="Use SSL (port 465)" /></Field>
          </div>
          <div className="form-section">IMAP (reading replies & bounces)</div>
          <div className="form-grid">
            <Field label="IMAP host"><input className="input" {...inp('imap_host')} /></Field>
            <Field label="IMAP port"><input className="input" {...inp('imap_port', 'number')} /></Field>
            <Field label="IMAP username"><input className="input" {...inp('imap_user')} placeholder={f.smtp_user || f.email} /></Field>
            <Field label=" "><Check checked={f.imap_secure} onChange={(v) => set({ imap_secure: v })} label="Use SSL" /></Field>
          </div>
        </>
      )}
    </Modal>
  );
}

function SendTestModal({ m, onClose }) {
  const [to, setTo] = useState('');
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  async function send() {
    setBusy(true);
    try { await api.post(`/mailboxes/${m.id}/send-test`, { to }); toast(`Test email sent to ${to}`); onClose(); } catch (err) { toast(err.message, 'error'); } finally { setBusy(false); }
  }
  return (
    <Modal title={`Send a test from ${m.email}`} onClose={onClose} footer={<>
      <button className="btn" onClick={onClose}>Cancel</button>
      <button className="btn primary" disabled={!to || busy} onClick={send}>{busy ? 'Sending…' : 'Send'}</button>
    </>}>
      <Field label="Send to" hint="Tip: send to mail-tester.com's address to get a deliverability score.">
        <input className="input" type="email" value={to} onChange={(e) => setTo(e.target.value)} autoFocus />
      </Field>
    </Modal>
  );
}
