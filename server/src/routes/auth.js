import { Router } from 'express';
import { q } from '../db.js';
import { hashPassword, verifyPassword, signToken, requireAuth } from '../auth.js';
import { HttpError, wrap, rateLimit, clean } from '../util.js';

const router = Router();
const limiter = rateLimit({ windowMs: 15 * 60 * 1000, max: Number(process.env.AUTH_RATE_MAX || 30), message: 'Too many attempts. Please try again in a few minutes.' });
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const DUMMY_HASH = hashPassword('not-a-real-password');
const publicUser = (u) => ({ id: u.id, name: u.name, email: u.email, createdAt: u.created_at });

router.post('/register', limiter, wrap(async (req, res) => {
  const name = clean(req.body?.name, 60);
  const email = clean(req.body?.email, 120).toLowerCase();
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  if (!name) throw new HttpError(400, 'Please enter your name.');
  if (!EMAIL.test(email)) throw new HttpError(400, 'Please enter a valid email address.');
  if (password.length < 8) throw new HttpError(400, 'Password must be at least 8 characters.');
  if (password.length > 128) throw new HttpError(400, 'Password is too long.');
  if (q.get('SELECT id FROM users WHERE email = ?', email)) throw new HttpError(409, 'An account with this email already exists.');
  const info = q.run('INSERT INTO users (name, email, password_hash) VALUES (?,?,?)', name, email, hashPassword(password));
  const user = q.get('SELECT * FROM users WHERE id = ?', Number(info.lastInsertRowid));
  res.status(201).json({ token: signToken(user), user: publicUser(user) });
}));

router.post('/login', limiter, wrap(async (req, res) => {
  const email = clean(req.body?.email, 120).toLowerCase();
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  const user = q.get('SELECT * FROM users WHERE email = ?', email);
  const ok = verifyPassword(password, user ? user.password_hash : DUMMY_HASH);
  if (!user || !ok) throw new HttpError(401, 'Incorrect email or password.');
  res.json({ token: signToken(user), user: publicUser(user) });
}));

router.get('/me', requireAuth, wrap(async (req, res) => {
  const user = q.get('SELECT * FROM users WHERE id = ?', req.userId);
  if (!user) throw new HttpError(401, 'Account not found.');
  res.json({ user: publicUser(user) });
}));

router.patch('/me', requireAuth, wrap(async (req, res) => {
  const name = clean(req.body?.name, 60);
  if (!name) throw new HttpError(400, 'Name cannot be empty.');
  q.run('UPDATE users SET name = ? WHERE id = ?', name, req.userId);
  res.json({ user: publicUser(q.get('SELECT * FROM users WHERE id = ?', req.userId)) });
}));

router.post('/password', requireAuth, limiter, wrap(async (req, res) => {
  const { currentPassword, newPassword } = req.body || {};
  const user = q.get('SELECT * FROM users WHERE id = ?', req.userId);
  if (typeof currentPassword !== 'string' || !verifyPassword(currentPassword, user.password_hash)) throw new HttpError(400, 'Current password is incorrect.');
  if (typeof newPassword !== 'string' || newPassword.length < 8 || newPassword.length > 128) throw new HttpError(400, 'New password must be 8-128 characters.');
  q.run('UPDATE users SET password_hash = ? WHERE id = ?', hashPassword(newPassword), req.userId);
  res.json({ ok: true });
}));

router.delete('/me', requireAuth, limiter, wrap(async (req, res) => {
  const user = q.get('SELECT * FROM users WHERE id = ?', req.userId);
  if (typeof req.body?.password !== 'string' || !verifyPassword(req.body.password, user.password_hash)) throw new HttpError(400, 'Password is incorrect.');
  q.run('DELETE FROM users WHERE id = ?', req.userId);
  res.json({ ok: true });
}));

export default router;
