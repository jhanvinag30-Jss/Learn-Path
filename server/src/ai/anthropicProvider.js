// Real AI provider using the Anthropic Messages API. Enabled when ANTHROPIC_API_KEY is set.
// Uses plain fetch, so there is no SDK dependency to maintain.
const API_URL = process.env.ANTHROPIC_API_URL || 'https://api.anthropic.com/v1/messages';
const MODEL = () => process.env.ANTHROPIC_MODEL || 'claude-sonnet-5-5';

async function call({ system, messages, maxTokens = 4000, timeoutMs = 90000 }) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(API_URL, {
      method: 'POST',
      signal: ctrl.signal,
      headers: { 'content-type': 'application/json', 'x-api-key': process.env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({ model: MODEL(), max_tokens: maxTokens, system, messages }),
    });
    if (!res.ok) throw new Error(`Anthropic API ${res.status}: ${(await res.text()).slice(0, 200)}`);
    const data = await res.json();
    return (data.content || []).filter((b) => b.type === 'text').map((b) => b.text).join('');
  } finally {
    clearTimeout(timer);
  }
}

function parseJson(text) {
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start < 0 || end < 0) throw new Error('No JSON in model output');
  return JSON.parse(text.slice(start, end + 1));
}

const ROADMAP_SYSTEM = `You are LearnPath's curriculum designer. Build a PERSONALISED learning roadmap as strict JSON, no prose.
Rules:
- Never output a generic topic list. Use the learner's stated experience, weekly time and goal. Skip or condense material they already know.
- Exactly three stages with levels "beginner", "intermediate", "advanced" (a stage may be a short review if the learner is experienced).
- 3-6 topics per stage. Each topic: title, description (1-2 sentences), difficulty, estHours (number), prerequisites (titles of earlier topics), exercises (2 short practical tasks).
- Each stage has exactly one practical project: title, goal, requirements[], technologies[], tasks[] (5-8 concrete steps), estHours.
- Each stage has a milestone sentence.
- Total hours should be realistic for the weekly time available.
JSON shape: {"title","summary","notes":[why this plan is personalised],"domain","stages":[{"name","level","description","milestone","topics":[{"title","description","difficulty","estHours","prerequisites":[],"exercises":[]}],"projects":[{"title","goal","requirements":[],"technologies":[],"tasks":[],"estHours"}]}]}`;

const QUIZ_SYSTEM = `You write short multiple-choice quizzes. Return strict JSON only:
{"questions":[{"question","options":[4 strings],"answerIndex":0-3,"explanation":"why the right answer is right","wrongNotes":[null or short reason each wrong option is wrong, aligned to options]}]}
Write exactly 4 questions that test understanding, not trivia. Match the learner's level.`;

const tutorSystem = ({ path, topic }) => `You are the LearnPath AI Tutor for a learner on the path "${path.title}" (skill level: ${path.skillLevel}, goal: ${path.goal}).
Current topic: ${topic ? `${topic.title}. ${topic.description}` : 'none selected'}.
Teaching rules:
- Explain concepts simply, with a concrete example, adapted to the learner's level.
- Ask short practice questions to check understanding.
- When the learner is stuck or asks for the answer, give a HINT first. Reveal the full answer only after they have tried or have used hints, or they explicitly give up.
- Keep replies under 180 words. Use markdown sparingly (bold, short lists, code blocks for code).`;

export const anthropicProvider = {
  name: 'anthropic',
  label: `Claude (${MODEL()})`,
  async generatePath({ goal, skillLevel, weeklyHours, learningGoal }) {
    const user = `What I want to learn: ${goal}\nCurrent skill level: ${skillLevel || 'not specified (infer from my text)'}\nTime available per week: ${weeklyHours || 5} hours\nMy goal: ${learningGoal || 'not specified'}`;
    const text = await call({ system: ROADMAP_SYSTEM, messages: [{ role: 'user', content: user }], maxTokens: 7000 });
    return parseJson(text);
  },
  async generateQuiz({ path, topic }) {
    const user = `Path: ${path.title}. Learner level: ${path.skillLevel}.\nTopic: ${topic.title}\nDescription: ${topic.description}`;
    return parseJson(await call({ system: QUIZ_SYSTEM, messages: [{ role: 'user', content: user }], maxTokens: 2500 }));
  },
  async tutor({ path, topic, history = [], message }) {
    const msgs = [...history.slice(-12).map((m) => ({ role: m.role, content: m.content })), { role: 'user', content: message }];
    const text = await call({ system: tutorSystem({ path, topic }), messages: msgs, maxTokens: 700, timeoutMs: 45000 });
    return { content: text.trim() };
  },
};
