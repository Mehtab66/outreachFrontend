import { useState } from 'react';
import { KeyRound } from 'lucide-react';
import { api, setToken } from '../api.js';
import { Modal, Field, ErrorBox, useToast } from '../components/ui.jsx';

function PasswordFields({ f, set, currentLabel = 'Current password' }) {
  return (
    <>
      <Field label={currentLabel}><input className="input" type="password" value={f.current} onChange={(e) => set({ current: e.target.value })} autoComplete="current-password" autoFocus /></Field>
      <Field label="New password" hint="At least 8 characters"><input className="input" type="password" value={f.next} onChange={(e) => set({ next: e.target.value })} autoComplete="new-password" /></Field>
      <Field label="Repeat new password"><input className="input" type="password" value={f.repeat} onChange={(e) => set({ repeat: e.target.value })} autoComplete="new-password" /></Field>
    </>
  );
}

function usePasswordForm() {
  const [f, setF] = useState({ current: '', next: '', repeat: '' });
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const set = (patch) => { setF((x) => ({ ...x, ...patch })); setError(null); };
  async function submit() {
    if (f.next.length < 8) { setError(new Error('New password must be at least 8 characters')); return false; }
    if (f.next !== f.repeat) { setError(new Error("The two new passwords don't match")); return false; }
    setBusy(true);
    try { await api.post('/auth/password', { current_password: f.current, new_password: f.next }); return true; } catch (err) { setError(err); return false; } finally { setBusy(false); }
  }
  return { f, set, error, busy, submit };
}

export function ChangePasswordModal({ onClose }) {
  const p = usePasswordForm();
  const toast = useToast();
  return (
    <Modal title="Change your password" onClose={onClose} footer={<>
      <button className="btn" onClick={onClose}>Cancel</button>
      <button className="btn primary" disabled={p.busy || !p.f.current || !p.f.next} onClick={async () => { if (await p.submit()) { toast('Password changed'); onClose(); } }}>{p.busy ? 'Saving…' : 'Change password'}</button>
    </>}>
      <ErrorBox error={p.error} />
      <PasswordFields f={p.f} set={p.set} />
    </Modal>
  );
}

/** Shown after logging in with a temporary password: the user must pick their own before anything else. */
export function ForceChangePassword({ me, onDone }) {
  const p = usePasswordForm();
  return (
    <div className="login">
      <form className="card login-card" onSubmit={async (e) => { e.preventDefault(); if (await p.submit()) onDone(); }}>
        <div className="brand-logo"><KeyRound size={19} /></div>
        <h1>Choose your password</h1>
        <p className="muted" style={{ margin: '6px 0 22px' }}>Welcome{me?.name ? `, ${me.name}` : ''}! You signed in with a temporary password. Pick your own to continue.</p>
        <ErrorBox error={p.error} />
        <PasswordFields f={p.f} set={p.set} currentLabel="Temporary password" />
        <button className="btn primary" style={{ width: '100%', height: 40 }} disabled={p.busy || !p.f.current || !p.f.next}>{p.busy ? 'Saving…' : 'Save and continue'}</button>
        <button type="button" className="btn ghost" style={{ width: '100%', marginTop: 8 }} onClick={() => { setToken(null); window.location.href = '/login'; }}>Log out</button>
      </form>
    </div>
  );
}
