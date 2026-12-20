import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Upload, Search, Users, Trash2, Sparkles } from 'lucide-react';
import { api, qs } from '../api.js';
import { useLoad, Loading, ErrorBox, Empty, Badge, Modal, Field, Pager, useToast, useDebounced } from '../components/ui.jsx';
import { ImportSummary } from './CampaignDetail.jsx';
import { fullName, timeAgo, fmtDate } from '../utils.js';

const STATUSES = [['all', 'All'], ['subscribed', 'Can be emailed'], ['replied', 'Replied'], ['bounced', 'Bounced'], ['unsubscribed', 'Unsubscribed']];

export function contactBadge(c) {
  if (c.bounced_at) return <Badge status="bounced" />;
  if (c.unsubscribed_at) return <Badge status="unsubscribed" />;
  if (c.replied_at) return <Badge status="replied" />;
  if (c.emails_sent) return <Badge color="blue">contacted</Badge>;
  return <Badge>new</Badge>;
}

export default function Contacts() {
  const [status, setStatus] = useState('all');
  const [tag, setTag] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [modal, setModal] = useState(null);
  const [selected, setSelected] = useState([]);
  const q = useDebounced(search);
  const list = useLoad(() => api.get(`/contacts${qs({ status, tag, search: q, page })}`), [status, tag, q, page]);
  const tags = useLoad(() => api.get('/contacts/tags'), []);
  const navigate = useNavigate();
  const toast = useToast();
  const rows = list.data?.rows || [];

  async function bulkDelete() {
    if (!confirm(`Delete ${selected.length} contact(s) and their history?`)) return;
    await api.post('/contacts/bulk-delete', { ids: selected });
    toast(`${selected.length} deleted`); setSelected([]); list.reload();
  }

  return (
    <div className="page">
      <div className="page-head">
        <div><h1>Contacts</h1><p>{list.data ? `${list.data.total.toLocaleString()} contacts` : ' '}</p></div>
        <div className="row">
          <button className="btn" onClick={() => setModal('add')}><Plus size={15} />Add contact</button>
          <button className="btn" onClick={() => setModal('import')}><Upload size={15} />Quick import (CSV / Excel)</button>
          <button className="btn primary" onClick={() => navigate('/contacts/import')}><Sparkles size={15} />Import with AI</button>
        </div>
      </div>

      <div className="row wrap mb">
        <div className="chips">
          {STATUSES.map(([k, l]) => <button key={k} className={`chip ${status === k ? 'on' : ''}`} onClick={() => { setStatus(k); setPage(1); }}>{l}</button>)}
        </div>
        {tags.data?.length > 0 && (
          <select className="select" style={{ width: 170, height: 30 }} value={tag} onChange={(e) => { setTag(e.target.value); setPage(1); }}>
            <option value="">All tags</option>
            {tags.data.map((t) => <option key={t}>{t}</option>)}
          </select>
        )}
        <div className="spacer" />
        {selected.length > 0 && <button className="btn danger sm" onClick={bulkDelete}><Trash2 size={14} />Delete {selected.length}</button>}
        <div className="search-wrap" style={{ width: 260 }}>
          <Search size={15} />
          <input className="input search" placeholder="Search name, email, company" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
        </div>
      </div>

      <ErrorBox error={list.error} />
      <div className="card">
        {list.loading && !list.data ? <Loading /> : !rows.length ? (
          <Empty icon={Users} title="No contacts found" action={<button className="btn primary" onClick={() => navigate('/contacts/import')}><Sparkles size={15} />Import with AI</button>}>
            Import a CSV or Excel file with at least an email column.
          </Empty>
        ) : (
          <>
            <div className="table-wrap">
              <table>
                <thead><tr>
                  <th style={{ width: 30 }}><input type="checkbox" checked={selected.length === rows.length} onChange={(e) => setSelected(e.target.checked ? rows.map((r) => r.id) : [])} /></th>
                  <th>Contact</th><th>Company</th><th>Status</th><th className="num">Emails</th><th className="num">Opens</th><th className="num">Clicks</th><th>Last contacted</th><th>Tags</th>
                </tr></thead>
                <tbody>
                  {rows.map((c) => (
                    <tr key={c.id} className="clickable" onClick={() => navigate(`/contacts/${c.id}`)}>
                      <td onClick={(e) => e.stopPropagation()}>
                        <input type="checkbox" checked={selected.includes(c.id)} onChange={(e) => setSelected(e.target.checked ? [...selected, c.id] : selected.filter((x) => x !== c.id))} />
                      </td>
                      <td><div className="person"><b>{fullName(c)}</b><span>{c.email}</span></div></td>
                      <td><div className="person"><span style={{ color: 'var(--text)', fontSize: 13 }}>{c.company || '—'}</span>{c.title && <span>{c.title}</span>}</div></td>
                      <td>{contactBadge(c)}</td>
                      <td className="num">{c.emails_sent}</td>
                      <td className="num">{c.opens || <span className="faint">0</span>}</td>
                      <td className="num">{c.clicks || <span className="faint">0</span>}</td>
                      <td title={fmtDate(c.last_contacted_at)}>{timeAgo(c.last_contacted_at)}</td>
                      <td>{c.tags.map((t) => <span key={t} className="tag">{t}</span>)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pager page={page} limit={list.data.limit} total={list.data.total} onPage={setPage} />
          </>
        )}
      </div>

      {modal === 'import' && <ImportModal onClose={() => setModal(null)} onDone={() => { list.reload(); tags.reload(); }} />}
      {modal === 'add' && <AddModal onClose={() => setModal(null)} onDone={() => { setModal(null); list.reload(); }} />}
    </div>
  );
}

function ImportModal({ onClose, onDone }) {
  const [file, setFile] = useState(null);
  const [tagsText, setTagsText] = useState('');
  const [campaignId, setCampaignId] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const campaigns = useLoad(() => api.get('/campaigns'), []);
  const toast = useToast();

  async function submit() {
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      if (tagsText) fd.append('tags', tagsText);
      if (campaignId) fd.append('campaign_id', campaignId);
      setResult(await api.post('/contacts/import', fd));
      onDone();
    } catch (err) { toast(err.message, 'error'); } finally { setBusy(false); }
  }

  if (result) return <Modal title="Import finished" onClose={onClose} footer={<button className="btn primary" onClick={onClose}>Done</button>}><ImportSummary r={result} /></Modal>;

  return (
    <Modal title="Import contacts from CSV or Excel" onClose={onClose} footer={<>
      <button className="btn" onClick={onClose}>Cancel</button>
      <button className="btn primary" onClick={submit} disabled={!file || busy}>{busy ? 'Importing…' : 'Import'}</button>
    </>}>
      <Field label="CSV or Excel (.xlsx) file" hint="Recognised columns: email (required), first_name, last_name, name, company, title, website, phone. Every other column is saved and usable as a {{variable}}. Existing contacts are updated, not duplicated.">
        <input className="input" type="file" accept=".csv,.tsv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" onChange={(e) => setFile(e.target.files[0])} style={{ paddingTop: 6 }} />
      </Field>
      <Field label="Tags (optional, comma separated)"><input className="input" value={tagsText} onChange={(e) => setTagsText(e.target.value)} placeholder="saas, pakistan" /></Field>
      <Field label="Also add to campaign (optional)">
        <select className="select" value={campaignId} onChange={(e) => setCampaignId(e.target.value)}>
          <option value="">Don't add to a campaign</option>
          {(campaigns.data || []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </Field>
      <p className="faint small">Tip: verify your list with an email-verification service before importing. Bounces above ~3% hurt your domain.</p>
    </Modal>
  );
}

function AddModal({ onClose, onDone }) {
  const [f, setF] = useState({ email: '', first_name: '', last_name: '', company: '', title: '', website: '', tags: '' });
  const toast = useToast();
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  async function save() {
    try {
      await api.post('/contacts', { ...f, tags: f.tags.split(',').map((t) => t.trim()).filter(Boolean) });
      toast('Contact added'); onDone();
    } catch (err) { toast(err.message, 'error'); }
  }
  return (
    <Modal title="Add contact" onClose={onClose} footer={<>
      <button className="btn" onClick={onClose}>Cancel</button>
      <button className="btn primary" onClick={save} disabled={!f.email}>Add contact</button>
    </>}>
      <Field label="Email"><input className="input" type="email" value={f.email} onChange={set('email')} autoFocus /></Field>
      <div className="form-grid">
        <Field label="First name"><input className="input" value={f.first_name} onChange={set('first_name')} /></Field>
        <Field label="Last name"><input className="input" value={f.last_name} onChange={set('last_name')} /></Field>
        <Field label="Company"><input className="input" value={f.company} onChange={set('company')} /></Field>
        <Field label="Title"><input className="input" value={f.title} onChange={set('title')} /></Field>
        <Field label="Website"><input className="input" value={f.website} onChange={set('website')} /></Field>
        <Field label="Tags"><input className="input" value={f.tags} onChange={set('tags')} placeholder="comma separated" /></Field>
      </div>
    </Modal>
  );
}
