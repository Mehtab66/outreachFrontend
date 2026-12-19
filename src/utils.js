export function timeAgo(date) {
  if (!date) return '—';
  const s = Math.round((Date.now() - new Date(date).getTime()) / 1000);
  const future = s < 0;
  const a = Math.abs(s);
  const fmt = (n, u) => (future ? `in ${n}${u}` : `${n}${u} ago`);
  if (a < 60) return future ? 'in a moment' : 'just now';
  if (a < 3600) return fmt(Math.floor(a / 60), 'm');
  if (a < 86400) return fmt(Math.floor(a / 3600), 'h');
  if (a < 86400 * 30) return fmt(Math.floor(a / 86400), 'd');
  return new Date(date).toLocaleDateString();
}

export const fmtDate = (d) => (d ? new Date(d).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }) : '—');
export const pct = (n, d) => (d ? `${((n / d) * 100).toFixed(1)}%` : '—');
export const fullName = (c) => [c?.first_name, c?.last_name].filter(Boolean).join(' ') || c?.email || 'Unknown';
export const num = (n) => (n ?? 0).toLocaleString();

export const EVENT_LABEL = {
  sent: 'Email sent',
  open: 'Opened',
  click: 'Clicked a link',
  reply: 'Replied',
  auto_reply: 'Auto-reply (out of office)',
  bounce: 'Bounced',
  soft_bounce: 'Soft bounce (temporary)',
  unsubscribe: 'Unsubscribed',
  failed: 'Send failed',
  campaign_started: 'Campaign started',
  campaign_paused: 'Campaign paused',
  campaign_created: 'Campaign created',
  sequence_approved: 'Emails approved',
};

export const TIMEZONES = (() => {
  try { return Intl.supportedValuesOf('timeZone'); } catch { return ['UTC', 'Asia/Karachi', 'America/New_York', 'Europe/London']; }
})();

export const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
