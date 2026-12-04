// Validates and sanitises roadmap/quiz output from ANY provider before it touches the database.
const str = (v, max = 400) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const arr = (v, max = 12) => (Array.isArray(v) ? v.slice(0, max) : []);
const num = (v, lo, hi, d) => { const n = Number(v); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d; };
const LEVELS = ['beginner', 'intermediate', 'advanced'];

export function normalizeRoadmap(raw, fallbackMeta = {}) {
  if (!raw || typeof raw !== 'object') throw new Error('Provider returned no roadmap');
  const stages = arr(raw.stages, 6).map((st, si) => {
    const level = LEVELS.includes(String(st.level).toLowerCase()) ? String(st.level).toLowerCase() : LEVELS[Math.min(si, 2)];
    const topics = arr(st.topics, 20).map((t) => ({
      title: str(t.title, 120),
      description: str(t.description, 600),
      difficulty: str(t.difficulty, 20) || level[0].toUpperCase() + level.slice(1),
      estHours: num(t.estHours ?? t.est_hours, 0.5, 80, 3),
      prerequisites: arr(t.prerequisites, 6).map((p) => str(p, 120)).filter(Boolean),
      exercises: arr(t.exercises, 6).map((e) => str(e, 240)).filter(Boolean),
    })).filter((t) => t.title);
    const projects = arr(st.projects, 4).map((p) => ({
      title: str(p.title, 120),
      goal: str(p.goal, 500),
      requirements: arr(p.requirements, 10).map((x) => str(x, 240)).filter(Boolean),
      technologies: arr(p.technologies, 10).map((x) => str(x, 80)).filter(Boolean),
      tasks: arr(p.tasks, 14).map((x) => str(x, 240)).filter(Boolean),
      estHours: num(p.estHours ?? p.est_hours, 1, 200, 8),
    })).filter((p) => p.title && p.tasks.length);
    return { name: str(st.name, 100) || `Stage ${si + 1}`, level, description: str(st.description, 400), milestone: str(st.milestone, 300), topics, projects };
  }).filter((s) => s.topics.length);
  if (!stages.length) throw new Error('Provider returned an empty roadmap');
  return {
    title: str(raw.title, 120) || fallbackMeta.title || 'My Learning Path',
    summary: str(raw.summary, 500),
    notes: arr(raw.notes, 8).map((n) => str(n, 300)).filter(Boolean),
    domain: str(raw.domain, 40) || 'generic',
    skillLevel: LEVELS.includes(raw.skillLevel) ? raw.skillLevel : fallbackMeta.skillLevel,
    weeklyHours: num(raw.weeklyHours, 1, 60, fallbackMeta.weeklyHours ?? 5),
    stages,
  };
}

export function normalizeQuiz(raw) {
  const qs = arr(raw?.questions, 8).map((q) => {
    const options = arr(q.options, 6).map((o) => str(o, 240)).filter(Boolean);
    const answerIndex = Number(q.answerIndex);
    return {
      question: str(q.question, 400), options, answerIndex,
      explanation: str(q.explanation, 600),
      wrongNotes: Array.isArray(q.wrongNotes) ? q.wrongNotes.map((n) => (n ? str(n, 300) : null)) : options.map(() => null),
    };
  }).filter((q) => q.question && q.options.length >= 2 && Number.isInteger(q.answerIndex) && q.answerIndex >= 0 && q.answerIndex < q.options.length);
  if (!qs.length) throw new Error('Provider returned no valid quiz questions');
  return { questions: qs };
}
