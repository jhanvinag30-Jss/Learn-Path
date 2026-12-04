import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import Icon from './Icon.jsx';
import { hoursLabel } from '../lib/format.jsx';

/** Slide-in panel with everything about one topic. Uses the native <dialog> for focus trapping. */
export default function TopicDrawer({ topic, path, onClose, onToggle, busy }) {
  const ref = useRef(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (topic && !d.open) d.showModal();
    if (!topic && d.open) d.close();
  }, [topic]);

  const byTitle = new Map(path.stages.flatMap((s) => s.topics).map((t) => [t.title, t]));
  return (
    <dialog ref={ref} className="drawer" onCancel={(e) => { e.preventDefault(); onClose(); }} onClick={(e) => { if (e.target === ref.current) onClose(); }} aria-label="Topic details">
      {topic && (
        <div className="drawer-body">
          <div className="drawer-head">
            <span className={`pill pill-diff d${['beginner', 'intermediate', 'advanced'].indexOf(topic.difficulty.toLowerCase()) + 1}`}>{topic.difficulty}</span>
            <button className="icon-btn" onClick={onClose} aria-label="Close details"><Icon name="x" /></button>
          </div>
          <h2>{topic.title}</h2>
          <p className="muted"><Icon name="clock" size={15} /> About {hoursLabel(topic.estHours)} · {topic.completed ? 'Completed' : 'Not completed'}</p>
          <p>{topic.description}</p>

          {topic.prerequisites.length > 0 && (
            <section>
              <h4>Prerequisites</h4>
              <ul className="check-list">
                {topic.prerequisites.map((p) => {
                  const done = byTitle.get(p)?.completed;
                  return <li key={p} className={done ? 'is-done' : ''}><Icon name={done ? 'check' : 'lock'} size={16} /> {p}</li>;
                })}
              </ul>
            </section>
          )}
          {topic.exercises.length > 0 && (
            <section>
              <h4>Practice exercises</h4>
              <ul className="bullets">{topic.exercises.map((e) => <li key={e}>{e}</li>)}</ul>
            </section>
          )}

          <div className="drawer-actions">
            {topic.completed ? (
              <button className="btn btn-done" disabled={busy} onClick={() => onToggle(topic, false)}><Icon name="check" size={18} strokeWidth={2.6} /> Completed · Undo</button>
            ) : (
              <button className="btn btn-primary" disabled={busy} onClick={() => onToggle(topic, true)}><Icon name="check" size={18} strokeWidth={2.4} /> Mark Complete</button>
            )}
            <Link className="btn btn-ghost" to={`/quiz/${topic.id}`}><Icon name="quiz" size={18} /> Take quiz{topic.quizAttempts ? ` (best ${Math.round(topic.bestQuiz * 100)}%)` : ''}</Link>
            <Link className="btn btn-ghost" to={`/tutor?topic=${topic.id}`}><Icon name="chat" size={18} /> Ask AI Tutor</Link>
          </div>
        </div>
      )}
    </dialog>
  );
}
