import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Send } from 'lucide-react';
import { api } from '../api.js';
import { useLoad, Loading, ErrorBox, Empty, CampaignBadge, Badge, Modal, Field, useToast } from '../components/ui.jsx';
import { num, pct, timeAgo } from '../utils.js';

const DEFAULT_STEPS = [
  {
    delay_days: 0,
    subject: '{Quick|Short} question, {{first_name}}',
    body: `Hi {{first_name|there}},\n\nI noticed {{company}} is ... and thought this might be useful.\n\nWe built [Your Product](https://yourproduct.com) to help teams like yours ...\n\nWould you be open to a quick 15-minute chat this week?`,
    thread_reply: true,
  },
  { delay_days: 3, subject: '', body: `Hi {{first_name|there}},\n\nOne more thought: ... (add a benefit or a short example here).\n\nWorth a quick chat?`, thread_reply: true },
  { delay_days: 4, subject: '', body: `Hi {{first_name|there}},\n\nHappy to send a 2-minute video instead of a call, if that's easier. Want me to?`, thread_reply: true },
  { delay_days: 5, subject: '', body: `Hi {{first_name|there}},\n\nI don't want to clutter your inbox, so this is my last note. If now isn't the right time, no worries at all.\n\nIf it ever becomes a priority, just reply here.`, thread_reply: true },
];

export default function Campaigns() {
  const { data, loading, error } = useLoad(() => api.get('/campaigns'), []);
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [mode, setMode] = useState('template');
  const navigate = useNavigate();
  const toast = useToast();

  async function create(e) {
    e?.preventDefault();
    try {
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
      if (mode === 'manual') {
        // Only the timing is set here; every contact's emails are written one by one
        const steps = DEFAULT_STEPS.map((s) => ({ delay_days: s.delay_days, subject: '', body: '', thread_reply: true }));
        const c = await api.post('/campaigns', { name, description, timezone: tz, kind: 'manual', steps });
        navigate(`/campaigns/${c.id}`);
      } else {
        const c = await api.post('/campaigns', { name, description, timezone: tz, steps: DEFAULT_STEPS });
        navigate(`/campaigns/${c.id}?tab=edit`);
      }
    } catch (err) {
      toast(err.message, 'error');
    }
  }

  return (
    <div className="page">
      <div className="page-head">
        <div><h1>Campaigns</h1><p>Each campaign is a sequence: a first email and automatic follow-ups.</p></div>
        <button className="btn primary" onClick={() => setCreating(true)}><Plus size={15} />New campaign</button>
      </div>
      <ErrorBox error={error} />
      {loading ? <Loading /> : !data?.length ? (
        <div className="card"><Empty icon={Send} title="No campaigns yet" action={<button className="btn primary" onClick={() => setCreating(true)}><Plus size={15} />New campaign</button>}>
          Create your first campaign. We'll pre-fill a first email and 3 follow-ups you can edit, or write them with AI.
        </Empty></div>
      ) : (
        <div className="card table-wrap">
          <table>
            <thead><tr>
              <th>Campaign</th><th>Status</th><th className="num">Contacts</th><th className="num">Sent</th>
              <th className="num">Opened</th><th className="num">Clicked</th><th className="num">Replied</th><th className="num">Bounced</th>
            </tr></thead>
            <tbody>
              {data.map((c) => {
                const s = c.stats;
                return (
                  <tr key={c.id} className="clickable" onClick={() => navigate(`/campaigns/${c.id}`)}>
                    <td><div className="person" style={{ maxWidth: 380 }}><b>{c.name}</b>{c.description && <span className="truncate" style={{ color: 'var(--text-2)' }} title={c.description}>{c.description}</span>}<span>{c.step_count} email{c.step_count === 1 ? '' : 's'}{c.kind === 'manual' ? ' per contact' : ''} · updated {timeAgo(c.updated_at)}</span></div></td>
                    <td><div className="row" style={{ gap: 4 }}><CampaignBadge status={c.status} />{c.kind === 'personalized' && <Badge color="violet">personal</Badge>}{c.kind === 'manual' && <Badge color="blue">written by you</Badge>}</div></td>
                    <td className="num">{num(s.enrolled)}</td>
                    <td className="num">{num(s.emails_sent)}</td>
                    <td className="num">{pct(s.opened, s.contacted)}</td>
                    <td className="num">{pct(s.clicked, s.contacted)}</td>
                    <td className="num"><b>{pct(s.replied, s.contacted)}</b></td>
                    <td className="num">{pct(s.bounced, s.contacted)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {creating && (
        <Modal title="New campaign" onClose={() => setCreating(false)} footer={<>
          <button className="btn" onClick={() => setCreating(false)}>Cancel</button>
          <button className="btn primary" onClick={create} disabled={!name.trim()}>Create campaign</button>
        </>}>
          <form onSubmit={create}>
            <Field label="Campaign name" hint="Only you see this. e.g. 'SaaS founders — Dec launch'">
              <input className="input" value={name} onChange={(e) => setName(e.target.value)} autoFocus />
            </Field>
            <Field label="How do you want to write the emails?">
              <div className="choice-list">
                <label className={`choice ${mode === 'template' ? 'on' : ''}`}>
                  <input type="radio" name="mode" checked={mode === 'template'} onChange={() => setMode('template')} />
                  <span><b>One template for everyone</b><small>Write the first email and follow-ups once, with {'{{first_name}}'}, {'{{company}}'} and so on. You can still rewrite them for any single contact.</small></span>
                </label>
                <label className={`choice ${mode === 'manual' ? 'on' : ''}`}>
                  <input type="radio" name="mode" checked={mode === 'manual'} onChange={() => setMode('manual')} />
                  <span><b>I'll write each contact's emails myself</b><small>For every contact you write their first email and each follow-up by hand. The campaign starts only when all of them are written.</small></span>
                </label>
              </div>
            </Field>
            <Field label="What is this campaign for? (optional)" hint="Who you're targeting and what you want from them.">
              <textarea className="textarea" rows={3} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="e.g. Agency owners in Dubai — offer a free audit and book a call" />
            </Field>
          </form>
        </Modal>
      )}
    </div>
  );
}
