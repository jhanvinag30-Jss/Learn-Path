import { Router } from 'express';
import { q } from '../db.js';
import { requireAuth } from '../auth.js';
import { HttpError, wrap, rateLimit, intParam, clean } from '../util.js';
import { generateRoadmap, aiStatus } from '../ai/index.js';
import { savePath, loadPath, summarize, dashboard, pathList, recommend, logHours } from '../services.js';

const router = Router();
router.use(requireAuth);

const createLimiter = rateLimit({ windowMs: 60 * 60 * 1000, max: Number(process.env.PATH_RATE_MAX || 20), key: (r) => `u${r.userId}`, message: 'You have created many paths recently. Please try again later.' });
const MAX_PATHS = 30;

export const owned = (req) => {
  const id = intParam(req.params.id);
  const path = loadPath(id, req.userId);
  if (!path) throw new HttpError(404, 'Learning path not found.');
  return path;
};

router.get('/ai/status', (req, res) => res.json(aiStatus()));

router.get('/', wrap(async (req, res) => res.json({ paths: pathList(req.userId) })));

router.post('/', createLimiter, wrap(async (req, res) => {
  const goal = clean(req.body?.goal, 500);
  if (goal.length < 3) throw new HttpError(400, 'Tell us what you want to learn (at least a few words).');
  const level = ['beginner', 'intermediate', 'advanced'].includes(req.body?.skillLevel) ? req.body.skillLevel : 'auto';
  let weekly = req.body?.weeklyHours === '' || req.body?.weeklyHours == null ? null : Number(req.body.weeklyHours);
  if (weekly !== null && (!Number.isFinite(weekly) || weekly < 0.5 || weekly > 60)) throw new HttpError(400, 'Weekly time must be between 0.5 and 60 hours.');
  const input = { goal, skillLevel: level, weeklyHours: weekly, learningGoal: clean(req.body?.learningGoal, 300) };
  if (q.get('SELECT COUNT(*) AS c FROM paths WHERE user_id = ?', req.userId).c >= MAX_PATHS) throw new HttpError(400, `You can keep up to ${MAX_PATHS} learning paths. Delete one to make room.`);
  const { roadmap, provider } = await generateRoadmap(input);
  const id = savePath(req.userId, input, roadmap, provider);
  res.status(201).json({ path: loadPath(id, req.userId) });
}));

router.get('/:id', wrap(async (req, res) => {
  const path = owned(req);
  q.run("UPDATE paths SET last_opened_at = datetime('now') WHERE id = ?", path.id);
  res.json({ path, progress: summarize(path) });
}));

router.get('/:id/dashboard', wrap(async (req, res) => res.json({ dashboard: dashboard(owned(req), req.userId) })));
router.get('/:id/recommendations', wrap(async (req, res) => res.json({ recommendations: recommend(owned(req), req.userId) })));

router.patch('/:id', wrap(async (req, res) => {
  const path = owned(req);
  if (typeof req.body?.title === 'string') {
    const title = clean(req.body.title, 120);
    if (!title) throw new HttpError(400, 'Title cannot be empty.');
    q.run('UPDATE paths SET title = ? WHERE id = ?', title, path.id);
  }
  if (typeof req.body?.archived === 'boolean') q.run('UPDATE paths SET archived = ? WHERE id = ?', req.body.archived ? 1 : 0, path.id);
  res.json({ path: loadPath(path.id, req.userId) });
}));

router.delete('/:id', wrap(async (req, res) => {
  const path = owned(req);
  q.run('DELETE FROM paths WHERE id = ?', path.id);
  res.json({ ok: true });
}));

router.post('/:id/study', wrap(async (req, res) => {
  const path = owned(req);
  const hours = Number(req.body?.hours);
  if (!Number.isFinite(hours) || hours <= 0 || hours > 16) throw new HttpError(400, 'Enter between 0.1 and 16 hours.');
  let topicId = null;
  if (req.body?.topicId) {
    topicId = intParam(req.body.topicId);
    if (!q.get('SELECT id FROM topics WHERE id = ? AND path_id = ?', topicId, path.id)) throw new HttpError(404, 'Topic not found.');
  }
  logHours(req.userId, path.id, topicId, Math.round(hours * 100) / 100, `manual:${clean(req.body?.note, 120)}`);
  res.status(201).json({ dashboard: dashboard(loadPath(path.id, req.userId), req.userId) });
}));

export default router;
