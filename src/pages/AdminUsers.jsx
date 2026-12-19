import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { UserPlus, KeyRound, Eye, Copy, Pencil, Power } from 'lucide-react';
import { api, setViewUser } from '../api.js';
import { useLoad, Loading, ErrorBox, Badge, Modal, Field, Check, Alert, useToast } from '../components/ui.jsx';
import { num, timeAgo, fmtDate } from '../utils.js';

export default function AdminUsers({ me }) {
  const list = useLoad(() => api.get('/admin/users'), []);
  const legacy = useLoad(() => api.get('/admin/legacy'), []);
  const [handTo, setHandTo] = useState('');
  async function handOver() {
    const u = (list.data || []).find((x) => String(x.id) === handTo);
    if (!u || !confirm(`Give all existing data to ${u.email}? They'll own and manage it from now on. This is a one-time move.`)) return;
    try { await api.post(`/admin/users/${u.id}/take-over-existing-data`, {}); toast(`Existing data moved to ${u.email}`); legacy.reload(); list.reload(); } catch (err) { toast(err.message, 'error'); }
  }
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState(null);
  const [secret, setSecret] = useState(null); // { title, email, password }
  const toast = useToast();
  const navigate = useNavigate();

  async function reset(u) {
    if (!confirm(`Reset the password for ${u.email}? They'll get a new temporary password and must change it at their next login.`)) return;
    try {
      const r = await api.post(`/admin/users/${u.id}/reset-password`, {});
      setSecret({ title: 'Password reset', email: u.email, password: r.temporary_password, self: u.id === me.id });
      list.reload();
    } catch (err) { toast(err.message, 'error'); }
  }
  async function toggleActive(u) {
    const msg = u.is_active
      ? `Deactivate ${u.email}? They're logged out immediately, can't log in, and their running campaigns are paused. Their data is kept.`
      : `Reactivate ${u.email}? They can log in again. Paused campaigns stay paused until they resume them.`;
    if (!confirm(msg)) return;
    try { await api.put(`/admin/users/${u.id}`, { is_active: !u.is_active }); toast(u.is_active ? 'User deactivated' : 'User reactivated'); list.reload(); } catch (err) { toast(err.message, 'error'); }
  }

  return (
    <div className="page">
      <div className="page-head">
        <div><h1>Users</h1><p>Create accounts for your team. Each user has their own mailboxes, contacts and campaigns, and can't see anyone else's.</p></div>
        <button className="btn primary" onClick={() => setCreating(true)}><UserPlus size={15} />Create user</button>
      </div>
      <ErrorBox error={list.error} />
      {legacy.data?.has_data && (
        <Alert type="warn">
          <b>Data from before accounts existed:</b> {num(legacy.data.campaigns)} campaigns, {num(legacy.data.contacts)} contacts and {num(legacy.data.mailboxes)} mailboxes are in the super admin account, which is view only. Give them to a user who will manage them (running campaigns keep sending either way).
          <div className="row mt" style={{ gap: 8 }}>
            <select className="select" style={{ maxWidth: 280 }} value={handTo} onChange={(e) => setHandTo(e.target.value)}>
              <option value="">Choose a user…</option>
              {(list.data || []).filter((u) => u.role === 'user').map((u) => <option key={u.id} value={u.id}>{u.name} ({u.email})</option>)}
            </select>
            <button className="btn" disabled={!handTo} onClick={handOver}>Give them the data</button>
            <span className="faint small">or tick the box when you create a new user</span>
          </div>
        </Alert>
      )}
      <div className="card">
        {list.loading && !list.data ? <Loading /> : (
          <div className="table-wrap">
            <table>
              <thead><tr><th>User</th><th>Role</th><th>Status</th><th className="num">Campaigns</th><th className="num">Emails sent</th><th>Last login</th><th /></tr></thead>
              <tbody>
                {(list.data || []).map((u) => (
                  <tr key={u.id}>
                    <td><div className="person"><b>{u.name || '—'}</b><span>{u.email}</span></div></td>
                    <td>{u.role === 'super_admin' ? <Badge color="violet">super admin</Badge> : <Badge color="blue">user</Badge>}</td>
                    <td>
                      {u.is_active ? <Badge color="green">active</Badge> : <Badge>deactivated</Badge>}
                      {u.must_change_password && <div className="faint small">must set own password</div>}
                    </td>
                    <td className="num">{u.role === 'user' ? num(u.campaigns) : '—'}</td>
                    <td className="num">{u.role === 'user' ? num(u.emails_sent) : '—'}</td>
                    <td className="nowrap faint small" title={fmtDate(u.last_login_at)}>{u.last_login_at ? timeAgo(u.last_login_at) : 'never'}<div>added {fmtDate(u.created_at).split(',').slice(0, 2).join(',')}</div></td>
                    <td className="nowrap" style={{ textAlign: 'right' }}>
                      {u.role === 'user' && <button className="icon-btn" title="View this account" onClick={() => { setViewUser(u); navigate('/'); }}><Eye size={15} /></button>}
                      <button className="icon-btn" title="Edit name / email" onClick={() => setEditing(u)}><Pencil size={15} /></button>
                      <button className="icon-btn" title="Reset password" onClick={() => reset(u)}><KeyRound size={15} /></button>
                      {u.role === 'user' && <button className="icon-btn" title={u.is_active ? 'Deactivate' : 'Reactivate'} onClick={() => toggleActive(u)}><Power size={15} color={u.is_active ? 'var(--red)' : 'var(--green)'} /></button>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      <p className="faint small mt">Users are never deleted, so their sending history stays intact. Deactivate an account to block it instead.</p>

      {creating && <CreateUserModal legacy={legacy.data} onClose={() => setCreating(false)} onCreated={(r) => { setCreating(false); list.reload(); legacy.reload(); setSecret({ title: 'User created', email: r.user.email, password: r.temporary_password }); }} />}
      {editing && <EditUserModal u={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); list.reload(); }} />}
      {secret && <PasswordShownOnce s={secret} onClose={() => setSecret(null)} />}
    </div>
  );
}

function CreateUserModal({ legacy, onClose, onCreated }) {
  const [f, setF] = useState({ name: '', email: '', password: '', custom: false, take: false });
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  async function save() {
    setBusy(true); setError(null);
    try { onCreated(await api.post('/admin/users', { name: f.name, email: f.email, password: f.custom ? f.password : undefined, take_existing_data: f.take })); } catch (err) { setError(err); } finally { setBusy(false); }
  }
  return (
    <Modal title="Create a user" onClose={onClose} footer={<>
      <button className="btn" onClick={onClose}>Cancel</button>
      <button className="btn primary" onClick={save} disabled={busy || !f.name || !f.email || (f.custom && f.password.length < 8)}>{busy ? 'Creating…' : 'Create user'}</button>
    </>}>
      <ErrorBox error={error} />
      <Field label="Name"><input className="input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} autoFocus /></Field>
      <Field label="Email" hint="They log in with this"><input className="input" type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></Field>
      <Check checked={f.custom} onChange={(v) => setF({ ...f, custom: v })} label="Set the temporary password myself" hint="Otherwise a random one is generated. Either way, they must choose their own password at first login." />
      {legacy?.has_data && <Check checked={f.take} onChange={(v) => setF({ ...f, take: v })} label="Give this user the existing data" hint={`${legacy.campaigns} campaigns, ${legacy.contacts} contacts and ${legacy.mailboxes} mailboxes made before accounts existed. They'll own and manage them.`} />}
      {f.custom && <Field label="Temporary password" hint="At least 8 characters"><input className="input" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} /></Field>}
    </Modal>
  );
}

function EditUserModal({ u, onClose, onSaved }) {
  const [f, setF] = useState({ name: u.name, email: u.email });
  const [error, setError] = useState(null);
  async function save() {
    try { await api.put(`/admin/users/${u.id}`, f); onSaved(); } catch (err) { setError(err); }
  }
  return (
    <Modal title={`Edit ${u.email}`} onClose={onClose} footer={<>
      <button className="btn" onClick={onClose}>Cancel</button>
      <button className="btn primary" onClick={save} disabled={!f.name || !f.email}>Save</button>
    </>}>
      <ErrorBox error={error} />
      <Field label="Name"><input className="input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
      <Field label="Email (login)"><input className="input" type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></Field>
    </Modal>
  );
}

function PasswordShownOnce({ s, onClose }) {
  const toast = useToast();
  const copy = async () => { try { await navigator.clipboard.writeText(s.password); toast('Copied'); } catch { toast('Select the password and copy it manually', 'error'); } };
  return (
    <Modal title={s.title} onClose={onClose} footer={<button className="btn primary" onClick={onClose}>Done</button>}>
      <p style={{ marginTop: 0 }}>Send these login details to the user privately:</p>
      <dl className="kv mb">
        <dt>Email</dt><dd><b>{s.email}</b></dd>
        <dt>Password</dt><dd><code className="secret">{s.password}</code></dd>
      </dl>
      <button className="btn" onClick={copy}><Copy size={14} />Copy password</button>
      <Alert type="warn">{s.self ? 'This is your new password.' : "This password is shown only once. They'll be asked to choose their own password when they first log in."}</Alert>
    </Modal>
  );
}
