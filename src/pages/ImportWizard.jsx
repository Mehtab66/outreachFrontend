import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Upload, Sparkles, Users, Building2, Send, Search, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { api } from '../api.js';
import { useLoad, Field, Check, Alert, ErrorBox, Stat, Spinner, useToast } from '../components/ui.jsx';
import { num } from '../utils.js';

const FIELD_LABEL = {
  email: 'Email', first_name: 'First name', last_name: 'Last name', full_name: 'Full name', company: 'Company',
  website: 'Website', title: 'Job title / role', phone: 'Phone', custom: 'Keep as extra info', ignore: "Don't import",
};

export default function ImportWizard() {
  const [step, setStep] = useState(1);
  const [file, setFile] = useState(null);
  const [briefId, setBriefId] = useState(localStorage.getItem('brief_id') || '');
  const [guess, setGuess] = useState(true);
  const [tags, setTags] = useState('');
  const [preview, setPreview] = useState(null);
  const [mapping, setMapping] = useState({});
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const briefs = useLoad(() => api.get('/ai/briefs'), []);
  const status = useLoad(() => api.get('/ai/status'), []);
  const navigate = useNavigate();
  const toast = useToast();

  const chooseBrief = (v) => { setBriefId(v); localStorage.setItem('brief_id', v); };

  async function analyse() {
    setBusy(true); setError(null);
    try {
      const fd = new FormData(); fd.append('file', file);
      const p = await api.post('/ai/import/preview', fd);
      setPreview(p); setMapping(p.mapping); setStep(2);
    } catch (err) { setError(err); } finally { setBusy(false); }
  }

  async function commit() {
    setBusy(true); setError(null);
    try {
      const fd = new FormData();
      fd.append('file', file); fd.append('mapping', JSON.stringify(mapping));
      if (briefId) fd.append('brief_id', briefId);
      fd.append('guess_company', String(guess)); if (tags) fd.append('tags', tags);
      setResult(await api.post('/ai/import/commit', fd)); setStep(3);
    } catch (err) { setError(err); } finally { setBusy(false); }
  }

  async function startGeneral() {
    if (!briefId) return toast('Choose a brief first, so the AI knows what you are marketing', 'error');
    setBusy(true);
    try {
      const r = await api.post('/ai/campaigns/general', { brief_id: Number(briefId), import_id: result.import_id, timezone: Intl.DateTimeFormat().resolvedOptions().timeZone });
      if (r.ai_error) toast(`AI could not write the emails (${r.ai_error}). A simple template was used instead.`, 'error');
      navigate(`/campaigns/${r.campaign_id}?tab=edit`);
    } catch (err) { toast(err.message, 'error'); } finally { setBusy(false); }
  }

  async function startResearch() {
    if (!briefId) return toast('Choose a brief first, so the AI knows what to look for', 'error');
    setBusy(true);
    try {
      const r = await api.post('/ai/companies/research', { brief_id: Number(briefId), import_id: result.import_id });
      toast(`Researching ${r.queued} compan${r.queued === 1 ? 'y' : 'ies'}. You can review them as they finish.`);
      navigate(`/ai?tab=companies&import=${result.import_id}`);
    } catch (err) { toast(err.message, 'error'); } finally { setBusy(false); }
  }

  const used = Object.values(mapping);
  const s = result?.summary;
  const aiReady = status.data?.configured;

  return (
    <div className="page" style={{ maxWidth: 1000 }}>
      <Link to="/contacts" className="muted small row" style={{ marginBottom: 10 }}><ArrowLeft size={14} />Contacts</Link>
      <div className="page-head">
        <div><h1>Import contacts</h1><p>Upload any CSV or Excel file. The AI works out the columns, sorts people with and without a company, and suggests what to do next.</p></div>
      </div>
      <div className="steps-bar mb">
        {['Upload', 'Check columns', 'Summary & next steps'].map((l, i) => (
          <div key={l} className={`steps-bar-item ${step === i + 1 ? 'on' : step > i + 1 ? 'done' : ''}`}><span>{step > i + 1 ? <CheckCircle2 size={14} /> : i + 1}</span>{l}</div>
        ))}
      </div>
      <ErrorBox error={error} />

      {step === 1 && (
        <div className="card"><div className="card-body">
          {!aiReady && status.data && <Alert type="info">AI is not set up, so columns will be matched by simple rules. Add <code>XAI_API_KEY</code> to <code>server/.env</code> to turn on AI.</Alert>}
          <Field label="File" hint="CSV, TSV or Excel (.xlsx). Only an email column is required; everything else is optional.">
            <input className="input" type="file" accept=".csv,.tsv,.xlsx,text/csv" onChange={(e) => setFile(e.target.files[0])} style={{ paddingTop: 6 }} />
          </Field>
          <Field label="Brief (what you are marketing)" hint="Used later to research companies and write emails. You can also choose it on the next steps.">
            <div className="row">
              <select className="select" value={briefId} onChange={(e) => chooseBrief(e.target.value)}>
                <option value="">Choose later</option>
                {(briefs.data || []).map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
              </select>
              <Link className="btn" to="/ai?tab=briefs">New brief</Link>
            </div>
          </Field>
          <Check checked={guess} onChange={setGuess} label="Find companies from email addresses" hint="sara@acme.com → company Acme, website acme.com. Gmail, Yahoo, Outlook and similar addresses are skipped." />
          <Field label="Tags (optional)"><input className="input" value={tags} onChange={(e) => setTags(e.target.value)} placeholder="e.g. december-list" /></Field>
          <button className="btn primary" onClick={analyse} disabled={!file || busy}>{busy ? <><Spinner />Reading file…</> : <><Sparkles size={15} />Analyse file</>}</button>
        </div></div>
      )}

      {step === 2 && preview && (
        <div className="card">
          <div className="card-head">
            <div><h2>{preview.filename}</h2><span className="faint small">{num(preview.row_count)} rows · columns matched by {preview.source === 'ai' ? 'AI' : 'rules'}</span></div>
            {preview.source === 'ai' && <span className="badge violet"><Sparkles size={11} /> AI matched</span>}
          </div>
          {preview.ai_error && <div style={{ padding: '12px 18px 0' }}><Alert type="warn">AI matching failed ({preview.ai_error}), so simple rules were used. Check the columns below.</Alert></div>}
          <div className="table-wrap">
            <table>
              <thead><tr><th>Column in your file</th><th>Example values</th><th style={{ width: 230 }}>Import as</th></tr></thead>
              <tbody>
                {preview.headers.map((h) => (
                  <tr key={h}>
                    <td><b>{h}</b></td>
                    <td className="faint small truncate" style={{ maxWidth: 320 }}>{preview.sample.map((r) => r[h]).filter(Boolean).slice(0, 3).join(' · ') || '(empty)'}</td>
                    <td>
                      <select className="select" value={mapping[h]} onChange={(e) => setMapping({ ...mapping, [h]: e.target.value })}>
                        {preview.fields.map((f) => (
                          <option key={f} value={f} disabled={f !== mapping[h] && !['custom', 'ignore'].includes(f) && used.includes(f)}>{FIELD_LABEL[f]}</option>
                        ))}
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="row" style={{ padding: 14, borderTop: '1px solid var(--border)' }}>
            {!used.includes('email') && <span className="small" style={{ color: 'var(--red)' }}><AlertTriangle size={13} /> Choose which column has the email address</span>}
            <div className="spacer" />
            <button className="btn" onClick={() => setStep(1)}>Back</button>
            <button className="btn primary" onClick={commit} disabled={busy || !used.includes('email')}>{busy ? <><Spinner />Importing…</> : <><Upload size={15} />Import {num(preview.row_count)} rows</>}</button>
          </div>
        </div>
      )}

      {step === 3 && s && (
        <>
          <div className="stats">
            <Stat icon={Users} label="Contacts imported" value={num(s.valid)} sub={`${num(s.created)} new · ${num(s.updated)} updated`} />
            <Stat icon={Building2} label="With a company" value={num(s.with_company)} sub={`${num(s.unique_companies)} companies${s.guessed_from_email ? ` · ${s.guessed_from_email} found from email` : ''}`} />
            <Stat icon={Users} label="Without a company" value={num(s.without_company)} sub={`${num(s.free_email)} use Gmail/Yahoo etc.`} />
            <Stat icon={AlertTriangle} label="Skipped" value={num(s.invalid_count + s.duplicates_in_file)} sub={`${s.invalid_count} invalid · ${s.duplicates_in_file} duplicate`} />
          </div>

          <div className="card mb"><div className="card-body">
            <Field label="Brief for the next steps">
              <div className="row">
                <select className="select" value={briefId} onChange={(e) => chooseBrief(e.target.value)}>
                  <option value="">Choose a brief…</option>
                  {(briefs.data || []).map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
                </select>
                <Link className="btn" to="/ai?tab=briefs">New brief</Link>
              </div>
            </Field>
            {!aiReady && <Alert type="warn">AI is not set up. Add <code>XAI_API_KEY</code> to <code>server/.env</code> and restart the server to use research and AI writing.</Alert>}
          </div></div>

          <div className="grid grid-2">
            <div className="card next-card">
              <div className="card-body">
                <div className="next-icon"><Send size={18} /></div>
                <h2>{num(s.without_company)} people without a company</h2>
                <p className="muted">There's nothing to research, so they get one general sequence (first email + 3 follow-ups) written by AI from your brief. It waits for <b>your review</b>: you read the first email and all 3 follow-ups, edit them, and approve before it can launch.</p>
                <button className="btn primary" disabled={!s.without_company || busy} onClick={startGeneral}><Sparkles size={15} />Create campaign with AI emails</button>
              </div>
            </div>
            <div className="card next-card">
              <div className="card-body">
                <div className="next-icon"><Search size={18} /></div>
                <h2>{num(s.with_company)} people at {num(s.unique_companies)} companies</h2>
                <p className="muted">Your best leads. The AI researches each company against your brief. You review and approve every company, then review each person's personal emails. Nothing is sent until you launch.</p>
                <button className="btn primary" disabled={!s.unique_companies || busy || !aiReady} onClick={startResearch}><Sparkles size={15} />Research {num(s.unique_companies)} companies</button>
              </div>
            </div>
          </div>

          {s.invalid.length > 0 && (
            <Alert type="warn">
              {s.invalid_count} row(s) had no valid email and were skipped: {s.invalid.slice(0, 8).map((x) => `row ${x.row}${x.email ? ` ("${x.email}")` : ''}`).join(', ')}{s.invalid_count > 8 ? '…' : ''}
            </Alert>
          )}
        </>
      )}
    </div>
  );
}
