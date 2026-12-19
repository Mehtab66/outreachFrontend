import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Sparkles, Search, Building2, Mail, FileText, Upload, Check as CheckIcon, X, RotateCcw, RefreshCw, ExternalLink,
  Plus, Pencil, Trash2, Send, ChevronRight, Undo2,
} from 'lucide-react';
import { api, qs } from '../api.js';
import { useLoad, Loading, Empty, Badge, Modal, Field, Alert, Pager, ErrorBox, Spinner, useToast, useDebounced } from '../components/ui.jsx';
import { num, timeAgo, fullName } from '../utils.js';

const STATUS_BADGE = {
  new: ['Not researched', ''], queued: ['Waiting', ''], researching: ['Researching…', 'blue'], writing: ['Writing…', 'blue'],
  review: ['Needs review', 'amber'], approved: ['Approved', 'green'], rejected: ['Rejected', ''], failed: ['Failed', 'red'],
};
const StatusBadge = ({ s }) => <Badge color={STATUS_BADGE[s]?.[1] ?? ''}>{STATUS_BADGE[s]?.[0] ?? s}</Badge>;
const FitBadge = ({ fit }) => (fit ? <Badge color={{ high: 'green', medium: 'amber', low: 'red' }[fit]}>{fit} fit</Badge> : null);

function useBrief() {
  const [briefId, setBriefId] = useState(localStorage.getItem('brief_id') || '');
  return [briefId, (v) => { setBriefId(v); localStorage.setItem('brief_id', v); }];
}

export default function AiOutreach() {
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') || 'overview';
  const status = useLoad(() => api.get('/ai/status'), []);
  const briefs = useLoad(() => api.get('/ai/briefs'), []);
  const [briefId, setBriefId] = useBrief();

  // Refresh counts while AI is working
  useEffect(() => {
    const busy = status.data && (status.data.companies.queued + status.data.companies.researching + status.data.drafts.queued + status.data.drafts.writing) > 0;
    if (!busy) return undefined;
    const t = setInterval(() => status.reload(), 4000);
    return () => clearInterval(t);
  }, [status.data]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!briefId && briefs.data?.length) setBriefId(String(briefs.data[0].id));
  }, [briefs.data]); // eslint-disable-line react-hooks/exhaustive-deps

  const st = status.data;
  const go = (t, extra = {}) => setParams({ tab: t, ...extra });

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <div className="row"><h1>AI research</h1>
            {st && (st.configured ? <Badge color={st.mock ? 'amber' : 'green'}>{st.mock ? 'Mock mode (fake answers)' : 'Grok connected'}</Badge> : <Badge color="red">Not set up</Badge>)}
          </div>
          <p>Research companies, write personal emails, and approve everything yourself before anything is sent.</p>
        </div>
        <div className="row">
          <span className="muted small">Brief:</span>
          <select className="select" style={{ width: 220 }} value={briefId} onChange={(e) => setBriefId(e.target.value)}>
            <option value="">Choose a brief…</option>
            {(briefs.data || []).map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
        </div>
      </div>

      {st && !st.configured && (
        <Alert type="warn"><b>AI is not set up.</b> Get an API key from <a href="https://console.x.ai" target="_blank" rel="noreferrer">console.x.ai</a>, add <code>XAI_API_KEY=your-key</code> to <code>server/.env</code> and restart the server. To try the flow for free first, use <code>XAI_API_KEY=mock</code>.</Alert>
      )}
      {st && st.configured && !st.workers && <Alert type="info">The AI worker is off (<code>DISABLE_AI_WORKER=true</code>), so research and writing jobs won't run.</Alert>}

      <div className="tabs">
        {[
          ['overview', 'Overview'],
          ['companies', `Companies${st?.companies.review ? ` · ${st.companies.review} to review` : ''}`],
          ['emails', `Personal emails${st?.drafts.review ? ` · ${st.drafts.review} to review` : ''}`],
          ['briefs', `Briefs (${briefs.data?.length ?? 0})`],
        ].map(([k, l]) => <button key={k} className={`tab ${tab === k ? 'active' : ''}`} onClick={() => go(k)}>{l}</button>)}
      </div>

      {tab === 'overview' && <Overview st={st} briefId={briefId} go={go} hasBriefs={!!briefs.data?.length} reload={status.reload} />}
      {tab === 'companies' && <CompaniesTab briefId={briefId} importId={params.get('import')} onChange={status.reload} />}
      {tab === 'emails' && <EmailsTab briefId={briefId} onChange={status.reload} />}
      {tab === 'briefs' && <BriefsTab briefs={briefs} briefId={briefId} setBriefId={setBriefId} />}
    </div>
  );
}

/* ============================ Overview ============================ */
function Overview({ st, briefId, go, hasBriefs, reload }) {
  const navigate = useNavigate();
  const toast = useToast();
  const [busy, setBusy] = useState('');
  if (!st) return <Loading />;
  const c = st.companies; const d = st.drafts;

  async function act(key, fn) {
    if (!briefId) return toast('Choose a brief at the top first', 'error');
    setBusy(key);
    try { await fn(); reload(); } catch (err) { toast(err.message, 'error'); } finally { setBusy(''); }
  }

  const steps = [
    { n: 1, icon: FileText, title: 'Describe what you are marketing', text: hasBriefs ? `${st.briefs} brief(s) saved. The AI uses the selected brief for research and writing.` : 'Create a brief: your product, who it is for and what you want them to do.', action: <button className="btn sm" onClick={() => go('briefs')}>{hasBriefs ? 'Manage briefs' : 'Create a brief'}</button>, done: hasBriefs },
    { n: 2, icon: Upload, title: 'Import your list', text: 'Upload a CSV or Excel file. The AI matches the columns and separates people with and without a company.', action: <Link className="btn sm" to="/contacts/import">Import a file</Link>, done: c.new + c.queued + c.researching + c.review + c.approved + c.rejected + c.failed > 0 },
    { n: 3, icon: Search, title: 'AI researches each company', text: `${num(c.new)} not researched · ${num(c.queued + c.researching)} in progress · ${num(c.failed)} failed`, action: <button className="btn sm primary" disabled={!c.new || !!busy} onClick={() => act('r', async () => { const r = await api.post('/ai/companies/research', { brief_id: Number(briefId), status: 'new' }); toast(`Researching ${r.queued} companies`); })}>{busy === 'r' ? <Spinner /> : <Sparkles size={14} />}Research {num(c.new)} companies</button>, done: c.review + c.approved + c.rejected > 0 },
    { n: 4, icon: Building2, title: 'You review the research', text: `${num(c.review)} waiting for you · ${num(c.approved)} approved · ${num(c.rejected)} rejected. Edit anything that's wrong, then approve.`, action: <button className="btn sm" onClick={() => go('companies', { status: 'review' })}>Review companies</button>, done: c.approved > 0, attention: c.review > 0 },
    { n: 5, icon: Mail, title: 'AI writes personal emails', text: `For people at approved companies: a first email + 3 follow-ups each. ${num(d.queued + d.writing)} in progress.`, action: <button className="btn sm primary" disabled={!c.approved || !!busy} onClick={() => act('w', async () => { const r = await api.post('/ai/drafts/generate', { brief_id: Number(briefId) }); toast(r.queued ? `Writing emails for ${r.queued} people` : 'Everyone at approved companies already has emails'); })}>{busy === 'w' ? <Spinner /> : <Sparkles size={14} />}Write emails</button>, done: d.review + d.approved > 0 },
    { n: 6, icon: Pencil, title: 'You review the emails', text: `${num(d.review)} waiting for you · ${num(d.approved)} approved.`, action: <button className="btn sm" onClick={() => go('emails', { status: 'review' })}>Review emails</button>, done: d.approved > 0, attention: d.review > 0 },
    { n: 7, icon: Send, title: 'Create the campaign', text: `Only people whose emails you approved are added. It starts as a draft; you launch it.`, action: <button className="btn sm primary" disabled={!d.approved || !!busy} onClick={() => act('c', async () => { const r = await api.post('/ai/campaigns/personalized', { brief_id: Number(briefId), timezone: Intl.DateTimeFormat().resolvedOptions().timeZone }); navigate(`/campaigns/${r.campaign_id}`); })}><Send size={14} />Create campaign ({num(d.approved)})</button> },
  ];

  return (
    <>
      <div className="card mb">
        <div className="card-head"><h2>How it works</h2><span className="faint small">People without a company get a general AI sequence from the import screen</span></div>
        <ul className="pipeline">
          {steps.map((s) => (
            <li key={s.n} className={s.attention ? 'attention' : s.done ? 'done' : ''}>
              <div className="pipeline-num">{s.done && !s.attention ? <CheckIcon size={14} /> : s.n}</div>
              <div className="pipeline-text"><b>{s.title}</b><span>{s.text}</span></div>
              {s.action}
            </li>
          ))}
        </ul>
      </div>
      {st.sequences_pending?.length > 0 && (
        <div className="card mb">
          <div className="card-head"><h2>Sequences waiting for your review</h2><span className="faint small">For people without a company. They can't launch until you approve them.</span></div>
          <ul className="feed">
            {st.sequences_pending.map((c) => (
              <li key={c.id}>
                <div className="feed-text"><b>{c.name}</b><div className="faint small">{num(c.contacts)} contacts · first email + follow-ups written by AI</div></div>
                <button className="btn sm primary" onClick={() => navigate(`/campaigns/${c.id}?tab=emails`)}>Review emails</button>
              </li>
            ))}
          </ul>
        </div>
      )}
      <div className="stats">
        <div className="stat"><div className="stat-label">Companies researched (30 days)</div><div className="stat-value">{num(st.usage.researched)}</div></div>
        <div className="stat"><div className="stat-label">Email sets written</div><div className="stat-value">{num(st.usage.written)}</div></div>
        <div className="stat"><div className="stat-label">Web searches</div><div className="stat-value">{num(st.usage.search_calls)}</div></div>
        <div className="stat"><div className="stat-label">Estimated AI cost</div><div className="stat-value">${st.usage.estimated_cost_usd.toFixed(2)}</div><div className="stat-sub">{st.mock ? 'mock mode: nothing charged' : 'rough estimate'}</div></div>
      </div>
      <p className="faint small">Models: research <code>{st.research_model}</code> (with web search), writing <code>{st.writing_model}</code>. Change them in <code>server/.env</code>.</p>
    </>
  );
}

/* ============================ Companies ============================ */
const COMPANY_FILTERS = [['', 'All'], ['review', 'Needs review'], ['approved', 'Approved'], ['new', 'Not researched'], ['queued', 'Waiting'], ['researching', 'Researching'], ['failed', 'Failed'], ['rejected', 'Rejected']];

function CompaniesTab({ briefId, importId, onChange }) {
  const [params] = useSearchParams();
  const [status, setStatus] = useState(params.get('status') || '');
  const [fit, setFit] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState([]);
  const [open, setOpen] = useState(null);
  const q = useDebounced(search);
  const list = useLoad(() => api.get(`/ai/companies${qs({ status, fit, search: q, page, import_id: importId })}`), [status, fit, q, page, importId]);
  const toast = useToast();
  const rows = list.data?.rows || [];
  const counts = list.data?.counts || {};
  const working = (counts.queued || 0) + (counts.researching || 0) > 0;

  useEffect(() => {
    if (!working) return undefined;
    const t = setInterval(() => { list.reload(); onChange(); }, 4000);
    return () => clearInterval(t);
  }, [working]); // eslint-disable-line react-hooks/exhaustive-deps

  async function bulk(action) {
    try {
      if (action === 'research') {
        if (!briefId) return toast('Choose a brief at the top first', 'error');
        const r = await api.post('/ai/companies/research', { brief_id: Number(briefId), ids: selected });
        toast(`Researching ${r.queued} companies`);
      } else {
        const r = await api.post(`/ai/companies/${action}`, { ids: selected });
        toast(`${r.updated} compan${r.updated === 1 ? 'y' : 'ies'} ${action === 'approve' ? 'approved' : 'rejected'}`);
      }
      setSelected([]); list.reload(); onChange();
    } catch (err) { toast(err.message, 'error'); }
  }

  return (
    <>
      {importId && <Alert type="info">Showing companies from one import. <Link to="/ai?tab=companies">Show all companies</Link></Alert>}
      <div className="row wrap mb">
        <div className="chips">
          {COMPANY_FILTERS.map(([k, l]) => (
            <button key={k} className={`chip ${status === k ? 'on' : ''}`} onClick={() => { setStatus(k); setPage(1); setSelected([]); }}>{l}<span className="n">{num(counts[k || 'all'])}</span></button>
          ))}
        </div>
        <div className="spacer" />
        <select className="select" style={{ width: 130, height: 30 }} value={fit} onChange={(e) => { setFit(e.target.value); setPage(1); }}>
          <option value="">Any fit</option><option value="high">High fit</option><option value="medium">Medium fit</option><option value="low">Low fit</option>
        </select>
        <div className="search-wrap" style={{ width: 220 }}><Search size={15} /><input className="input search" placeholder="Search companies" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} /></div>
      </div>
      {selected.length > 0 && (
        <div className="bulk-bar mb">
          <b>{selected.length} selected</b>
          <button className="btn sm" onClick={() => bulk('research')}><Sparkles size={14} />Research</button>
          <button className="btn sm" onClick={() => bulk('approve')}><CheckIcon size={14} />Approve</button>
          <button className="btn sm danger" onClick={() => bulk('reject')}><X size={14} />Reject</button>
          <button className="btn sm ghost" onClick={() => setSelected([])}>Clear</button>
        </div>
      )}
      <div className="card">
        {list.loading && !list.data ? <Loading /> : !rows.length ? (
          <Empty icon={Building2} title="No companies here" action={<Link className="btn primary" to="/contacts/import"><Upload size={15} />Import a file</Link>}>Companies appear here when you import contacts that have a company or a company email address.</Empty>
        ) : (
          <>
            <div className="table-wrap">
              <table>
                <thead><tr>
                  <th style={{ width: 30 }}><input type="checkbox" checked={selected.length === rows.length} onChange={(e) => setSelected(e.target.checked ? rows.map((r) => r.id) : [])} /></th>
                  <th>Company</th><th>Status</th><th>What they do</th><th className="num">People</th><th>Researched</th><th />
                </tr></thead>
                <tbody>
                  {rows.map((co) => (
                    <tr key={co.id} className="clickable" onClick={() => setOpen(co.id)}>
                      <td onClick={(e) => e.stopPropagation()}><input type="checkbox" checked={selected.includes(co.id)} onChange={(e) => setSelected(e.target.checked ? [...selected, co.id] : selected.filter((x) => x !== co.id))} /></td>
                      <td><div className="person"><b>{co.name}</b><span>{co.domain || 'no website'}</span></div></td>
                      <td><div className="row wrap" style={{ gap: 4 }}><StatusBadge s={co.status} /><FitBadge fit={co.research?.fit} />{co.edited && <Badge color="violet">edited</Badge>}</div>{co.error && <div className="small truncate" style={{ color: 'var(--red)', maxWidth: 220 }} title={co.error}>{co.error}</div>}</td>
                      <td className="small truncate muted" style={{ maxWidth: 380 }}>{co.research?.summary || '—'}</td>
                      <td className="num">{co.contact_count}</td>
                      <td className="nowrap faint small">{timeAgo(co.researched_at)}</td>
                      <td><ChevronRight size={16} color="var(--text-3)" /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pager page={page} limit={list.data.limit} total={list.data.total} onPage={setPage} />
          </>
        )}
      </div>
      {open && <CompanyModal id={open} briefId={briefId} onClose={() => setOpen(null)} onChange={() => { list.reload(); onChange(); }} />}
    </>
  );
}

const toLines = (a) => (Array.isArray(a) ? a.join('\n') : a || '');

function CompanyModal({ id, briefId, onClose, onChange }) {
  const d = useLoad(() => api.get(`/ai/companies/${id}`), [id]);
  const [form, setForm] = useState(null);
  const [busy, setBusy] = useState('');
  const toast = useToast();
  const co = d.data?.company;

  const toForm = (r = {}) => ({
    ...r,
    signals: toLines(r.signals),
    operations: { services: '', how_they_work: '', team: '', customers: '', ...(r.operations || {}), tools: toLines(r.operations?.tools) },
    gaps: (r.gaps?.length ? r.gaps : (r.pain_points || []).map((p) => ({ gap: p, evidence: '', solution: '' }))).map((g) => ({ ...g })),
  });
  useEffect(() => {
    if (co) setForm({ name: co.name, website: co.website, ...toForm(co.research || {}) });
  }, [co?.id, co?.research]); // eslint-disable-line react-hooks/exhaustive-deps

  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const setOps = (patch) => setForm((f) => ({ ...f, operations: { ...f.operations, ...patch } }));
  const setGap = (i, patch) => setForm((f) => ({ ...f, gaps: f.gaps.map((g, j) => (j === i ? { ...g, ...patch } : g)) }));
  const payload = () => ({
    name: form.name,
    website: form.website,
    research: co.research ? {
      ...form,
      signals: form.signals.split('\n'),
      operations: { ...form.operations, tools: form.operations.tools.split('\n') },
      gaps: form.gaps,
    } : undefined,
  });

  async function run(key, fn, msg) {
    setBusy(key);
    try { await fn(); if (msg) toast(msg); await d.reload(); onChange(); } catch (err) { toast(err.message, 'error'); } finally { setBusy(''); }
  }
  const save = () => run('save', () => api.put(`/ai/companies/${id}`, payload()), 'Saved');
  const approve = () => run('approve', async () => { await api.put(`/ai/companies/${id}`, payload()); await api.post(`/ai/companies/${id}/approve`); }, 'Approved');
  const reject = () => run('reject', () => api.post(`/ai/companies/${id}/reject`), 'Rejected');
  const undo = () => run('undo', () => api.post(`/ai/companies/${id}/undo`), 'Moved back to review');
  const research = () => {
    if (!briefId && !co.brief_id) return toast('Choose a brief at the top first', 'error');
    return run('research', () => api.post('/ai/companies/research', { brief_id: Number(briefId || co.brief_id), ids: [id] }), 'Research started');
  };
  const resetAi = () => co.ai_research && setForm({ ...form, ...toForm(co.ai_research) });

  const canReview = co && co.research && ['review', 'approved', 'rejected'].includes(co.status);
  return (
    <Modal wide title={co ? co.name : 'Company'} onClose={onClose} footer={co && form && (
      <>
        {co.status === 'approved' || co.status === 'rejected' ? <button className="btn ghost" onClick={undo} disabled={!!busy}><Undo2 size={15} />Back to review</button> : null}
        <button className="btn ghost" onClick={research} disabled={!!busy || ['queued', 'researching'].includes(co.status)}><RefreshCw size={15} />{co.research ? 'Research again' : 'Research'}</button>
        <div className="spacer" />
        {canReview && <button className="btn danger" onClick={reject} disabled={!!busy}><X size={15} />Reject</button>}
        <button className="btn" onClick={save} disabled={!!busy}>Save</button>
        {canReview && <button className="btn primary" onClick={approve} disabled={!!busy}><CheckIcon size={15} />{busy === 'approve' ? 'Approving…' : 'Save & approve'}</button>}
      </>
    )}>
      {d.loading && !d.data ? <Loading /> : d.error ? <ErrorBox error={d.error} /> : form && (
        <>
          <div className="row wrap mb" style={{ gap: 6 }}>
            <StatusBadge s={co.status} /><FitBadge fit={form.fit} />{co.edited && <Badge color="violet">edited by you</Badge>}
            {co.brief_name && <span className="faint small">for brief “{co.brief_name}”</span>}
            {co.domain && <a className="small" href={co.website || `https://${co.domain}`} target="_blank" rel="noreferrer"><ExternalLink size={12} /> {co.domain}</a>}
          </div>
          {co.error && <Alert type="error">{co.error}</Alert>}
          {['queued', 'researching'].includes(co.status) && <Alert type="info"><Spinner /> The AI is researching this company. This usually takes under a minute.</Alert>}
          {co.research && co.research.found === false && <Alert type="warn">The AI could not find reliable information about this company. Add details yourself or reject it.</Alert>}

          <div className="grid grid-main">
            <div>
              <div className="form-grid">
                <Field label="Company name"><input className="input" value={form.name} onChange={(e) => set({ name: e.target.value })} /></Field>
                <Field label="Website"><input className="input" value={form.website || ''} onChange={(e) => set({ website: e.target.value })} /></Field>
              </div>
              {co.research ? (
                <>
                  <Field label="What they do"><textarea className="textarea" rows={3} value={form.summary || ''} onChange={(e) => set({ summary: e.target.value })} /></Field>
                  <div className="form-grid" style={{ gridTemplateColumns: '1fr 1fr 1fr' }}>
                    <Field label="Industry"><input className="input" value={form.industry || ''} onChange={(e) => set({ industry: e.target.value })} /></Field>
                    <Field label="Location"><input className="input" value={form.location || ''} onChange={(e) => set({ location: e.target.value })} /></Field>
                    <Field label="Size"><input className="input" value={form.size || ''} onChange={(e) => set({ size: e.target.value })} /></Field>
                  </div>
                  <div className="form-section">How they operate</div>
                  <Field label="Services: what they offer, to whom"><textarea className="textarea" rows={2} value={form.operations.services} onChange={(e) => setOps({ services: e.target.value })} /></Field>
                  <Field label="How they work day to day" hint="Process, workflow, channels, locations, what's done in-house"><textarea className="textarea" rows={3} value={form.operations.how_they_work} onChange={(e) => setOps({ how_they_work: e.target.value })} /></Field>
                  <div className="form-grid">
                    <Field label="Team and key roles"><textarea className="textarea" rows={3} value={form.operations.team} onChange={(e) => setOps({ team: e.target.value })} /></Field>
                    <Field label="Tools they use" hint="One per line"><textarea className="textarea" rows={3} value={form.operations.tools} onChange={(e) => setOps({ tools: e.target.value })} /></Field>
                  </div>
                  <Field label="Their customers"><textarea className="textarea" rows={2} value={form.operations.customers} onChange={(e) => setOps({ customers: e.target.value })} /></Field>
                  <Field label="Recent signals" hint="One per line: hiring, news, launches…"><textarea className="textarea" rows={2} value={form.signals} onChange={(e) => set({ signals: e.target.value })} /></Field>

                  <div className="form-section">Gaps: where our product fits</div>
                  {form.gaps.map((g, i) => (
                    <div key={i} className="gap-row">
                      <div className="gap-row-head"><b>Gap {i + 1}</b><button className="icon-btn" title="Remove gap" onClick={() => set({ gaps: form.gaps.filter((_, j) => j !== i) })}><Trash2 size={14} /></button></div>
                      <Field label="The gap in how they work"><input className="input" value={g.gap} onChange={(e) => setGap(i, { gap: e.target.value })} /></Field>
                      <Field label="Evidence" hint="What points to it, or 'inferred from…'"><input className="input" value={g.evidence} onChange={(e) => setGap(i, { evidence: e.target.value })} /></Field>
                      <Field label="Our solution"><textarea className="textarea" rows={2} value={g.solution} onChange={(e) => setGap(i, { solution: e.target.value })} /></Field>
                    </div>
                  ))}
                  <button className="btn sm mb" onClick={() => set({ gaps: [...form.gaps, { gap: '', evidence: '', solution: '' }] })}><Plus size={14} />Add a gap</button>
                  <Field label="Summary: how our product helps them"><textarea className="textarea" rows={2} value={form.how_we_help || ''} onChange={(e) => set({ how_we_help: e.target.value })} /></Field>
                  <Field label="Personal opening line" hint="Used to start their first email. Make sure it's true."><textarea className="textarea" rows={2} value={form.personal_line || ''} onChange={(e) => set({ personal_line: e.target.value })} /></Field>
                  <div className="form-grid">
                    <Field label="Fit"><select className="select" value={form.fit || 'medium'} onChange={(e) => set({ fit: e.target.value })}><option value="high">High</option><option value="medium">Medium</option><option value="low">Low</option></select></Field>
                    <Field label="Why"><input className="input" value={form.fit_reason || ''} onChange={(e) => set({ fit_reason: e.target.value })} /></Field>
                  </div>
                  {co.edited && co.ai_research && <button className="btn sm ghost" onClick={resetAi}><RotateCcw size={13} />Reset to the AI's version</button>}
                </>
              ) : <Empty icon={Search} title="Not researched yet">Click “Research” to let the AI look this company up.</Empty>}
            </div>
            <div>
              <h3 style={{ marginBottom: 8 }}>Sources</h3>
              {co.sources?.length ? (
                <ul className="source-list">{co.sources.map((u) => <li key={u}><a href={u} target="_blank" rel="noreferrer"><ExternalLink size={11} /> {u.replace(/^https?:\/\//, '').slice(0, 60)}</a></li>)}</ul>
              ) : <p className="faint small">{co.research ? 'No sources returned.' : '—'}</p>}
              <h3 style={{ margin: '18px 0 8px' }}>People here ({d.data.contacts.length})</h3>
              <ul className="feed card" style={{ boxShadow: 'none' }}>
                {d.data.contacts.map((ct) => (
                  <li key={ct.id}>
                    <div className="feed-text"><Link to={`/contacts/${ct.id}`}><b>{fullName(ct)}</b></Link><div className="faint small">{ct.title || ct.email}</div></div>
                    {ct.draft_status ? <StatusBadge s={ct.draft_status} /> : <span className="faint small">no emails yet</span>}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </>
      )}
    </Modal>
  );
}

/* ============================ Personal emails ============================ */
const DRAFT_FILTERS = [['', 'All'], ['review', 'Needs review'], ['approved', 'Approved'], ['queued', 'Waiting'], ['writing', 'Writing'], ['failed', 'Failed'], ['rejected', 'Rejected']];

function EmailsTab({ briefId, onChange }) {
  const [params] = useSearchParams();
  const [status, setStatus] = useState(params.get('status') || 'review');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const q = useDebounced(search);
  const list = useLoad(() => api.get(`/ai/drafts${qs({ status, search: q, page, brief_id: briefId })}`), [status, q, page, briefId]);
  const toast = useToast();
  const navigate = useNavigate();
  const counts = list.data?.counts || {};
  const working = (counts.queued || 0) + (counts.writing || 0) > 0;

  useEffect(() => {
    if (!working) return undefined;
    const t = setInterval(() => { list.reload(); onChange(); }, 4000);
    return () => clearInterval(t);
  }, [working]); // eslint-disable-line react-hooks/exhaustive-deps

  async function writeAll() {
    if (!briefId) return toast('Choose a brief at the top first', 'error');
    try {
      const r = await api.post('/ai/drafts/generate', { brief_id: Number(briefId) });
      toast(r.queued ? `Writing emails for ${r.queued} people` : 'Everyone at approved companies already has emails');
      setStatus(''); list.reload(); onChange();
    } catch (err) { toast(err.message, 'error'); }
  }
  async function approveAll() {
    const ids = (list.data?.rows || []).filter((d) => d.status === 'review').map((d) => d.id);
    if (!ids.length) return;
    if (!confirm(`Approve the ${ids.length} email set(s) shown on this page without changes?`)) return;
    const r = await api.post('/ai/drafts/approve', { ids });
    toast(`${r.updated} approved`); list.reload(); onChange();
  }
  async function createCampaign() {
    try {
      const r = await api.post('/ai/campaigns/personalized', { brief_id: Number(briefId), timezone: Intl.DateTimeFormat().resolvedOptions().timeZone });
      navigate(`/campaigns/${r.campaign_id}`);
    } catch (err) { toast(err.message, 'error'); }
  }

  return (
    <>
      <div className="row wrap mb">
        <div className="chips">
          {DRAFT_FILTERS.map(([k, l]) => <button key={k} className={`chip ${status === k ? 'on' : ''}`} onClick={() => { setStatus(k); setPage(1); }}>{l}<span className="n">{num(counts[k || 'all'])}</span></button>)}
        </div>
        <div className="spacer" />
        <div className="search-wrap" style={{ width: 200 }}><Search size={15} /><input className="input search" placeholder="Search" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} /></div>
        <button className="btn" onClick={writeAll}><Sparkles size={15} />Write for approved companies</button>
        {status === 'review' && counts.review > 0 && <button className="btn" onClick={approveAll}><CheckIcon size={15} />Approve all on page</button>}
        {counts.approved > 0 && <button className="btn primary" onClick={createCampaign}><Send size={15} />Create campaign ({num(counts.approved)})</button>}
      </div>
      {list.loading && !list.data ? <Loading /> : !list.data?.rows.length ? (
        <div className="card"><Empty icon={Mail} title={status === 'review' ? 'Nothing to review' : 'No emails here'}>Approve some companies first, then click “Write for approved companies”.</Empty></div>
      ) : (
        <>
          {list.data.rows.map((d) => <DraftCard key={d.id} d={d} onChange={() => { list.reload(); onChange(); }} />)}
          <div className="card"><Pager page={page} limit={list.data.limit} total={list.data.total} onPage={setPage} /></div>
        </>
      )}
    </>
  );
}

function DraftCard({ d, onChange }) {
  const [steps, setSteps] = useState(d.steps.map((s) => ({ ...s })));
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState('');
  const toast = useToast();
  useEffect(() => { setSteps(d.steps.map((s) => ({ ...s }))); setDirty(false); }, [d.id, d.steps]);
  const update = (i, patch) => { setSteps((s) => s.map((x, j) => (j === i ? { ...x, ...patch } : x))); setDirty(true); };

  async function run(key, fn, msg) {
    setBusy(key);
    try { await fn(); if (msg) toast(msg); setDirty(false); onChange(); } catch (err) { toast(err.message, 'error'); } finally { setBusy(''); }
  }
  const save = () => run('save', () => api.put(`/ai/drafts/${d.id}`, { steps }), 'Saved');
  const approve = () => run('approve', async () => { if (dirty) await api.put(`/ai/drafts/${d.id}`, { steps }); await api.post(`/ai/drafts/${d.id}/approve`); }, 'Approved');
  const reject = () => run('reject', () => api.post(`/ai/drafts/${d.id}/reject`), 'Rejected');
  const regen = () => { if (confirm('Write these emails again? Your edits will be replaced.')) run('regen', () => api.post(`/ai/drafts/${d.id}/regenerate`), 'Rewriting…'); };
  const undo = () => run('undo', () => api.post(`/ai/drafts/${d.id}/undo`), 'Moved back to review');
  const pending = ['queued', 'writing'].includes(d.status);

  return (
    <div className="card mb draft-card">
      <div className="card-head">
        <div className="person"><b>{fullName(d)} <span className="faint" style={{ fontWeight: 400 }}>· {d.title || 'role unknown'}</span></b><span>{d.email} · {d.company_name || 'no company'}</span></div>
        <div className="row" style={{ gap: 6 }}>
          <StatusBadge s={d.status} /><FitBadge fit={d.fit} />{d.edited && <Badge color="violet">edited</Badge>}{d.in_campaign && <Badge color="blue">in campaign</Badge>}
        </div>
      </div>
      <div className="card-body">
        {d.error && <Alert type="error">{d.error}</Alert>}
        {pending ? <div className="row muted"><Spinner /> The AI is writing these emails…</div> : (
          <div className="draft-steps">
            {steps.map((s, i) => (
              <div key={i} className="draft-step">
                <div className="draft-step-label">{i === 0 ? 'Email 1' : `Follow-up ${i}`}<span className="faint">{i === 0 ? '' : ' · sent as a reply'}</span></div>
                {i === 0 && <input className="input mb" style={{ marginBottom: 8 }} value={s.subject} onChange={(e) => update(i, { subject: e.target.value })} placeholder="Subject" disabled={d.status === 'approved'} />}
                <textarea className="textarea" rows={i === 0 ? 7 : 5} value={s.body} onChange={(e) => update(i, { body: e.target.value })} disabled={d.status === 'approved'} />
              </div>
            ))}
          </div>
        )}
      </div>
      {!pending && (
        <div className="modal-foot" style={{ borderRadius: '0 0 10px 10px' }}>
          {d.status === 'approved' || d.status === 'rejected' ? <button className="btn ghost" onClick={undo} disabled={!!busy}><Undo2 size={15} />{d.status === 'approved' ? 'Edit again' : 'Back to review'}</button> : null}
          {d.status !== 'approved' && <button className="btn ghost" onClick={regen} disabled={!!busy}><RefreshCw size={15} />Write again</button>}
          <div className="spacer" />
          {['review', 'failed'].includes(d.status) && d.steps.length > 0 && <button className="btn danger" onClick={reject} disabled={!!busy}><X size={15} />Reject</button>}
          {d.status !== 'approved' && d.steps.length > 0 && <button className="btn" onClick={save} disabled={!!busy || !dirty}>Save</button>}
          {['review', 'rejected'].includes(d.status) && <button className="btn primary" onClick={approve} disabled={!!busy}><CheckIcon size={15} />{dirty ? 'Save & approve' : 'Approve'}</button>}
        </div>
      )}
    </div>
  );
}

/* ============================ Briefs ============================ */
const EMPTY_BRIEF = { name: '', product: '', audience: '', goal: '', value_props: '', tone: 'Friendly, short and professional', website: '', extra: '' };

function BriefsTab({ briefs, briefId, setBriefId }) {
  const [editing, setEditing] = useState(null);
  const toast = useToast();
  async function remove(b) {
    if (!confirm(`Delete the brief "${b.name}"? Research and emails made with it will also be removed.`)) return;
    await api.del(`/ai/briefs/${b.id}`); toast('Deleted'); briefs.reload();
  }
  return (
    <>
      <div className="row mb">
        <p className="muted" style={{ margin: 0 }}>A brief tells the AI what you're marketing. Make one per product or project, and pick it at the top before researching or writing.</p>
        <div className="spacer" />
        <button className="btn primary" onClick={() => setEditing(EMPTY_BRIEF)}><Plus size={15} />New brief</button>
      </div>
      {!briefs.data?.length ? (
        <div className="card"><Empty icon={FileText} title="No briefs yet" action={<button className="btn primary" onClick={() => setEditing(EMPTY_BRIEF)}><Plus size={15} />New brief</button>}>Describe your product once and the AI uses it everywhere.</Empty></div>
      ) : (
        <div className="grid grid-2">
          {briefs.data.map((b) => (
            <div key={b.id} className={`card ${String(b.id) === String(briefId) ? 'card-selected' : ''}`}>
              <div className="card-head">
                <div className="person"><b>{b.name}</b><span>{b.website || 'no website'} · used by {b.campaigns} campaign(s)</span></div>
                <div className="row" style={{ gap: 2 }}>
                  {String(b.id) !== String(briefId) && <button className="btn sm" onClick={() => setBriefId(String(b.id))}>Use</button>}
                  <button className="icon-btn" onClick={() => setEditing(b)} title="Edit"><Pencil size={15} /></button>
                  <button className="icon-btn" onClick={() => remove(b)} title="Delete"><Trash2 size={15} /></button>
                </div>
              </div>
              <div className="card-body small" style={{ lineHeight: 1.6 }}>
                <div><span className="faint">Product:</span> {b.product}</div>
                {b.audience && <div><span className="faint">For:</span> {b.audience}</div>}
                {b.goal && <div><span className="faint">Goal:</span> {b.goal}</div>}
              </div>
            </div>
          ))}
        </div>
      )}
      {editing && <BriefModal initial={editing} onClose={() => setEditing(null)} onSaved={(b) => { setEditing(null); briefs.reload(); if (!briefId) setBriefId(String(b.id)); }} />}
    </>
  );
}

function BriefModal({ initial, onClose, onSaved }) {
  const [f, setF] = useState({ ...EMPTY_BRIEF, ...initial });
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  async function save() {
    setBusy(true);
    try { const b = initial.id ? await api.put(`/ai/briefs/${initial.id}`, f) : await api.post('/ai/briefs', f); toast('Brief saved'); onSaved(b); } catch (err) { toast(err.message, 'error'); } finally { setBusy(false); }
  }
  return (
    <Modal wide title={initial.id ? `Edit brief: ${initial.name}` : 'New brief'} onClose={onClose} footer={<>
      <button className="btn" onClick={onClose}>Cancel</button>
      <button className="btn primary" onClick={save} disabled={busy || !f.name || !f.product}>{busy ? 'Saving…' : 'Save brief'}</button>
    </>}>
      <div className="form-grid">
        <Field label="Name" hint="Just for you, e.g. 'Perfect CCM – practices'"><input className="input" value={f.name} onChange={set('name')} autoFocus /></Field>
        <Field label="Your website"><input className="input" value={f.website} onChange={set('website')} placeholder="https://…" /></Field>
      </div>
      <Field label="What are you marketing?" hint="Describe the product or service in a few sentences: what it does and the main features."><textarea className="textarea" rows={4} value={f.product} onChange={set('product')} /></Field>
      <Field label="Who is it for?" hint="The kind of companies and roles you want to reach."><textarea className="textarea" rows={2} value={f.audience} onChange={set('audience')} /></Field>
      <div className="form-grid">
        <Field label="What should they do?" hint="e.g. Book a 15-minute demo"><input className="input" value={f.goal} onChange={set('goal')} /></Field>
        <Field label="Tone"><input className="input" value={f.tone} onChange={set('tone')} /></Field>
      </div>
      <Field label="Key benefits and proof" hint="Results, customers, numbers you can prove. The AI will never invent any."><textarea className="textarea" rows={3} value={f.value_props} onChange={set('value_props')} /></Field>
      <Field label="Anything else?" hint="Things to avoid, words not to use, offers…"><textarea className="textarea" rows={2} value={f.extra} onChange={set('extra')} /></Field>
    </Modal>
  );
}
