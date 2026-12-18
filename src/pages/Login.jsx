import { useState } from 'react';
import { Send } from 'lucide-react';
import { api, setToken } from '../api.js';
import { ErrorBox, Field } from '../components/ui.jsx';

export default function Login({ onLogin }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const { token } = await api.post('/auth/login', { email, password });
      setToken(token);
      onLogin(await api.get('/auth/me'));
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="login">
      <form className="card login-card" onSubmit={submit}>
        <div className="brand-logo"><Send size={19} color="#fff" /></div>
        <h1>Sign in</h1>
        <p className="muted" style={{ margin: '6px 0 22px' }}>Your outreach dashboard</p>
        <ErrorBox error={error} />
        <Field label="Email">
          <input className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoFocus required />
        </Field>
        <Field label="Password" hint="Set with ADMIN_EMAIL / ADMIN_PASSWORD in server/.env">
          <input className="input" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        </Field>
        <button className="btn primary" style={{ width: '100%', height: 38 }} disabled={busy}>
          {busy ? 'Signing in…' : 'Sign in'}
        </button>
      </form>
    </div>
  );
}
