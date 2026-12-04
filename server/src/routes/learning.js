// Topic completion, projects, quizzes and the AI tutor.
import { Router } from 'express';
import { q, tx } from '../db.js';
import { requireAuth } from '../auth.js';
import { HttpError, wrap, rateLimit, intParam, clean } from '../util.js';
import { loadPath, summarize, dashboard, logHours, parse } from '../services.js';
import { generateQuiz, askTutor } from '../ai/index.js';

const router = Router();
router.use(requireAuth);

const tutorLimiter = rateLimit({ windowMs: 60 * 60 * 1000, max: Number(process.env.TUTOR_RATE_MAX || 120), key: (r) => `t${r.userId}`, message: 'You have asked a lot of questions this hour. Take a short break and try again soon.' });

function ownedTopic(req, id = req.params.id) {
  const topic = q.get('SELECT t.*, p.user_id FROM topics t JOIN paths p ON p.id = t.path_id WHERE t.id = ?', intParam(id));
  if (!topic || topic.user_id !== req.userId) throw new HttpError(404, 'Topic not found.');
  return topic;
}
function ownedProject(req) {
  const pr = q.get('SELECT pr.*, p.user_id FROM projects pr JOIN paths p ON p.id = pr.path_id WHERE pr.id = ?', intParam(req.params.id));
  if (!pr || pr.user_id !== req.userId) throw new HttpError(404, 'Project not found.');
  return pr;
}
const payload = (pathId, userId) => { const path = loadPath(pathId, userId); return { path, progress: summarize(path) }; };

// ---------- topics ----------
router.post('/topics/:id/complete', wrap(async (req, res) => {
  const topic = ownedTopic(req);
  const completed = req.body?.completed !== false;
  tx(() => {
    if (completed && !topic.completed) {
      q.run("UPDATE topics SET completed = 1, completed_at = datetime('now') WHERE id = ?", topic.id);
      logHours(req.userId, topic.path_id, topic.id, topic.est_hours, `topic:${topic.id}`);
    } else if (!completed && topic.completed) {
      q.run('UPDATE topics SET completed = 0, completed_at = NULL WHERE id = ?', topic.id);
      q.run('DELETE FROM study_log WHERE user_id = ? AND note = ?', req.userId, `topic:${topic.id}`);
    }
  });
  res.json(payload(topic.path_id, req.userId));
}));

// ---------- projects ----------
router.get('/projects', wrap(async (req, res) => {
  const pathId = intParam(req.query.pathId);
  const path = loadPath(pathId, req.userId);
  if (!path) throw new HttpError(404, 'Learning path not found.');
  res.json({ projects: path.stages.flatMap((s) => s.projects.map((p) => ({ ...p, stageName: s.name, stageLevel: s.level }))) });
}));

router.put('/projects/:id/tasks/:index', wrap(async (req, res) => {
  const pr = ownedProject(req);
  const tasks = parse(pr.tasks);
  const index = Number.parseInt(req.params.index, 10);
  if (!Number.isInteger(index) || index < 0 || index >= tasks.length) throw new HttpError(400, 'Invalid task.');
  const done = req.body?.done !== false ? 1 : 0;
  tx(() => {
    q.run('INSERT INTO project_tasks (project_id, task_index, done) VALUES (?,?,?) ON CONFLICT(project_id, task_index) DO UPDATE SET done = excluded.done', pr.id, index, done);
    const doneCount = q.get('SELECT COUNT(*) AS c FROM project_tasks WHERE project_id = ? AND done = 1', pr.id).c;
    const nowComplete = doneCount >= tasks.length;
    if (nowComplete && !pr.completed) {
      q.run("UPDATE projects SET completed = 1, completed_at = datetime('now') WHERE id = ?", pr.id);
      logHours(req.userId, pr.path_id, null, pr.est_hours, `project:${pr.id}`);
    } else if (!nowComplete && pr.completed) {
      q.run('UPDATE projects SET completed = 0, completed_at = NULL WHERE id = ?', pr.id);
      q.run('DELETE FROM study_log WHERE user_id = ? AND note = ?', req.userId, `project:${pr.id}`);
    }
  });
  res.json(payload(pr.path_id, req.userId));
}));

// ---------- quizzes ----------
function topicContext(topicRow, userId) {
  const path = loadPath(topicRow.path_id, userId);
  const topics = path.stages.flatMap((s) => s.topics);
  return { path: { ...path, topics }, topic: topics.find((t) => t.id === topicRow.id) };
}

router.get('/topics/:id/quiz', wrap(async (req, res) => {
  const row = ownedTopic(req);
  let stored = q.get('SELECT * FROM quizzes WHERE topic_id = ?', row.id);
  if (!stored) {
    const quiz = await generateQuiz(topicContext(row, req.userId));
    q.run('INSERT OR REPLACE INTO quizzes (topic_id, questions) VALUES (?,?)', row.id, JSON.stringify(quiz.questions));
    stored = q.get('SELECT * FROM quizzes WHERE topic_id = ?', row.id);
  }
  const questions = parse(stored.questions);
  const attempts = q.all('SELECT score, total, created_at FROM quiz_attempts WHERE user_id = ? AND topic_id = ? ORDER BY id DESC LIMIT 5', req.userId, row.id);
  res.json({ topic: { id: row.id, title: row.title }, questions: questions.map((x) => ({ question: x.question, options: x.options })), attempts });
}));

router.post('/topics/:id/quiz/attempt', wrap(async (req, res) => {
  const row = ownedTopic(req);
  const stored = q.get('SELECT * FROM quizzes WHERE topic_id = ?', row.id);
  if (!stored) throw new HttpError(400, 'Open the quiz first.');
  const questions = parse(stored.questions);
  const answers = req.body?.answers;
  if (!Array.isArray(answers) || answers.length !== questions.length) throw new HttpError(400, 'Please answer every question.');
  let score = 0;
  const results = questions.map((qs, i) => {
    const selected = Number(answers[i]);
    if (!Number.isInteger(selected) || selected < 0 || selected >= qs.options.length) throw new HttpError(400, 'Please answer every question.');
    const correct = selected === qs.answerIndex;
    if (correct) score++;
    return {
      question: qs.question, options: qs.options, selected, answerIndex: qs.answerIndex, correct,
      explanation: qs.explanation, note: correct ? null : (qs.wrongNotes?.[selected] || null),
    };
  });
  q.run('INSERT INTO quiz_attempts (user_id, topic_id, score, total) VALUES (?,?,?,?)', req.userId, row.id, score, questions.length);
  const pct = Math.round((score / questions.length) * 100);
  const recommendation = pct >= 80
    ? { type: 'mastered', message: `Great work! You scored ${pct}%. You are ready to mark “${row.title}” complete and move on.` }
    : pct >= 60
      ? { type: 'continue', message: `Good effort at ${pct}%. Review the explanations for the questions you missed, then continue.` }
      : { type: 'review', message: `You scored ${pct}%. We recommend reviewing “${row.title}” before moving on. Try the AI Tutor for a simpler explanation and practice questions, then retake the quiz.` };
  res.json({ score, total: questions.length, pct, results, recommendation, ...payload(row.path_id, req.userId) });
}));

// ---------- AI tutor ----------
router.get('/paths/:id/tutor', wrap(async (req, res) => {
  const path = loadPath(intParam(req.params.id), req.userId);
  if (!path) throw new HttpError(404, 'Learning path not found.');
  const topicId = req.query.topicId ? intParam(req.query.topicId) : null;
  const rows = topicId
    ? q.all('SELECT id, role, content, created_at FROM tutor_messages WHERE path_id = ? AND topic_id = ? ORDER BY id DESC LIMIT 60', path.id, topicId)
    : q.all('SELECT id, role, content, created_at FROM tutor_messages WHERE path_id = ? AND topic_id IS NULL ORDER BY id DESC LIMIT 60', path.id);
  res.json({ messages: rows.reverse() });
}));

router.post('/paths/:id/tutor', tutorLimiter, wrap(async (req, res) => {
  const path = loadPath(intParam(req.params.id), req.userId);
  if (!path) throw new HttpError(404, 'Learning path not found.');
  const message = clean(req.body?.message, 1200);
  if (!message) throw new HttpError(400, 'Type a question first.');
  const topics = path.stages.flatMap((s) => s.topics);
  const topicId = req.body?.topicId ? intParam(req.body.topicId) : null;
  const topic = topicId ? topics.find((t) => t.id === topicId) : null;
  if (topicId && !topic) throw new HttpError(404, 'Topic not found.');
  const rows = topicId
    ? q.all('SELECT role, content FROM tutor_messages WHERE path_id = ? AND topic_id = ? ORDER BY id DESC LIMIT 20', path.id, topicId)
    : q.all('SELECT role, content FROM tutor_messages WHERE path_id = ? AND topic_id IS NULL ORDER BY id DESC LIMIT 20', path.id);
  const history = rows.reverse();
  const reply = await askTutor({ path: { ...path, topics }, topic, history, message });
  q.run('INSERT INTO tutor_messages (path_id, topic_id, role, content) VALUES (?,?,?,?)', path.id, topicId, 'user', message);
  q.run('INSERT INTO tutor_messages (path_id, topic_id, role, content) VALUES (?,?,?,?)', path.id, topicId, 'assistant', reply.content);
  res.json({ reply: reply.content });
}));

router.delete('/paths/:id/tutor', wrap(async (req, res) => {
  const path = loadPath(intParam(req.params.id), req.userId);
  if (!path) throw new HttpError(404, 'Learning path not found.');
  const topicId = req.query.topicId ? intParam(req.query.topicId) : null;
  if (topicId) q.run('DELETE FROM tutor_messages WHERE path_id = ? AND topic_id = ?', path.id, topicId);
  else q.run('DELETE FROM tutor_messages WHERE path_id = ? AND topic_id IS NULL', path.id);
  res.json({ ok: true });
}));

export default router;
