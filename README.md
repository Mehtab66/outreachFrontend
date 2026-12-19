# outreachFrontend

React dashboard for the self-hosted cold email outreach system: campaigns and follow-up sequences, contacts, replies inbox, mailboxes, and tracking of opens, clicks, replies, bounces and unsubscribes.

Backend: [outreachbacktend](https://github.com/Mehtab66/outreachbacktend)

**Stack:** React 18 · Vite · React Router · Recharts · lucide-react

## Run locally

The backend must be running on `http://localhost:4000` first.

```bash
npm install
npm run dev          # http://localhost:5173
```

During development, Vite forwards `/api`, `/t/` and `/u/` to `http://localhost:4000` (see `vite.config.js`).

## Build for production

```bash
npm run build        # outputs dist/
```

Two ways to host it:

1. **Served by the backend:** put this repo next to the backend as `client/`. After `npm run build`, the server serves `client/dist` automatically.
2. **Hosted on its own** (Vercel, Netlify…): copy `.env.example` to `.env`, set `VITE_API_URL=https://your-backend-domain`, then build.

## Pages

| Page | What it shows |
|---|---|
| Dashboard | Key numbers, daily sent/opened/replied chart, live activity feed, mailbox errors |
| Campaigns | List with open, reply and bounce rates per campaign |
| Campaign detail | Funnel, stats for each email in the sequence, contacts with filters (not opened, opened with no reply, clicked, bounced…), sequence editor with preview and test send, settings |
| Contacts | Search, tags, CSV import, bulk delete |
| Contact detail | Every email sent, replies, full event timeline, campaigns |
| Replies | Inbox of replies and out-of-office messages pulled from your mailboxes |
| AI research | Briefs (what you're marketing), company research review (edit / approve / reject), personal email review (first email + 3 follow-ups per person), and creating personalized campaigns |
| Import (AI) | Upload CSV/Excel, check the AI's column matching, see who has a company and who doesn't, then start research or a general AI-written campaign |
| Mailboxes | Add Google Workspace / Zoho / custom SMTP+IMAP inboxes, health, test connection, warm-up |

## Structure

```
src/
├── api.js              fetch wrapper (JWT auth, optional VITE_API_URL)
├── utils.js            formatting helpers
├── styles.css          design system
├── components/         ui.jsx (modal, badges, toasts…), Activity feed, ActivityChart
├── pages/              Dashboard, Campaigns, CampaignDetail, Contacts, ContactDetail, ImportWizard, AiOutreach, Inbox, Mailboxes, Login
├── App.jsx             layout + routes
└── main.jsx            entry point
```
