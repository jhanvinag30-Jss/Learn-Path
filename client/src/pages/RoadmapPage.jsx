import { useState, useCallback, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { AppShell, EmptyPaths } from '../components/Shell.jsx';
import Roadmap from '../components/Roadmap.jsx';
import TopicDrawer from '../components/TopicDrawer.jsx';
import Icon from '../components/Icon.jsx';
import { ProgressRing } from '../components/charts.jsx';
import { api } from '../lib/api.js';
import { usePaths } from '../lib/paths.jsx';
import { useToast } from '../lib/toast.jsx';

export default function RoadmapPage() {
  const { active, apply, setActive, booted } = usePaths();
  const toast = useToast();
  const location = useLocation();
  const [selectedId, setSelectedId] = useState(null);
  const [busyId, setBusyId] = useState(null);

  const path = active?.path;
  const progress = active?.progress;

  const toggle = useCallback(async (topic, completed) => {
    setBusyId(topic.id);
    // optimistic update so the card changes state immediately
    setActive((a) => a && ({ ...a, path: { ...a.path, stages: a.path.stages.map((s) => ({ ...s, topics: s.topics.map((t) => (t.id === topic.id ? { ...t, completed } : t)) })) } }));
    try {
      const res = await api.post(`/topics/${topic.id}/complete`, { completed });
      apply(res);
      if (completed) {
        const next = res.progress.nextTopic;
        toast(res.progress.finished ? 'You completed your whole path. Amazing work!' : next ? `Nice! Up next: ${next.title}` : 'Topic completed', 'ok');
      }
    } catch (e) {
      setActive((a) => a && ({ ...a, path: { ...a.path, stages: a.path.stages.map((s) => ({ ...s, topics: s.topics.map((t) => (t.id === topic.id ? { ...t, completed: !completed } : t)) })) } }));
      toast(e.message, 'error');
    } finally {
      setBusyId(null);
    }
  }, [apply, setActive, toast]);

  useEffect(() => { if (location.state?.justBuilt && path) toast('Your learning path is ready.', 'ok'); }, [location.state, path?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!booted && !active) return <AppShell><div className="skeleton-page" aria-busy="true" /></AppShell>;
  if (!path) return <AppShell><EmptyPaths /></AppShell>;

  const topics = path.stages.flatMap((s) => s.topics);
  const selected = topics.find((t) => t.id === selectedId) || null;
  const jump = () => { if (progress.nextTopic) document.getElementById(`topic-${progress.nextTopic.id}`)?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'center' }); };

  return (
    <AppShell>
      <section className="road-head card">
        <div className="road-head-main">
          <h1>{path.title}</h1>
          <p className="muted">{path.summary}</p>
          <div className="meta-row">
            <span><Icon name="clock" size={16} /> {path.weeklyHours} h / week</span>
            <span><Icon name="target" size={16} /> {progress.topicsCompleted}/{progress.topicsTotal} topics</span>
            <span><Icon name="folder" size={16} /> {progress.projectsCompleted}/{progress.projectsTotal} projects</span>
            <span><Icon name="book" size={16} /> {progress.remainingHours} h left</span>
          </div>
          {progress.finished
            ? <p className="done-msg"><Icon name="trophy" size={18} /> You finished this path. Create a follow-up path to keep growing.</p>
            : progress.nextTopic && <button className="btn btn-primary" onClick={jump}>Continue: {progress.nextTopic.title} <Icon name="arrow" size={18} /></button>}
        </div>
        <ProgressRing pct={progress.pct} size={128} stroke={12} />
      </section>

      {path.notes.length > 0 && (
        <details className="why card">
          <summary><Icon name="sparkle" size={18} /> Why this path fits you</summary>
          <ul className="bullets">{path.notes.map((n) => <li key={n}>{n}</li>)}</ul>
        </details>
      )}

      <Roadmap path={path} nextTopicId={progress.nextTopic?.id} onToggle={toggle} onOpen={(t) => setSelectedId(t.id)} busyId={busyId} />
      <TopicDrawer topic={selected} path={path} onClose={() => setSelectedId(null)} onToggle={toggle} busy={busyId === selected?.id} />
    </AppShell>
  );
}
