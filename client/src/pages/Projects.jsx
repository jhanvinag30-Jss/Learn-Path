import { useEffect, useState } from 'react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import { AppShell, EmptyPaths } from '../components/Shell.jsx';
import Icon from '../components/Icon.jsx';
import { Bar } from '../components/charts.jsx';
import { api } from '../lib/api.js';
import { usePaths } from '../lib/paths.jsx';
import { useToast } from '../lib/toast.jsx';
import { hoursLabel, levelName } from '../lib/format.jsx';

export function ProjectsList() {
  const { active, booted } = usePaths();
  const projects = active?.path.stages.flatMap((s) => s.projects.map((p) => ({ ...p, stageName: s.name, level: s.level }))) || [];
  if (!booted && !active) return <AppShell><div className="skeleton-page" aria-busy="true" /></AppShell>;
  if (!active) return <AppShell><EmptyPaths /></AppShell>;
  return (
    <AppShell>
      <div className="page-head"><h1>Projects</h1><p className="muted">Hands-on builds for every stage of {active.path.title}.</p></div>
      <div className="grid-3">
        {projects.map((p) => {
          const done = p.tasks.filter((t) => t.done).length;
          const pct = Math.round((done / p.tasks.length) * 100);
          return (
            <Link key={p.id} to={`/projects/${p.id}`} className={`card path-card path-link ${p.completed ? 'is-done' : ''}`}>
              <div className="path-card-top">
                <span className={`pill pill-diff d${['beginner', 'intermediate', 'advanced'].indexOf(p.level) + 1}`}>{levelName(p.level)}</span>
                {p.completed && <span className="pill pill-soft"><Icon name="check" size={13} strokeWidth={3} /> Completed</span>}
              </div>
              <h3>{p.title}</h3>
              <p className="muted small clamp">{p.goal}</p>
              <Bar pct={pct} label={`${p.title} checklist`} />
              <p className="small muted">{done}/{p.tasks.length} steps · about {hoursLabel(p.estHours)}</p>
            </Link>
          );
        })}
      </div>
      {projects.length === 0 && <div className="card empty"><p className="muted">This path has no projects.</p></div>}
    </AppShell>
  );
}

export function ProjectDetail() {
  const { id } = useParams();
  const nav = useNavigate();
  const toast = useToast();
  const { active, apply, booted, setActive } = usePaths();
  const [busy, setBusy] = useState(false);

  const stage = active?.path.stages.find((s) => s.projects.some((p) => p.id === Number(id)));
  const project = stage?.projects.find((p) => p.id === Number(id));
  useEffect(() => { document.title = project ? `${project.title} · LearnPath` : 'LearnPath'; }, [project]);

  if (!booted && !active) return <AppShell><div className="skeleton-page" aria-busy="true" /></AppShell>;
  if (!active) return <AppShell><EmptyPaths /></AppShell>;
  if (!project) {
    return (
      <AppShell>
        <div className="empty card"><Icon name="folder" size={34} /><h2>Project not found</h2><p className="muted">It may belong to a different learning path. Use the path switcher at the top to change paths.</p><Link to="/projects" className="btn btn-primary">All projects</Link></div>
      </AppShell>
    );
  }

  const done = project.tasks.filter((t) => t.done).length;
  const pct = Math.round((done / project.tasks.length) * 100);

  const toggle = async (index, value) => {
    setBusy(true);
    setActive((a) => a && ({ ...a, path: { ...a.path, stages: a.path.stages.map((s) => ({ ...s, projects: s.projects.map((p) => (p.id === project.id ? { ...p, tasks: p.tasks.map((t, i) => (i === index ? { ...t, done: value } : t)) } : p)) })) } }));
    try {
      const res = await api.put(`/projects/${project.id}/tasks/${index}`, { done: value });
      apply(res);
      const nowDone = res.path.stages.flatMap((s) => s.projects).find((p) => p.id === project.id)?.completed;
      if (nowDone && !project.completed) toast(`Project complete: ${project.title}`, 'ok');
    } catch (e) { toast(e.message, 'error'); apply({ path: active.path, progress: active.progress }); }
    finally { setBusy(false); }
  };

  return (
    <AppShell>
      <button className="link-btn back" onClick={() => nav(-1)}><Icon name="back" size={16} /> Back</button>
      <section className="card pad project-head">
        <div className="path-card-top">
          <span className={`pill pill-diff d${['beginner', 'intermediate', 'advanced'].indexOf(stage.level) + 1}`}>{levelName(stage.level)}</span>
          {project.completed && <span className="pill pill-soft"><Icon name="trophy" size={13} /> Completed</span>}
        </div>
        <h1>{project.title}</h1>
        <p className="muted"><Icon name="clock" size={15} /> About {hoursLabel(project.estHours)} · {stage.name.replace(/^(Beginner|Intermediate|Advanced) · /, '')}</p>
        <Bar pct={pct} label="Project checklist progress" />
        <p className="small muted">{done} of {project.tasks.length} steps complete</p>
      </section>

      <div className="project-grid">
        <div>
          <section className="card pad"><h2>Goal</h2><p>{project.goal}</p></section>
          <section className="card pad">
            <h2>Requirements</h2>
            <ul className="bullets">{project.requirements.map((r) => <li key={r}>{r}</li>)}</ul>
          </section>
          <section className="card pad">
            <h2>Suggested technologies</h2>
            <div className="chips static">{project.technologies.map((t) => <span key={t} className="chip chip-static">{t}</span>)}</div>
          </section>
        </div>
        <section className="card pad checklist">
          <h2>Step-by-step tasks</h2>
          <p className="muted small">Tick each step as you finish it. The project completes when every step is checked.</p>
          <ol className="tasks">
            {project.tasks.map((t, i) => (
              <li key={i} className={t.done ? 'done' : ''}>
                <label>
                  <input type="checkbox" checked={t.done} disabled={busy} onChange={(e) => toggle(i, e.target.checked)} />
                  <span className="box" aria-hidden="true">{t.done && <Icon name="check" size={14} strokeWidth={3.2} />}</span>
                  <span className="task-text">{t.text}</span>
                </label>
              </li>
            ))}
          </ol>
          <div className="row-actions"><Link className="btn btn-ghost" to="/tutor"><Icon name="chat" size={18} /> Stuck? Ask the tutor</Link></div>
        </section>
      </div>
    </AppShell>
  );
}
