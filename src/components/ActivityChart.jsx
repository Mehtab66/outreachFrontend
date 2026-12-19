import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip } from 'recharts';

// Validated categorical slots 1-3 (blue, orange, aqua) — safe for colour-blind readers as a set of three
const SERIES = [
  { key: 'sent', label: 'Sent', color: 'var(--series-1)' },
  { key: 'opened', label: 'Opened', color: 'var(--series-2)' },
  { key: 'replied', label: 'Replied', color: 'var(--series-3)' },
];

const fmtDay = (d) => new Date(`${d}T00:00:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });

function Tip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  const row = payload[0].payload;
  return (
    <div className="chart-tip">
      <div className="t">{fmtDay(label)}</div>
      {SERIES.map((s) => (
        <div className="r" key={s.key}>
          <i style={{ width: 10, height: 2, background: s.color, display: 'inline-block' }} />
          {s.label}<b>{row[s.key]}</b>
        </div>
      ))}
      <div className="r">Clicked<b>{row.clicked}</b></div>
      <div className="r">Bounced<b>{row.bounced}</b></div>
    </div>
  );
}

export default function ActivityChart({ data }) {
  return (
    <div>
      <div className="legend" style={{ marginBottom: 12 }}>
        {SERIES.map((s) => <span key={s.key}><i style={{ background: s.color }} />{s.label}</span>)}
      </div>
      <div style={{ height: 260 }}>
        <ResponsiveContainer>
          <LineChart data={data} margin={{ top: 6, right: 12, left: -18, bottom: 0 }}>
            <CartesianGrid stroke="var(--chart-grid)" vertical={false} />
            <XAxis dataKey="day" tickFormatter={fmtDay} tick={{ fontSize: 11.5, fill: 'var(--chart-tick)' }} axisLine={{ stroke: 'var(--chart-axis)' }} tickLine={false} minTickGap={24} />
            <YAxis allowDecimals={false} tick={{ fontSize: 11.5, fill: 'var(--chart-tick)' }} axisLine={false} tickLine={false} />
            <Tooltip content={<Tip />} cursor={{ stroke: 'var(--chart-cursor)', strokeWidth: 1 }} />
            {SERIES.map((s) => (
              <Line key={s.key} type="linear" dataKey={s.key} name={s.label} stroke={s.color} strokeWidth={2} dot={false}
                activeDot={{ r: 4.5, stroke: 'var(--chart-dot-ring)', strokeWidth: 2 }} isAnimationActive={false} />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
