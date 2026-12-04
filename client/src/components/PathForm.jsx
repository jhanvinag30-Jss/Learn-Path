import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Icon from './Icon.jsx';
import { useAuth } from '../lib/auth.jsx';

export const DRAFT_KEY = 'lp_draft';
const EXAMPLES = [
  { label: 'Game development', text: 'I want to learn game development and I already know Python. I can study 5 hours per week and want to build indie games.' },
  { label: 'Python', text: 'I want to learn Python' },
  { label: 'Photography', text: 'I want to learn photography' },
  { label: 'Digital marketing', text: 'I want to learn digital marketing' },
  { label: 'Web development', text: 'I want to learn web development to get a junior developer job' },
];

export default function PathForm({ compact = false }) {
  const nav = useNavigate();
  const { user } = useAuth();
  const [goal, setGoal] = useState('');
  const [skillLevel, setSkillLevel] = useState('auto');
  const [weeklyHours, setWeeklyHours] = useState('');
  const [learningGoal, setLearningGoal] = useState('');
  const [error, setError] = useState('');
  const [showMore, setShowMore] = useState(!compact);

  const submit = (e) => {
    e.preventDefault();
    if (goal.trim().length < 3) { setError('Tell us what you want to learn, even just a few words.'); return; }
    const hours = weeklyHours === '' ? null : Number(weeklyHours);
    if (hours !== null && (!(hours >= 0.5) || hours > 60)) { setError('Weekly time should be between 0.5 and 60 hours.'); return; }
    try { sessionStorage.setItem(DRAFT_KEY, JSON.stringify({ goal: goal.trim(), skillLevel, weeklyHours: hours, learningGoal: learningGoal.trim() })); } catch { /* storage unavailable */ }
    nav(user ? '/build' : '/signup', { state: { fromDraft: true } });
  };

  return (
    <form className="pathform" onSubmit={submit} noValidate>
      <label className="field-lg" htmlFor="goal">
        <span className="sr-only">What do you want to learn?</span>
        <textarea
          id="goal" className="goal-input" rows={compact ? 2 : 3} value={goal}
          onChange={(e) => { setGoal(e.target.value); setError(''); }}
          placeholder="What do you want to learn?  e.g. “I want to learn game development. I already know Python and can study 5 hours a week.”"
          maxLength={500} aria-invalid={!!error} aria-describedby={error ? 'goal-err' : undefined}
        />
      </label>
      <div className="chips" aria-label="Examples">
        {EXAMPLES.map((x) => (
          <button type="button" key={x.label} className="chip" onClick={() => { setGoal(x.text); setError(''); }}>{x.label}</button>
        ))}
      </div>

      {!showMore && (
        <button type="button" className="link-btn" onClick={() => setShowMore(true)}>
          <Icon name="plus" size={16} /> Add skill level, weekly time or goal (optional)
        </button>
      )}
      {showMore && (
        <div className="optional-grid">
          <div className="field">
            <label htmlFor="level">Current skill level</label>
            <select id="level" className="select" value={skillLevel} onChange={(e) => setSkillLevel(e.target.value)}>
              <option value="auto">Work it out from my description</option>
              <option value="beginner">Complete beginner</option>
              <option value="intermediate">Some experience</option>
              <option value="advanced">Advanced</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor="hours">Time per week (hours)</label>
            <input id="hours" className="input" type="number" min="0.5" max="60" step="0.5" inputMode="decimal" placeholder="5" value={weeklyHours} onChange={(e) => setWeeklyHours(e.target.value)} />
          </div>
          <div className="field field-wide">
            <label htmlFor="lgoal">What do you want to achieve?</label>
            <input id="lgoal" className="input" type="text" maxLength={300} placeholder="e.g. get a developer job, publish a game, start a side business" value={learningGoal} onChange={(e) => setLearningGoal(e.target.value)} />
          </div>
        </div>
      )}

      {error && <p id="goal-err" className="form-error" role="alert">{error}</p>}
      <button type="submit" className="btn btn-primary btn-lg"><Icon name="sparkle" size={20} /> Build My Learning Path</button>
    </form>
  );
}
