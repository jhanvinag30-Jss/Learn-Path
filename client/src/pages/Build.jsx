import { useEffect, useRef, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { api } from '../lib/api.js';
import { usePaths } from '../lib/paths.jsx';
import { AppShell } from '../components/Shell.jsx';
import Icon from '../components/Icon.jsx';
import { DRAFT_KEY } from '../components/PathForm.jsx';

const STEPS = [
  'Reading your goal',
  'Checking what you already know',
  'Choosing and ordering topics',
  'Planning projects and milestones',
  'Estimating time for your schedule',
];

export default function Build() {
  const nav = useNavigate();
  const { openPath, loadList } = usePaths();
  const started = useRef(false);
  const [step, setStep] = useState(0);
  const [error, setError] = useState('');
  const [draft] = useState(() => { try { return JSON.parse(sessionStorage.getItem(DRAFT_KEY) || 'null'); } catch { return null; } });

  useEffect(() => {
    if (!draft) { nav('/', { replace: true }); return; }
    if (started.current) return;
    started.current = true;
    const ticker = setInterval(() => setStep((s) => Math.min(s + 1, STEPS.length - 1)), 700);
    const minDelay = new Promise((r) => setTimeout(r, 2200)); // let the progress feel real even when the sample generator is instant
    (async () => {
      try {
        const [res] = await Promise.all([api.post('/paths', draft), minDelay]);
        try { sessionStorage.removeItem(DRAFT_KEY); } catch { /* storage unavailable */ }
        await Promise.all([loadList(), openPath(res.path.id)]);
        nav('/roadmap', { replace: true, state: { justBuilt: true } });
      } catch (e) {
        setError(e.message);
      } finally {
        clearInterval(ticker);
      }
    })();
    return () => clearInterval(ticker);
  }, [draft, nav, openPath, loadList]);

  return (
    <AppShell>
      <div className="building card" role="status" aria-live="polite">
        {error ? (
          <>
            <Icon name="x" size={34} />
            <h1>We could not build your path</h1>
            <p className="form-error">{error}</p>
            <div className="row-actions">
              <button className="btn btn-primary" onClick={() => { started.current = false; setError(''); setStep(0); nav(0); }}>Try again</button>
              <Link to="/" className="btn btn-ghost">Edit my goal</Link>
            </div>
          </>
        ) : (
          <>
            <div className="builder-anim" aria-hidden="true"><i /><i /><i /><i /></div>
            <h1>Building your learning path</h1>
            {draft && <p className="muted quote">“{draft.goal}”</p>}
            <ul className="build-steps">
              {STEPS.map((s, i) => (
                <li key={s} className={i < step ? 'done' : i === step ? 'now' : ''}>
                  <span className="build-mark">{i < step ? <Icon name="check" size={14} strokeWidth={3} /> : null}</span>{s}
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </AppShell>
  );
}
