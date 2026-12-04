// Small shared helpers: async route wrapper, HTTP errors and an in-memory rate limiter.
export class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
export const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

export function rateLimit({ windowMs, max, key = (req) => req.ip, message = 'Too many requests. Please slow down.' }) {
  const hits = new Map();
  setInterval(() => { const now = Date.now(); for (const [k, v] of hits) if (v.reset < now) hits.delete(k); }, windowMs).unref();
  return (req, res, next) => {
    const k = key(req);
    const now = Date.now();
    const rec = hits.get(k);
    if (!rec || rec.reset < now) { hits.set(k, { count: 1, reset: now + windowMs }); return next(); }
    rec.count++;
    if (rec.count > max) {
      res.set('Retry-After', String(Math.ceil((rec.reset - now) / 1000)));
      return res.status(429).json({ error: message });
    }
    next();
  };
}

export const intParam = (v) => { const n = Number.parseInt(v, 10); if (!Number.isInteger(n) || n < 1) throw new HttpError(400, 'Invalid id'); return n; };
export const clean = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
