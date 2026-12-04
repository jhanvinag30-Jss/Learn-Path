// End-to-end API smoke test. Run with the server up:  BASE=http://localhost:4000 node test/e2e.mjs
const BASE = process.env.BASE || 'http://localhost:4000';
let token = '';
let failed = 0;
const ok = (cond, msg) => { console.log(`${cond ? 'PASS' : 'FAIL'}  ${msg}`); if (!cond) failed++; };
const call = async (method, path, body, tok = token) => {
  const res = await fetch(`${BASE}/api${path}`, {
    method, headers: { 'Content-Type': 'application/json', ...(tok ? { Authorization: `Bearer ${tok}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  let json = {}; try { json = await res.json(); } catch { /* empty */ }
  return { status: res.status, ...json };
};

const email = `t${Date.now()}@example.com`;

// auth
let r = await call('POST', '/auth/register', { name: 'Test User', email, password: 'short' }, '');
ok(r.status === 400, 'rejects short password');
r = await call('POST', '/auth/register', { name: 'Test User', email, password: 'correct-horse-9' }, '');
ok(r.status === 200 || r.status === 201, 'registers a user');
token = r.token;
ok(!!token, 'returns a token');
r = await call('POST', '/auth/register', { name: 'Dup', email, password: 'correct-horse-9' }, '');
ok(r.status === 409, 'rejects duplicate email');
r = await call('POST', '/auth/login', { email, password: 'wrong-password' }, '');
ok(r.status === 401, 'rejects wrong password');
r = await call('POST', '/auth/login', { email, password: 'correct-horse-9' }, '');
ok(r.status === 200 && !!r.token, 'logs in');
ok((await call('GET', '/paths', null, '')).status === 401, 'blocks unauthenticated access');

// personalised generation from the brief
const brief = 'I want to learn game development and I already know Python. I can study 5 hours per week and want to build indie games.';
r = await call('POST', '/paths', { goal: brief });
ok(r.status === 200 || r.status === 201, 'creates a path from the brief');
const path = r.path;
const titles = path.stages.flatMap((s) => s.topics.map((t) => t.title));
console.log('   topics:', titles.join(' > '));
ok(path.stages.length === 3, 'has beginner/intermediate/advanced stages');
ok(!titles.some((t) => /variables|data types/i.test(t)), 'skips beginner Python basics');
ok(titles.some((t) => /programming review/i.test(t)), 'includes a Programming Review');
ok(titles.some((t) => /physics/i.test(t)) && titles.some((t) => /audio/i.test(t)), 'game-specific topics present');
ok(path.weeklyHours === 5, 'reads 5 hours/week from text');
ok(path.stages.every((s) => s.projects.length > 0 && s.milestone), 'every stage has a project and milestone');
ok(path.stages.flatMap((s) => s.topics).every((t) => t.description && t.estHours > 0 && t.difficulty), 'topics have description, time, difficulty');

// a different goal is genuinely different
const r2 = await call('POST', '/paths', { goal: 'I want to learn photography' });
const t2 = r2.path.stages.flatMap((s) => s.topics.map((t) => t.title));
ok(t2.some((t) => /expos|aperture|camera/i.test(t)), 'photography path is photography-specific');
ok(r2.path.stages[0].topics.length > 0 && t2.join() !== titles.join(), 'differs from game dev path');
const r3 = await call('POST', '/paths', { goal: 'I want to learn underwater basket weaving' });
ok(r3.status === 200 || r3.status === 201, 'handles a goal outside the catalog');

// progress
const first = path.stages[0].topics[0];
r = await call('POST', `/topics/${first.id}/complete`, { completed: true });
ok(r.progress.topicsCompleted === 1 && r.progress.pct > 0, 'completing a topic updates progress');
r = await call('GET', `/paths/${path.id}/dashboard`);
const d = r.dashboard;
ok(d.topicsCompleted === 1 && d.streak.current >= 1 && d.hoursStudied > 0, 'dashboard: topics, streak, hours');
ok(d.nextTopic && d.nextTopic.id !== first.id, 'dashboard: next topic advances');
ok(Array.isArray(d.recommendations), 'dashboard: recommendations');
r = await call('POST', `/paths/${path.id}/study`, { hours: 1.5 });
ok(r.dashboard.hoursStudied > d.hoursStudied, 'logging study time works');

// quiz
const q = await call('GET', `/topics/${first.id}/quiz`);
ok(q.questions?.length > 0, 'quiz has questions');
ok(q.questions.every((x) => x.answerIndex === undefined), 'quiz does not leak answers');
r = await call('POST', `/topics/${first.id}/quiz/attempt`, { answers: q.questions.map(() => 0) });
ok(typeof r.pct === 'number' && r.results.every((x) => x.explanation), 'quiz scoring returns explanations');
console.log('   quiz score with all-first answers:', r.pct + '%', '->', r.recommendation.type);
r = await call('POST', `/topics/${first.id}/quiz/attempt`, { answers: [0] }); // wrong length
ok(r.status === 400, 'rejects malformed quiz submission');

// projects
const proj = path.stages[0].projects[0];
let pr;
for (let i = 0; i < proj.tasks.length; i++) pr = await call('PUT', `/projects/${proj.id}/tasks/${i}`, { done: true });
ok(pr.progress.projectsCompleted === 1, 'checking every task completes the project');

// tutor
r = await call('POST', `/paths/${path.id}/tutor`, { topicId: first.id, message: 'I am stuck, can I have a hint?' });
ok(typeof r.reply === 'string' && r.reply.length > 20, 'tutor replies');
r = await call('GET', `/paths/${path.id}/tutor?topicId=${first.id}`);
ok(r.messages.length === 2, 'tutor chat is persisted');

// isolation between users
const other = await call('POST', '/auth/register', { name: 'Other', email: `o${Date.now()}@example.com`, password: 'correct-horse-9' }, '');
ok((await call('GET', `/paths/${path.id}`, null, other.token)).status === 404, "cannot read another user's path");
ok((await call('POST', `/topics/${first.id}/complete`, { completed: true }, other.token)).status === 404, "cannot modify another user's topic");

// multiple paths, rename, archive, delete, resume
r = await call('GET', '/paths');
ok(r.paths.length === 3, 'lists multiple paths');
r = await call('PATCH', `/paths/${path.id}`, { title: 'My indie plan' });
ok(r.path?.title === 'My indie plan' || r.status === 200, 'renames a path');
r = await call('GET', `/paths/${path.id}`);
ok(r.progress.topicsCompleted === 1, 'resumed path keeps its progress');
ok((await call('DELETE', `/paths/${r3.path.id}`)).status === 200, 'deletes a path');
ok((await call('GET', `/paths/${r3.path.id}`)).status === 404, 'deleted path is gone');

console.log(failed ? `\n${failed} FAILED` : '\nAll checks passed');
process.exit(failed ? 1 : 0);
