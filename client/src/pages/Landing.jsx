import { Link } from 'react-router-dom';
import PathForm from '../components/PathForm.jsx';
import Icon from '../components/Icon.jsx';
import { PublicLayout, AppShell } from '../components/Shell.jsx';
import { useAuth } from '../lib/auth.jsx';
import { usePaths } from '../lib/paths.jsx';
import { Bar } from '../components/charts.jsx';

function HeroPreview() {
  const steps = [
    { t: 'Programming Review', d: 'Skipped the Python basics you already know', tag: 'Fast-tracked' },
    { t: 'Game Development Fundamentals', d: 'Game loop, sprites, input', tag: 'Beginner' },
    { t: 'Game Engine', d: 'Scenes, nodes, scripts in Godot', tag: 'Beginner' },
    { t: '2D Game Mechanics', d: 'Movement, jumping, enemies', tag: 'Intermediate' },
    { t: 'Physics', d: 'Colliders, raycasts, layers', tag: 'Intermediate' },
    { t: 'Publish a Complete Indie Game', d: 'Scope it, finish it, ship it', tag: 'Advanced' },
  ];
  return (
    <aside className="preview card" aria-label="Example of a personalised roadmap">
      <p className="preview-q">“I want to learn game development. I already know Python and can study 5 hours a week.”</p>
      <ol className="preview-trail">
        {steps.map((s, i) => (
          <li key={s.t} style={{ '--i': i }}>
            <span className="preview-dot" />
            <div><strong>{s.t}</strong><span>{s.d}</span></div>
            <span className={`pill pill-diff d${s.tag === 'Advanced' ? 3 : s.tag === 'Intermediate' ? 2 : 1}`}>{s.tag}</span>
          </li>
        ))}
      </ol>
      <p className="preview-foot muted small">An example roadmap. Yours is built around what you already know.</p>
    </aside>
  );
}

function Steps() {
  const items = [
    { h: 'Say what you want to learn', p: 'Type it the way you would tell a friend. Add what you already know and how much time you have.' },
    { h: 'Get a path built for you', p: 'We skip what you know, order what matters and add projects, milestones and time estimates for each stage.' },
    { h: 'Learn, practise, check in', p: 'Mark topics complete, build the projects, take quizzes and ask the AI Tutor when you get stuck.' },
  ];
  return (
    <section className="steps" aria-labelledby="how">
      <h2 id="how">How it works</h2>
      <ol>
        {items.map((x, i) => (
          <li key={x.h} className="card"><span className="step-n">{i + 1}</span><h3>{x.h}</h3><p className="muted">{x.p}</p></li>
        ))}
      </ol>
    </section>
  );
}

function Features() {
  const f = [
    ['map', 'An interactive roadmap', 'Connected topic cards that change as you complete them.'],
    ['folder', 'Real projects', 'Every stage ends with a project and a step-by-step checklist.'],
    ['chat', 'An AI Tutor that hints first', 'Simple explanations, examples and practice questions, adapted to your level.'],
    ['chart', 'Progress you can see', 'Streaks, hours studied, stage progress and your next best step.'],
  ];
  return (
    <section className="features" aria-label="What you get">
      {f.map(([i, h, p]) => (
        <div key={h} className="feature"><Icon name={i} size={22} /><div><h3>{h}</h3><p className="muted">{p}</p></div></div>
      ))}
    </section>
  );
}

function PublicHome() {
  return (
    <PublicLayout>
      <section className="hero">
        <div className="hero-copy">
          <h1>Turn anything you want to learn into a clear path.</h1>
          <p className="lead">LearnPath builds a roadmap from beginner to advanced, shaped by what you already know and the time you actually have.</p>
          <PathForm />
        </div>
        <HeroPreview />
      </section>
      <Features />
      <Steps />
      <section className="cta-band">
        <h2>Your first path takes about a minute.</h2>
        <Link to="/signup" className="btn btn-primary btn-lg">Create a free account</Link>
      </section>
    </PublicLayout>
  );
}

function MemberHome() {
  const { user } = useAuth();
  const { list, openPath } = usePaths();
  const recent = list.filter((p) => !p.archived).slice(0, 3);
  return (
    <AppShell>
      <div className="page-head">
        <h1>Welcome back, {user.name.split(' ')[0]}</h1>
        <p className="muted">What do you want to learn next?</p>
      </div>
      <section className="card pad home-form"><PathForm compact /></section>
      {recent.length > 0 && (
        <section className="section">
          <div className="section-head"><h2>Continue learning</h2><Link to="/paths" className="link">All paths</Link></div>
          <div className="grid-3">
            {recent.map((p) => (
              <Link key={p.id} to="/roadmap" onClick={() => openPath(p.id)} className="card path-card path-link">
                <h3>{p.title}</h3>
                <Bar pct={p.progress.pct} label={`${p.title} progress`} />
                <p className="muted small">{p.progress.pct}% · {p.progress.topicsCompleted}/{p.progress.topicsTotal} topics</p>
                {p.progress.nextTopic && <p className="small"><strong>Next:</strong> {p.progress.nextTopic}</p>}
              </Link>
            ))}
          </div>
        </section>
      )}
    </AppShell>
  );
}

export default function Landing() {
  const { user } = useAuth();
  return user ? <MemberHome /> : <PublicHome />;
}
