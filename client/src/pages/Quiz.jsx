import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AppShell } from '../components/Shell.jsx';
import Icon from '../components/Icon.jsx';
import { api } from '../lib/api.js';
import { usePaths } from '../lib/paths.jsx';
import { useToast } from '../lib/toast.jsx';

export default function Quiz() {
  const { topicId } = useParams();
  const { apply } = usePaths();
  const toast = useToast();
  const [quiz, setQuiz] = useState(null);
  const [error, setError] = useState('');
  const [answers, setAnswers] = useState([]);
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = () => {
    setQuiz(null); setResult(null); setError('');
    api.get(`/topics/${topicId}/quiz`).then((q) => { setQuiz(q); setAnswers(q.questions.map(() => null)); }).catch((e) => setError(e.message));
  };
  useEffect(load, [topicId]); // eslint-disable-line react-hooks/exhaustive-deps

  const submit = async (e) => {
    e.preventDefault();
    if (answers.some((a) => a === null)) { toast('Answer every question before submitting.', 'error'); return; }
    setBusy(true);
    try { const r = await api.post(`/topics/${topicId}/quiz/attempt`, { answers }); setResult(r); apply(r); window.scrollTo({ top: 0 }); }
    catch (err) { toast(err.message, 'error'); } finally { setBusy(false); }
  };
  const markComplete = async () => {
    try { apply(await api.post(`/topics/${topicId}/complete`, { completed: true })); toast('Topic marked complete', 'ok'); } catch (err) { toast(err.message, 'error'); }
  };

  if (error) return <AppShell><div className="empty card"><Icon name="x" size={30} /><h2>Quiz unavailable</h2><p className="form-error">{error}</p><Link to="/roadmap" className="btn btn-primary">Back to roadmap</Link></div></AppShell>;
  if (!quiz) return <AppShell><div className="skeleton-page" aria-busy="true" /></AppShell>;

  if (result) {
    const tone = result.recommendation.type;
    return (
      <AppShell>
        <section className={`card pad result result-${tone}`}>
          <div className="result-score"><strong>{result.pct}%</strong><span>{result.score} of {result.total} correct</span></div>
          <div>
            <h1>{tone === 'mastered' ? 'Well done!' : tone === 'continue' ? 'Good progress' : 'Time for a quick review'}</h1>
            <p>{result.recommendation.message}</p>
            <div className="row-actions">
              {tone !== 'review' && <button className="btn btn-primary" onClick={markComplete}><Icon name="check" size={18} strokeWidth={2.4} /> Mark topic complete</button>}
              {tone === 'review' && <Link className="btn btn-primary" to={`/tutor?topic=${topicId}`}><Icon name="chat" size={18} /> Review with the tutor</Link>}
              <button className="btn btn-ghost" onClick={load}>Retake quiz</button>
              <Link className="btn btn-ghost" to="/roadmap">Back to roadmap</Link>
            </div>
          </div>
        </section>
        <h2 className="section-title">Your answers</h2>
        <ol className="review">
          {result.results.map((r, i) => (
            <li key={i} className={`card pad ${r.correct ? 'ok' : 'bad'}`}>
              <h3><Icon name={r.correct ? 'check' : 'x'} size={18} strokeWidth={2.6} /> {r.question}</h3>
              <ul className="opts">
                {r.options.map((o, j) => (
                  <li key={j} className={`${j === r.answerIndex ? 'right' : ''} ${j === r.selected && !r.correct ? 'wrong' : ''}`}>
                    {j === r.answerIndex ? <Icon name="check" size={15} strokeWidth={3} /> : j === r.selected ? <Icon name="x" size={15} strokeWidth={3} /> : <span className="opt-gap" />}
                    <span>{o}</span>
                    {j === r.selected && <em className="muted small"> (your answer)</em>}
                  </li>
                ))}
              </ul>
              <p className="explain"><strong>{r.correct ? 'Why it is right: ' : 'Why you missed it: '}</strong>{!r.correct && r.note ? `${r.note} ` : ''}{r.explanation}</p>
            </li>
          ))}
        </ol>
      </AppShell>
    );
  }

  const answered = answers.filter((a) => a !== null).length;
  return (
    <AppShell>
      <button className="link-btn back" onClick={() => history.back()}><Icon name="back" size={16} /> Back</button>
      <div className="page-head"><h1>Quiz: {quiz.topic.title}</h1><p className="muted">{quiz.questions.length} questions · {answered} answered{quiz.attempts[0] ? ` · last score ${Math.round((quiz.attempts[0].score / quiz.attempts[0].total) * 100)}%` : ''}</p></div>
      <form onSubmit={submit}>
        <ol className="questions">
          {quiz.questions.map((qs, i) => (
            <li key={i} className="card pad">
              <fieldset>
                <legend>{qs.question}</legend>
                {qs.options.map((o, j) => (
                  <label key={j} className={`opt ${answers[i] === j ? 'on' : ''}`}>
                    <input type="radio" name={`q${i}`} checked={answers[i] === j} onChange={() => setAnswers((a) => a.map((x, k) => (k === i ? j : x)))} />
                    <span className="radio" aria-hidden="true" /><span>{o}</span>
                  </label>
                ))}
              </fieldset>
            </li>
          ))}
        </ol>
        <button className="btn btn-primary btn-lg" disabled={busy}>{busy ? 'Checking…' : 'Submit answers'}</button>
      </form>
    </AppShell>
  );
}
