import { useEffect, useState } from 'react';

/** Circular progress ring. Animates from 0 on mount. */
export function ProgressRing({ pct, size = 160, stroke = 14, label = 'complete', color = 'var(--primary)' }) {
  const [shown, setShown] = useState(0);
  useEffect(() => { const t = requestAnimationFrame(() => setShown(pct)); return () => cancelAnimationFrame(t); }, [pct]);
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <div className="ring" style={{ width: size, height: size }} role="img" aria-label={`${pct}% ${label}`}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--line)" strokeWidth={stroke} />
        <circle
          cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c - (c * Math.min(100, shown)) / 100}
          transform={`rotate(-90 ${size / 2} ${size / 2})`} style={{ transition: 'stroke-dashoffset 900ms cubic-bezier(.2,.8,.2,1)' }}
        />
      </svg>
      <div className="ring-text"><strong>{pct}%</strong><span>{label}</span></div>
    </div>
  );
}

/** Seven-day study bars with a daily-target line. */
export function WeekBars({ days, weeklyGoal }) {
  const target = weeklyGoal / 7;
  const max = Math.max(target * 1.4, ...days.map((d) => d.hours), 0.5);
  const total = days.reduce((t, d) => t + d.hours, 0);
  return (
    <div>
      <div className="week" role="img" aria-label={`Study hours over the last 7 days: ${days.map((d) => `${d.label} ${d.hours}`).join(', ')}`}>
        <div className="week-target" style={{ bottom: `${(target / max) * 100}%` }}><span>goal/day</span></div>
        {days.map((d, i) => (
          <div className="week-col" key={d.day}>
            <div className="week-val">{d.hours > 0 ? d.hours : ''}</div>
            <div className="week-track">
              <div className={`week-bar ${d.hours >= target && d.hours > 0 ? 'hit' : ''} ${i === days.length - 1 ? 'today' : ''}`} style={{ height: `${(d.hours / max) * 100}%` }} />
            </div>
            <div className="week-label">{d.label}</div>
          </div>
        ))}
      </div>
      <p className="muted small week-sum">{Math.round(total * 10) / 10} h this week of {weeklyGoal} h goal</p>
    </div>
  );
}

export function Bar({ pct, color = 'var(--primary)', label }) {
  return (
    <div className="bar" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={label}>
      <div className="bar-fill" style={{ width: `${pct}%`, background: color }} />
    </div>
  );
}
