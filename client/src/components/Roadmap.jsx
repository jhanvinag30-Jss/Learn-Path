import { useState } from 'react';
import { Link } from 'react-router-dom';
import Icon from './Icon.jsx';
import { hoursLabel, levelName, levelIndex } from '../lib/format.jsx';

/** A single topic card on the trail. */
function TopicNode({ topic, isNext, side, onToggle, onOpen, busy }) {
  const state = topic.completed ? 'done' : isNext ? 'next' : 'todo';
  const quiz = topic.lastQuiz !== null && topic.lastQuiz !== undefined ? Math.round(topic.lastQuiz * 100) : null;
  return (
    <div className={`row row-${state}`} id={`topic-${topic.id}`}>
      <div className={`slot slot-${side}`}>
        <article className={`node node-${state}`} aria-label={`${topic.title}, ${state === 'done' ? 'completed' : 'not completed'}`}>
          <div className="node-top">
            <span className={`pill pill-diff d${levelIndex(topic.difficulty.toLowerCase())}`}>{topic.difficulty}</span>
            <span className="node-meta"><Icon name="clock" size={15} /> {hoursLabel(topic.estHours)}</span>
            <span className={`status status-${state}`}>
              {state === 'done' ? <><Icon name="check" size={14} strokeWidth={2.6} /> Completed</> : state === 'next' ? 'Up next' : 'Not started'}
            </span>
          </div>
          <h4 className="node-title"><button className="node-open" onClick={() => onOpen(topic)}>{topic.title}</button></h4>
          <p className="node-desc">{topic.description}</p>
          {topic.prerequisites.length > 0 && !topic.completed && !topic.ready && (
            <p className="node-warn"><Icon name="lock" size={14} /> Builds on {topic.prerequisites.filter(Boolean).slice(0, 2).join(', ')}</p>
          )}
          <div className="node-actions">
            {topic.completed ? (
              <button className="btn btn-done btn-sm" onClick={() => onToggle(topic, false)} disabled={busy} aria-label={`Mark ${topic.title} as not complete`}>
                <Icon name="check" size={16} strokeWidth={2.6} /> Completed · Undo
              </button>
            ) : (
              <button className="btn btn-primary btn-sm" onClick={() => onToggle(topic, true)} disabled={busy}>
                <Icon name="check" size={16} strokeWidth={2.4} /> Mark Complete
              </button>
            )}
            <button className="btn btn-ghost btn-sm" onClick={() => onOpen(topic)}>Details</button>
            {quiz !== null && <span className={`score ${quiz >= 60 ? 'good' : 'low'}`} title="Latest quiz score">Quiz {quiz}%</span>}
          </div>
        </article>
      </div>
      <div className="spine"><span className="dot" aria-hidden="true">{topic.completed && <Icon name="check" size={13} strokeWidth={3.4} />}</span></div>
    </div>
  );
}

function ProjectNode({ project, side }) {
  const done = project.tasks.filter((t) => t.done).length;
  const state = project.completed ? 'done' : done ? 'next' : 'todo';
  return (
    <div className={`row row-${state} row-project`}>
      <div className={`slot slot-${side}`}>
        <article className={`node node-project node-${state}`}>
          <div className="node-top">
            <span className="pill pill-project"><Icon name="folder" size={14} /> Project</span>
            <span className="node-meta"><Icon name="clock" size={15} /> {hoursLabel(project.estHours)}</span>
            <span className={`status status-${state}`}>{project.completed ? 'Completed' : done ? `${done}/${project.tasks.length} steps` : 'Not started'}</span>
          </div>
          <h4 className="node-title">{project.title}</h4>
          <p className="node-desc">{project.goal}</p>
          <div className="node-actions">
            <Link to={`/projects/${project.id}`} className="btn btn-primary btn-sm">{done ? 'Continue project' : 'Open project'} <Icon name="arrow" size={16} /></Link>
          </div>
        </article>
      </div>
      <div className="spine"><span className="dot dot-square" aria-hidden="true">{project.completed && <Icon name="check" size={13} strokeWidth={3.4} />}</span></div>
    </div>
  );
}

function Milestone({ stage, achieved }) {
  return (
    <div className={`row row-milestone ${achieved ? 'row-done' : ''}`}>
      <div className="slot slot-center">
        <div className={`milestone ${achieved ? 'achieved' : ''}`}>
          <Icon name={achieved ? 'trophy' : 'flag'} size={20} />
          <div><strong>{achieved ? 'Milestone reached' : 'Milestone'}</strong><span>{stage.milestone}</span></div>
        </div>
      </div>
    </div>
  );
}

export default function Roadmap({ path, nextTopicId, onToggle, onOpen, busyId }) {
  const [collapsed, setCollapsed] = useState({});
  let side = 0;
  return (
    <div className="trail">
      {path.stages.map((stage) => {
        const topicsDone = stage.topics.filter((t) => t.completed).length;
        const projDone = stage.projects.filter((p) => p.completed).length;
        const total = stage.topics.length + stage.projects.length;
        const achieved = topicsDone + projDone === total && total > 0;
        const hours = stage.topics.reduce((t, x) => t + x.estHours, 0) + stage.projects.reduce((t, x) => t + x.estHours, 0);
        const isCollapsed = collapsed[stage.id];
        return (
          <section key={stage.id} className={`stage stage-${stage.level}`} aria-labelledby={`stage-${stage.id}`}>
            <div className="stage-head">
              <button className="stage-toggle" onClick={() => setCollapsed((c) => ({ ...c, [stage.id]: !c[stage.id] }))} aria-expanded={!isCollapsed} aria-controls={`stage-body-${stage.id}`}>
                <span className={`stage-badge d${levelIndex(stage.level)}`}>{levelName(stage.level)}</span>
                <h3 id={`stage-${stage.id}`}>{stage.name.replace(/^(Beginner|Intermediate|Advanced) · /, '')}</h3>
                <p>{stage.description}</p>
                <span className="stage-stats">
                  <span>{topicsDone}/{stage.topics.length} topics</span>
                  {stage.projects.length > 0 && <span>{projDone}/{stage.projects.length} project</span>}
                  <span>about {Math.round(hours)} h</span>
                </span>
                <Icon name="chevron" className={`stage-chev ${isCollapsed ? '' : 'open'}`} />
              </button>
            </div>
            {!isCollapsed && (
              <div id={`stage-body-${stage.id}`}>
                {stage.topics.map((t) => {
                  const s = side++ % 2 === 0 ? 'left' : 'right';
                  return <TopicNode key={t.id} topic={t} side={s} isNext={t.id === nextTopicId} onToggle={onToggle} onOpen={onOpen} busy={busyId === t.id} />;
                })}
                {stage.projects.map((p) => {
                  const s = side++ % 2 === 0 ? 'left' : 'right';
                  return <ProjectNode key={p.id} project={p} side={s} />;
                })}
                {stage.milestone && <Milestone stage={stage} achieved={achieved} />}
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}
