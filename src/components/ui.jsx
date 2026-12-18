import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { X, Inbox, AlertTriangle, CheckCircle2, Info, XCircle } from 'lucide-react';

/* ---------- Toasts ---------- */
const ToastCtx = createContext(() => {});
export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const push = useCallback((msg, type = 'ok') => {
    const id = Math.random();
    setToasts((t) => [...t, { id, msg, type }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4000);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="toasts">
        {toasts.map((t) => (
          <div key={t.id} className={`toast ${t.type}`}>
            {t.type === 'error' ? <XCircle size={16} /> : <CheckCircle2 size={16} />}
            {t.msg}
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}
export const useToast = () => useContext(ToastCtx);

/* ---------- Data loading hook ---------- */
export function useLoad(fn, deps = []) {
  const [state, setState] = useState({ data: null, loading: true, error: null });
  const reload = useCallback(() => {
    setState((s) => ({ ...s, loading: true }));
    return fn()
      .then((data) => setState({ data, loading: false, error: null }))
      .catch((error) => setState({ data: null, loading: false, error }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  useEffect(() => { reload(); }, [reload]);
  return { ...state, reload, setData: (data) => setState((s) => ({ ...s, data })) };
}

/* ---------- Building blocks ---------- */
export function Modal({ title, onClose, children, footer, wide }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`modal ${wide ? 'wide' : ''}`} role="dialog" aria-modal="true">
        <div className="modal-head">
          <h2>{title}</h2>
          <button className="icon-btn" onClick={onClose} aria-label="Close"><X size={18} /></button>
        </div>
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-foot">{footer}</div>}
      </div>
    </div>
  );
}

export const Spinner = () => <div className="spinner" />;
export const Loading = () => <div className="center"><Spinner /></div>;

export function Empty({ icon: Icon = Inbox, title, children, action }) {
  return (
    <div className="empty">
      <div className="empty-icon"><Icon size={22} /></div>
      <h3>{title}</h3>
      {children && <p>{children}</p>}
      {action}
    </div>
  );
}

export function Alert({ type = 'info', children }) {
  const Icon = { warn: AlertTriangle, error: XCircle, ok: CheckCircle2, info: Info }[type];
  return <div className={`alert ${type}`}><Icon size={16} /><div>{children}</div></div>;
}

export function ErrorBox({ error }) {
  return error ? <Alert type="error">{error.message || String(error)}</Alert> : null;
}

export function Stat({ label, value, sub, icon: Icon }) {
  return (
    <div className="stat">
      <div className="stat-label">{Icon && <Icon size={14} />}{label}</div>
      <div className="stat-value">{value}</div>
      {sub !== undefined && <div className="stat-sub">{sub}</div>}
    </div>
  );
}

const STATUS_COLOR = {
  active: 'green', sent: 'blue', replied: 'green', completed: 'blue', draft: '', paused: 'amber',
  bounced: 'red', failed: 'red', unsubscribed: 'amber', stopped: '', queued: '', opened: 'violet',
};
const STATUS_LABEL = { active: 'In sequence', stopped: 'Stopped (replied elsewhere)' };
export function Badge({ status, children, color }) {
  return <span className={`badge ${color ?? STATUS_COLOR[status] ?? ''}`}>{children ?? STATUS_LABEL[status] ?? status}</span>;
}
export function CampaignBadge({ status }) {
  const label = { active: 'Running', draft: 'Draft', paused: 'Paused', completed: 'Completed' }[status] || status;
  return <Badge status={status}>{label}</Badge>;
}

export function Field({ label, hint, children }) {
  return (
    <div className="field">
      {label && <label>{label}</label>}
      {children}
      {hint && <span className="hint">{hint}</span>}
    </div>
  );
}

export function Check({ checked, onChange, label, hint }) {
  return (
    <label className="check">
      <input type="checkbox" checked={!!checked} onChange={(e) => onChange(e.target.checked)} />
      <span>{label}{hint && <small>{hint}</small>}</span>
    </label>
  );
}

export function Pager({ page, limit, total, onPage }) {
  const pages = Math.max(1, Math.ceil(total / limit));
  const from = total ? (page - 1) * limit + 1 : 0;
  return (
    <div className="pager">
      <span>{from}–{Math.min(page * limit, total)} of {total.toLocaleString()}</span>
      <div className="row">
        <button className="btn sm" disabled={page <= 1} onClick={() => onPage(page - 1)}>Previous</button>
        <button className="btn sm" disabled={page >= pages} onClick={() => onPage(page + 1)}>Next</button>
      </div>
    </div>
  );
}

export function useDebounced(value, ms = 300) {
  const [v, setV] = useState(value);
  useEffect(() => { const t = setTimeout(() => setV(value), ms); return () => clearTimeout(t); }, [value, ms]);
  return v;
}
