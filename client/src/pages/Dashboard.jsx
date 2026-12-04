import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { AppShell, EmptyPaths } from '../components/Shell.jsx';
import Icon from '../components/Icon.jsx';
import Confirm from '../components/Confirm.jsx';
import { ProgressRing, WeekBars, Bar } from '../components/charts.jsx';
import { api } from '../lib/api.js';
import { usePaths } from '../lib/paths.jsx';
import { useToast } from '../lib/toast.jsx';
import { hoursLabel, timeAgo } from '../lib/format.jsx';

const STAGE_COLOR = { beginner: 'var(--s1)', intermediate: 'var(--s2)', advanced: 'var(--s3)' };
const REC_ICON = { topic: 'arrow', review: 'book', project: 'folder', pace: 'clock', done: 'trophy' };

function Stat({ icon, label, value, sub, tone }) {
  return (
    <div className={`stat card ${tone || ''}`}>
      <span className="stat-icon"><Icon name={icon} size={20} /></span>
      <div><span className="stat-label">{label}</span><strong className="stat-value">{value}</strong>{sub && <span className="stat-sub">{sub}</span>}</div>
    </div>
  );
}

export default function Dashboard() {
  const { active, booted } = usePaths();
  const toast = useToast();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [logOpen, setLogOpen] = useState(false);
  const [hours, setHours] = useState('1');
  const pathId = active?.path.id;
  const stamp = active?.progress.pct;

  const load = useCallback(async () => {
    if (!pathId) return;
    try { setData((await api.get(`/paths/${pathId}/dashboard`)).dashboard); setError(''); } catch (e) { setError(e.message); }
  }, [pathId]);
  useEffect(() => { setData(null); load(); }, [load]);
  useEffect(() => { if (data) load(); }, [stamp]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!booted && !active) return <AppShell><div className="skeleton-page" aria-busy="true" /></AppShell>;
  if (!active) return <AppShell><EmptyPaths /></AppShell>;
  if (error) return <AppShell><div className="card pad"><p className="form-error">{error}</p><button className="btn btn-ghost" onClick={load}>Retry</button></div></AppShell>;
  if (!data) return <AppShell><div className="skeleton-page" aria-busy="true" /></AppShell>;

  const d = data;
  const logTime = async () => {
    try { const r = await api.post(`/paths/${d.pathId}/study`, { hours: Number(hours) }); setData(r.dashboard); setLogOpen(false); toast('Study time logged', 'ok'); } catch (e) { toast(e.message, 'error'); }
  };

  return (
    <AppShell>
      <div className="page-head page-head-row">
        <div><h1>Dashboard</h1><p className="muted">{d.title}</p></div>
        <button className="btn btn-ghost" onClick={() => setLogOpen(true)}><Icon name="plus" size={18} /> Log study time</button>
      </div>

      <section className="dash-top">
        <div className="card pad overall">
          <ProgressRing pct={d.pct} size={176} stroke={16} label="overall" />
          <div className="overall-text">
            <h2>{d.finished ? 'Path complete' : d.currentStage ? d.currentStage.replace(/^(Beginner|Intermediate|Advanced) · /, '') : ''}</h2>
            <p className="muted">{d.finished ? 'Every topic and project is done.' : `Current stage (${d.currentStageIndex + 1} of ${d.stages.length})`}</p>
            {!d.finished && d.weeksLeft !== null && <p className="muted small">About {d.remainingHours} h left, roughly {d.weeksLeft} week{d.weeksLeft === 1 ? '' : 's'} at {d.weeklyGoal} h per week.</p>}
          </div>
        </div>
        <div className="stats">
          <Stat icon="check" label="Topics completed" value={`${d.topicsCompleted} / ${d.topicsTotal}`} />
          <Stat icon="flame" tone="warm" label="Current streak" value={`${d.streak.current} day${d.streak.current === 1 ? '' : 's'}`} sub={d.streak.studiedToday ? 'Studied today' : `Best: ${d.streak.longest}`} />
          <Stat icon="clock" label="Hours studied" value={hoursLabel(d.hoursStudied) || '0 h'} />
          <Stat icon="folder" label="Projects completed" value={`${d.projectsCompleted} / ${d.projectsTotal}`} />
        </div>
      </section>

      {d.nextTopic && (
        <section className="next card">
          <div>
            <span className="muted small">Next recommended topic</span>
            <h2>{d.nextTopic.title}</h2>
            <p className="muted small">About {hoursLabel(d.nextTopic.estHours)}</p>
          </div>
          <div className="row-actions">
            <Link to="/roadmap" className="btn btn-primary">Open roadmap <Icon name="arrow" size={18} /></Link>
            <Link to={`/tutor?topic=${d.nextTopic.id}`} className="btn btn-ghost"><Icon name="chat" size={18} /> Ask tutor</Link>
          </div>
        </section>
      )}

      <section className="dash-grid">
        <div className="card pad">
          <h3>This week</h3>
          <WeekBars days={d.last7Days} weeklyGoal={d.weeklyGoal} />
        </div>
        <div className="card pad">
          <h3>Progress by stage</h3>
          <ul className="stage-list">
            {d.stages.map((s) => (
              <li key={s.id}>
                <div className="stage-list-top"><span>{s.name.replace(/^(Beginner|Intermediate|Advanced) · /, '')}</span><span className="muted small">{s.completed}/{s.total}</span></div>
                <Bar pct={s.pct} color={STAGE_COLOR[s.level]} label={`${s.name} progress`} />
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="dash-grid">
        <div className="card pad">
          <h3>Recommended for you</h3>
          <ul className="recs">
            {d.recommendations.map((r) => (
              <li key={r.title} className={`rec rec-${r.type}`}>
                <span className="rec-icon"><Icon name={REC_ICON[r.type] || 'sparkle'} size={18} /></span>
                <div>
                  <strong>{r.title}</strong>
                  <p className="muted small">{r.reason}</p>
                  <div className="rec-links">
                    {r.type === 'review' && r.topicId && <><Link className="link" to={`/quiz/${r.topicId}`}>Retake quiz</Link><Link className="link" to={`/tutor?topic=${r.topicId}`}>Ask tutor</Link></>}
                    {r.type === 'topic' && <Link className="link" to="/roadmap">Go to roadmap</Link>}
                    {r.type === 'project' && r.projectId && <Link className="link" to={`/projects/${r.projectId}`}>Open project</Link>}
                  </div>
                </div>
              </li>
            ))}
            {d.recommendations.length === 0 && <li className="muted">Complete a topic to get personalised recommendations.</li>}
          </ul>
        </div>
        <div className="card pad">
          <h3>Quiz performance</h3>
          {d.quiz.attempts === 0 ? <p className="muted">No quizzes taken yet. Open any topic and choose <em>Take quiz</em> to check your understanding.</p> : (
            <>
              <p className="quiz-avg"><strong>{d.quiz.average}%</strong> <span className="muted">average over your last {d.quiz.attempts} quiz{d.quiz.attempts === 1 ? '' : 'zes'}</span></p>
              <ul className="quiz-list">
                {d.quiz.recent.map((a, i) => (
                  <li key={i}><span className="clamp1">{a.title}</span><span className={`score ${a.pct >= 60 ? 'good' : 'low'}`}>{a.pct}%</span><span className="muted small">{timeAgo(a.at)}</span></li>
                ))}
              </ul>
            </>
          )}
        </div>
      </section>

      <Confirm open={logOpen} title="Log study time" confirmLabel="Save time" onCancel={() => setLogOpen(false)} onConfirm={logTime}>
        <div className="field"><label htmlFor="loghours">Hours studied</label><input id="loghours" className="input" type="number" min="0.25" max="16" step="0.25" value={hours} onChange={(e) => setHours(e.target.value)} /><span className="hint">Completing a topic or project already logs its estimated time automatically.</span></div>
      </Confirm>
    </AppShell>
  );
}
