import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AppShell } from '../components/Shell.jsx';
import Icon from '../components/Icon.jsx';
import Confirm from '../components/Confirm.jsx';
import { Bar } from '../components/charts.jsx';
import { api } from '../lib/api.js';
import { usePaths } from '../lib/paths.jsx';
import { useToast } from '../lib/toast.jsx';
import { levelName, timeAgo } from '../lib/format.jsx';

export default function Paths() {
  const nav = useNavigate();
  const toast = useToast();
  const { list, active, loadList, openPath, clearActive, loading } = usePaths();
  const [tab, setTab] = useState('active');
  const [toDelete, setToDelete] = useState(null);
  const [renaming, setRenaming] = useState(null);
  const [newTitle, setNewTitle] = useState('');

  const shown = list.filter((p) => (tab === 'active' ? !p.archived : p.archived));
  const archivedCount = list.filter((p) => p.archived).length;

  const resume = async (p) => { await openPath(p.id); nav('/roadmap'); };
  const run = async (fn, okMsg) => {
    try { await fn(); await loadList(); if (active) await openPath(active.path.id).catch(() => {}); if (okMsg) toast(okMsg, 'ok'); } catch (e) { toast(e.message, 'error'); }
  };

  return (
    <AppShell>
      <div className="page-head page-head-row">
        <div>
          <h1>My learning paths</h1>
          <p className="muted">Pick up where you left off, or start something new.</p>
        </div>
        <Link to="/" className="btn btn-primary"><Icon name="plus" size={18} /> New path</Link>
      </div>

      <div className="tabs" role="tablist" aria-label="Path filter">
        <button role="tab" aria-selected={tab === 'active'} className={`tab-btn ${tab === 'active' ? 'on' : ''}`} onClick={() => setTab('active')}>Active</button>
        <button role="tab" aria-selected={tab === 'archived'} className={`tab-btn ${tab === 'archived' ? 'on' : ''}`} onClick={() => setTab('archived')}>Archived{archivedCount ? ` (${archivedCount})` : ''}</button>
      </div>

      {!loading && shown.length === 0 && (
        <div className="empty card">
          <Icon name="map" size={34} />
          <h2>{tab === 'active' ? 'No active paths' : 'Nothing archived'}</h2>
          <p className="muted">{tab === 'active' ? 'Describe what you want to learn and we will build a roadmap for it.' : 'Archive paths you want to set aside. You can restore them anytime.'}</p>
          {tab === 'active' && <Link className="btn btn-primary" to="/">Build a learning path</Link>}
        </div>
      )}

      <div className="grid-3">
        {shown.map((p) => (
          <article key={p.id} className={`card path-card ${active?.path.id === p.id ? 'is-current' : ''}`}>
            <div className="path-card-top">
              <span className={`pill pill-diff d${['beginner', 'intermediate', 'advanced'].indexOf(p.skillLevel) + 1}`}>{levelName(p.skillLevel)}</span>
              {active?.path.id === p.id && <span className="pill pill-soft">Current</span>}
            </div>
            <h3>{p.title}</h3>
            <p className="muted small clamp">{p.summary}</p>
            <Bar pct={p.progress.pct} label={`${p.title} progress`} />
            <div className="path-stats small muted">
              <span>{p.progress.pct}% complete</span>
              <span>{p.progress.topicsCompleted}/{p.progress.topicsTotal} topics</span>
            </div>
            {p.progress.finished ? <p className="small"><Icon name="trophy" size={15} /> Path completed</p>
              : p.progress.nextTopic && <p className="small"><strong>Next:</strong> {p.progress.nextTopic}</p>}
            <p className="small muted">Last opened {timeAgo(p.lastOpenedAt)}</p>
            <div className="path-actions">
              <button className="btn btn-primary btn-sm" onClick={() => resume(p)}>Resume <Icon name="arrow" size={16} /></button>
              <button className="icon-btn" aria-label={`Rename ${p.title}`} title="Rename" onClick={() => { setRenaming(p); setNewTitle(p.title); }}><Icon name="edit" size={18} /></button>
              <button className="icon-btn" aria-label={p.archived ? `Restore ${p.title}` : `Archive ${p.title}`} title={p.archived ? 'Restore' : 'Archive'}
                onClick={() => run(() => api.patch(`/paths/${p.id}`, { archived: !p.archived }), p.archived ? 'Path restored' : 'Path archived')}><Icon name="archive" size={18} /></button>
              <button className="icon-btn danger" aria-label={`Delete ${p.title}`} title="Delete" onClick={() => setToDelete(p)}><Icon name="trash" size={18} /></button>
            </div>
          </article>
        ))}
      </div>

      <Confirm open={!!toDelete} danger title={`Delete “${toDelete?.title}”?`} body="This permanently removes the roadmap, your progress, quiz results and tutor chats for this path."
        confirmLabel="Delete path" onCancel={() => setToDelete(null)}
        onConfirm={async () => {
          const p = toDelete; setToDelete(null);
          try {
            await api.del(`/paths/${p.id}`);
            if (active?.path.id === p.id) clearActive();
            const paths = await loadList();
            const next = paths.find((x) => !x.archived);
            if (active?.path.id === p.id && next) await openPath(next.id);
            toast('Path deleted', 'ok');
          } catch (e) { toast(e.message, 'error'); }
        }} />

      <Confirm open={!!renaming} title="Rename path" confirmLabel="Save name" onCancel={() => setRenaming(null)}
        onConfirm={() => { const p = renaming; setRenaming(null); run(() => api.patch(`/paths/${p.id}`, { title: newTitle }), 'Path renamed'); }}>
        <div className="field"><label htmlFor="rename">Path name</label><input id="rename" className="input" value={newTitle} maxLength={120} onChange={(e) => setNewTitle(e.target.value)} /></div>
      </Confirm>
    </AppShell>
  );
}
