// Offline "sample" AI provider. It builds personalised roadmaps from a curated knowledge base
// and a generic template, and answers tutor and quiz requests with rule-based logic.
// It implements the same interface as a real provider (see ai/index.js), so swapping is a config change.
import { analyze, CATALOGS, toTitleCase } from './analyze.js';

const LEVELS = ['beginner', 'intermediate', 'advanced'];
const DIFFICULTY = ['Beginner', 'Intermediate', 'Advanced'];
const round = (n) => Math.round(n * 2) / 2 || 0.5;

// ---------- deterministic helpers ----------
function hash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function shuffle(arr, rand) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
const firstSentence = (s) => (s.match(/^.*?[.!?](?:\s|$)/)?.[0] || s).trim();
const clip = (s, n = 140) => (s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s);

// ---------- generic catalog for subjects we have no curated data for ----------
function genericCatalog(subject, learningGoal) {
  const S = toTitleCase(subject);
  const goalNote = learningGoal ? ` Aim it at your goal: ${learningGoal.trim()}.` : '';
  return {
    id: 'generic',
    name: S,
    stageInfo: [
      { name: 'Foundations', description: `Learn the language, tools and habits of ${S}.`, milestone: `You can explain the core ideas of ${S} and complete a small exercise on your own.` },
      { name: 'Applied Practice', description: `Move from following tutorials to making your own decisions in ${S}.`, milestone: `You have recreated an expert example and received feedback on your own work.` },
      { name: 'Mastery & Showcase', description: `Refine your craft, specialise and show what you can do.`, milestone: `A finished signature ${S} project you can show others.` },
    ],
    topics: [
      { key: 'map', level: 0, title: `What ${S} Is & How to Learn It`, hours: 2, desc: `Map the field: its main branches, vocabulary, famous examples and what "good" looks like. Set your learning rules and schedule.`, ex: [`Write down 5 things you want to be able to do in ${S}`, `Find 3 examples of excellent ${S} work and note what makes them good`] },
      { key: 'concepts', level: 0, title: `Core Concepts & Vocabulary of ${S}`, hours: 4, pre: ['map'], desc: `The key terms and ideas that everything else builds on, explained in plain language with examples.`, ex: ['Make a glossary of 15 key terms in your own words', 'Explain three core ideas to a friend'] },
      { key: 'tools', level: 0, title: `Tools & Setup for ${S}`, hours: 3, pre: ['map'], desc: `Choose and set up the minimum equipment, software or materials you need, without overspending.`, ex: ['Build a shopping or setup checklist', 'Complete a "hello world" with your chosen tools'] },
      { key: 'routine', level: 0, title: 'Deliberate Practice Routine', hours: 3, pre: ['concepts'], desc: `Design a sustainable practice routine with short feedback loops so each session improves one specific skill.`, ex: ['Plan your weekly schedule', 'Track one practice session and rate what went well'] },
      { key: 'fundamentals', level: 0, title: `Fundamental Techniques in ${S}`, hours: 8, pre: ['concepts', 'tools'], desc: `Practise the essential techniques step by step, starting with the simplest and increasing difficulty gradually.`, ex: ['Complete 10 guided beginner exercises', 'Repeat your hardest one until it feels easy'] },

      { key: 'inter', level: 1, title: `Intermediate Techniques in ${S}`, hours: 10, pre: ['fundamentals'], desc: `Combine fundamentals into more complex techniques and begin to choose your own approach to problems.`, ex: ['Solve a problem three different ways', 'Pick one technique you avoid and practise it for a week'] },
      { key: 'study', level: 1, title: 'Study & Imitate Experts', hours: 4, pre: ['fundamentals'], desc: `Analyse excellent work, break it into the techniques used and reproduce it to learn how experts think.`, ex: ['Recreate a piece of expert work step by step', 'Write what you would do differently'] },
      { key: 'feedback', level: 1, title: 'Feedback & Critique Loop', hours: 3, pre: ['routine'], desc: `Find a community or mentor, share work in progress and turn critique into specific improvements.`, ex: ['Post work and ask three specific questions', 'Make a list of the three most common critiques and fix one'] },
      { key: 'gaps', level: 1, title: 'Find & Fill Your Gaps', hours: 4, pre: ['inter'], desc: `Test yourself honestly, identify the weakest areas and aim practice directly at them.`, ex: ['Write a self-assessment with scores out of 5', 'Create a two-week plan to raise your lowest score'] },
      { key: 'special', level: 1, title: 'Choose a Specialisation', hours: 3, pre: ['inter'], desc: `Explore branches of ${S} and choose one that fits your goals and enjoyment.`, ex: ['Try three branches for one week each', 'Write why you picked your focus'] },

      { key: 'adv', level: 2, title: `Advanced Craft & Nuance in ${S}`, hours: 10, pre: ['inter', 'special'], desc: `Refine details, handle edge cases and develop your own style or methods.${goalNote}`, ex: ['Identify five details that separate good from great', 'Develop a personal checklist for quality'] },
      { key: 'teach', level: 2, title: "Teach What You've Learned", hours: 4, pre: ['inter'], desc: `Explaining a skill to others exposes gaps and cements understanding. Write, record or mentor.`, ex: ['Write a beginner guide to one technique', 'Answer three newcomer questions in a community'] },
      { key: 'capstone', level: 2, title: `Capstone: Your Signature ${S} Project`, hours: 16, pre: ['adv', 'feedback'], desc: `Plan, create and polish a substantial project that demonstrates everything you have learned.${goalNote}`, ex: ['Write a one-page plan with a clear finish line', 'Share the result and gather feedback'] },
      { key: 'growth', level: 2, title: 'Sustaining Growth & Community', hours: 3, pre: ['capstone'], optional: true, desc: `Join communities, set long-term goals and keep improving without burning out.`, ex: ['Set three goals for the next six months', 'Join one community and contribute weekly'] },
    ],
    boosters: [],
    projects: [
      { level: 0, title: `Your First ${S} Mini-Project`, hours: 5, goal: `Complete a small, finished ${S} project using only the fundamentals.`, req: ['A clear, small goal you can finish in a week', 'Uses at least three core concepts', 'Written reflection on what was hard'], tech: ['The tools you chose in setup'], tasks: ['Define a tiny project with a finish line', 'List the techniques you will need', 'Build a first version quickly', 'Review it against your goal', 'Improve the weakest part', 'Write three things you learned'] },
      { level: 1, title: 'Recreate an Expert Example', hours: 10, goal: `Reproduce a respected piece of ${S} work and analyse the choices behind it.`, req: ['Choose work slightly above your current level', 'Break it into techniques', 'Compare your result to the original'], tech: ['Your tools', 'The original example for reference'], tasks: ['Pick the example and study it closely', 'Write down the techniques used', 'Recreate it step by step', 'Compare and note differences', 'Ask for feedback on your version', 'Apply the lessons to something original'] },
      { level: 2, title: `Signature ${S} Capstone`, hours: 20, goal: `Create a substantial original piece of ${S} work and share it publicly.`, req: ['Original concept and written plan', 'Demonstrates fundamentals and advanced techniques', 'Shared with feedback gathered'], tech: ['Your tools of choice'], tasks: ['Write a plan with a scope you can finish', 'Build a rough version', 'Test and refine', 'Polish the finishing details', 'Share it publicly', 'Collect feedback and note next steps'] },
    ],
  };
}

// ---------- roadmap generation ----------
const unique = (arr) => [...new Set(arr)];
const joinNice = (arr) => (arr.length <= 1 ? arr.join('') : arr.length === 2 ? arr.join(' and ') : arr.slice(0, -1).join(', ') + ' and ' + arr.at(-1));

function insertSpecs(specs, adds) {
  for (const add of adds) {
    const spec = { ...add, boosted: true };
    const refKey = add.before || add.after;
    const idx = refKey ? specs.findIndex((s) => s.key === refKey) : -1;
    if (idx >= 0) specs.splice(add.before ? idx : idx + 1, 0, spec);
    else specs.push(spec);
  }
}

export function buildRoadmap(input) {
  const a = analyze(input);
  const cat = a.cat || genericCatalog(a.subject, input.learningGoal);
  const known = a.known;
  const knownLabel = known.langs.length ? joinNice(known.langs) : known.tags.has('programming') ? 'programming' : 'the basics';
  const notes = [];
  const text = a.text;

  let specs = cat.topics.map((s) => ({ ...s }));

  // 1. goal-driven additions (careers, freelancing, multiplayer, ...)
  const variants = [];
  for (const b of cat.boosters || []) {
    if (b.match.test(text)) {
      insertSpecs(specs, b.add);
      variants.push(b.variant);
      notes.push(`Added “${b.add.map((x) => x.title).join('”, “')}” because your goal mentions ${b.variant.replace(' Track', '').toLowerCase()}.`);
    }
  }

  // 2. skip or swap material the learner already knows
  const dropped = [];
  specs = specs.flatMap((s) => {
    if (s.drop && s.drop.some((t) => known.tags.has(t))) { dropped.push(s.title); return []; }
    if (s.swap && s.swap.tags.some((t) => known.tags.has(t))) {
      dropped.push(s.title);
      return [{ ...s, title: s.swap.title, desc: s.swap.desc, hours: s.swap.hours, swapped: true, ex: s.ex }];
    }
    return [s];
  });
  if (dropped.length) {
    notes.push(`Skipped or condensed beginner material (${joinNice(dropped.map((d) => `“${d}”`))}) because you already know ${knownLabel}.`);
  }

  // 3. condense level-0 for experienced learners
  if (a.level !== 'beginner') {
    const lvl0 = specs.filter((s) => s.level === 0 && !s.swapped);
    if (lvl0.length) {
      const keep = specs.filter((s) => s.level !== 0 || s.swapped);
      const reviewKey = 'review0';
      const firstIdx = specs.findIndex((s) => s.level === 0 && !s.swapped);
      const hours = a.level === 'advanced' ? 1.5 : Math.max(2, lvl0.reduce((t, s) => t + s.hours, 0) * 0.35);
      const review = a.level === 'advanced'
        ? { key: reviewKey, level: 0, title: 'Skills Audit & Gap Check', hours, desc: `Quickly test yourself on: ${joinNice(lvl0.map((s) => s.title))}. Only study what you cannot do confidently.`, ex: ['Write a one-page self-assessment', 'Complete a quick challenge for each area and mark any weak spots'] }
        : { key: reviewKey, level: 0, title: 'Fast-Track Foundations Review', hours, desc: `Skim and test yourself on: ${joinNice(lvl0.map((s) => s.title))}. Spend your time only on the gaps you discover.`, ex: [`Do one hands-on exercise for each topic and note any you struggle with`, 'Summarise the core ideas in one page'] };
      const removed = new Set(lvl0.map((s) => s.key));
      const rebuilt = [];
      let placed = false;
      for (let i = 0; i < specs.length; i++) {
        const s = specs[i];
        if (removed.has(s.key)) { if (!placed) { rebuilt.push(review); placed = true; } continue; }
        rebuilt.push(s);
      }
      specs = rebuilt.map((s) => ({ ...s, pre: (s.pre || []).map((p) => (removed.has(p) ? reviewKey : p)).filter((p, i, arr) => arr.indexOf(p) === i && p !== s.key) }));
      void keep; void firstIdx;
      notes.push(a.level === 'advanced'
        ? 'Because you are advanced, the beginner stage is a short skills audit instead of full lessons.'
        : 'Because you have some experience, the beginner stage is a fast-track review rather than full lessons.');
    }
    const factor = a.level === 'advanced' ? 0.7 : 0.85;
    specs = specs.map((s) => (s.level === 1 ? { ...s, hours: s.hours * factor } : s));
  }

  // 4. fit to the time available
  if (a.weekly < 4) {
    const before = specs.length;
    specs = specs.filter((s) => !s.optional);
    if (specs.length < before) notes.push(`Optional topics were trimmed to keep the plan realistic at ~${a.weekly} hours per week.`);
  } else if (a.weekly >= 10) {
    notes.push(`With ${a.weekly} hours per week you can keep the optional deep-dive topics.`);
  }

  // 5. stable sort by level; drop dangling prerequisites
  specs = specs.map((s, i) => ({ ...s, _i: i })).sort((x, y) => x.level - y.level || x._i - y._i);
  const keys = new Set(specs.map((s) => s.key));
  const titleByKey = Object.fromEntries(specs.map((s) => [s.key, s.title]));

  // 6. gamedev engine hints
  const engineTag = ['python', 'javascript', 'c#', 'c++'].find((t) => known.tags.has(t));
  const engineLine = cat.engineByTag ? (cat.engineByTag[engineTag] || cat.engineByTag.default) : '';
  const engineName = cat.engineName ? (cat.engineName[engineTag] || cat.engineName.default) : '';
  const fill = (s) => (s || '').replace('{known}', knownLabel).replace('{engine}', engineLine).replace(/\s+$/, '');

  const stages = [0, 1, 2].map((lvl) => {
    const info = cat.stageInfo[lvl];
    const topics = specs.filter((s) => s.level === lvl).map((s) => ({
      title: s.title,
      description: fill(s.desc),
      difficulty: DIFFICULTY[lvl],
      estHours: round(s.hours),
      prerequisites: (s.pre || []).filter((p) => keys.has(p)).map((p) => titleByKey[p]),
      exercises: s.ex || [],
    }));
    let name = `${DIFFICULTY[lvl]} · ${info.name}`;
    let description = info.description;
    let milestone = info.milestone;
    if (lvl === 0 && a.level !== 'beginner') {
      name = `${DIFFICULTY[lvl]} · Fast-Track Review`;
      description = `Confirm what you already know about ${cat.name || a.subject} and patch any gaps quickly.`;
      milestone = 'Your fundamentals are checked and any weak spots are fixed.';
    }
    let projects = [];
    const candidates = (cat.projects || []).filter((p) => p.level === lvl);
    const chosen = candidates.find((p) => p.when && p.when.test(text)) || candidates[0];
    if (chosen && !(lvl === 0 && a.level === 'advanced')) {
      projects = [{
        title: chosen.title, goal: chosen.goal, requirements: chosen.req,
        technologies: chosen.tech.map((t) => t.replace('{engine}', engineName || 'Your chosen engine')),
        tasks: chosen.tasks, estHours: round(chosen.hours),
      }];
    }
    return { name, level: LEVELS[lvl], description, milestone, topics, projects };
  }).filter((st) => st.topics.length);

  const totalHours = stages.reduce((t, st) => t + st.topics.reduce((x, tp) => x + tp.estHours, 0) + st.projects.reduce((x, p) => x + p.estHours, 0), 0);
  const weeks = Math.max(1, Math.ceil(totalHours / a.weekly));
  notes.push(`Paced for about ${a.weekly} hours per week: roughly ${weeks} week${weeks === 1 ? '' : 's'} (${Math.round(totalHours)} hours) from start to finish.`);
  if (input.learningGoal?.trim()) notes.push(`Aimed at your goal: “${input.learningGoal.trim()}”.`);

  const baseName = cat.name || toTitleCase(a.subject);
  const variant = variants[0] || (cat.indieVariant && cat.indieVariant.test(text) ? 'Indie Track' : null);
  const known_ = known.langs.length ? ` for ${joinNice(known.langs)} developers` : '';
  const levelTag = { beginner: 'Zero to Advanced', intermediate: 'Level Up', advanced: 'Advanced Mastery' }[a.level];
  const title = variant ? `${baseName}: ${variant}` : known_ ? `${baseName}${known_}` : `${baseName}: ${levelTag}`;
  if (variant === 'Indie Track') notes.push('The capstone is releasing a complete indie game, so you finish with something players can download.');

  const summary = `A ${weeks}-week ${a.level} roadmap for ${baseName}${known.langs.length ? ` that builds on your ${knownLabel} experience` : ''}, with ${stages.reduce((t, s) => t + s.topics.length, 0)} topics and ${stages.reduce((t, s) => t + s.projects.length, 0)} projects.`;

  return { title, summary, notes, domain: cat.id, skillLevel: a.level, weeklyHours: a.weekly, stages };
}

// ---------- spec lookup for tutor/quiz ----------
const specIndex = new Map();
for (const cat of CATALOGS) {
  for (const s of cat.topics) {
    specIndex.set(`${cat.id}::${s.title}`, s);
    if (s.swap) specIndex.set(`${cat.id}::${s.swap.title}`, { ...s, ...{ tutor: s.tutor, quiz: undefined } });
  }
}
const findSpec = (domain, title) => specIndex.get(`${domain}::${title}`);

// ---------- quizzes ----------
function derivedQuiz(topic, path) {
  const rand = rng(hash(`${path.id}:${topic.title}`));
  const others = (path.topics || []).filter((t) => t.title !== topic.title);
  const pick = (arr, n) => shuffle(arr, rand).slice(0, n);
  const out = [];

  const descOthers = pick(others.filter((t) => t.description), 3);
  if (descOthers.length >= 2) {
    const correct = clip(firstSentence(topic.description), 150);
    const opts = shuffle([{ text: correct, note: null }, ...descOthers.map((t) => ({ text: clip(firstSentence(t.description), 150), note: `That describes “${t.title}” instead.` }))], rand);
    out.push({
      question: `Which description best fits “${topic.title}”?`,
      options: opts.map((o) => o.text),
      answerIndex: opts.findIndex((o) => o.note === null),
      explanation: `“${topic.title}” is about: ${correct}`,
      wrongNotes: opts.map((o) => o.note),
    });
  }

  const myEx = topic.exercises?.[0];
  const exOthers = pick(others.filter((t) => t.exercises?.length), 3);
  if (myEx && exOthers.length >= 2) {
    const opts = shuffle([{ text: myEx, note: null }, ...exOthers.map((t) => ({ text: t.exercises[0], note: `That exercise belongs to “${t.title}”.` }))], rand);
    out.push({
      question: `Which of these is a good practice exercise for “${topic.title}”?`,
      options: opts.map((o) => o.text),
      answerIndex: opts.findIndex((o) => o.note === null),
      explanation: `“${myEx}” directly practises ${topic.title}.`,
      wrongNotes: opts.map((o) => o.note),
    });
  }

  const pre = topic.prerequisites?.[0];
  if (pre) {
    const idx = (path.topics || []).findIndex((t) => t.title === topic.title);
    const later = (path.topics || []).slice(idx + 1).filter((t) => !topic.prerequisites.includes(t.title));
    const pool = later.length >= 3 ? later : others.filter((t) => !topic.prerequisites.includes(t.title));
    const opts = shuffle([{ text: pre, note: null }, ...pick(pool, 3).map((t) => ({ text: t.title, note: `“${t.title}” is not needed before this topic.` }))], rand);
    if (opts.length >= 3) out.push({
      question: `Which topic should you be comfortable with before starting “${topic.title}”?`,
      options: opts.map((o) => o.text),
      answerIndex: opts.findIndex((o) => o.note === null),
      explanation: `“${pre}” is a prerequisite: ${topic.title} builds directly on it.`,
      wrongNotes: opts.map((o) => o.note),
    });
  } else if ((path.stages || []).length >= 3) {
    const stage = path.stages.find((s) => s.id === topic.stageId) || path.stages[0];
    const opts = shuffle(path.stages.slice(0, 3).map((s) => ({ text: s.name, note: s.id === stage.id ? null : `That stage covers ${s.description.toLowerCase().replace(/\.$/, '')}.` })), rand);
    opts.push({ text: 'It is not part of your path', note: 'This topic is part of your path.' });
    out.push({
      question: `Which stage of your path contains “${topic.title}”?`,
      options: opts.map((o) => o.text),
      answerIndex: opts.findIndex((o) => o.note === null),
      explanation: `“${topic.title}” is in “${stage.name}”: ${stage.description}`,
      wrongNotes: opts.map((o) => o.note),
    });
  }
  return out;
}

function mockQuiz({ topic, path }) {
  const spec = findSpec(path.domain, topic.title);
  let questions = [];
  if (spec?.quiz?.length) {
    questions = spec.quiz.map((q) => ({
      question: q.q, options: q.options, answerIndex: q.answer, explanation: q.explain,
      wrongNotes: q.options.map((_, i) => (i === q.answer ? null : null)),
    }));
  }
  if (questions.length < 3) questions = questions.concat(derivedQuiz(topic, path)).slice(0, 4);
  return { questions };
}

// ---------- AI tutor ----------
const has = (msg, re) => re.test(msg);
const overlap = (answer, expected) => {
  const tok = (s) => new Set(s.toLowerCase().replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter((w) => w.length > 3));
  const a = tok(answer); const e = tok(expected);
  if (!e.size) return 0;
  let hit = 0; e.forEach((w) => a.has(w) && hit++);
  return hit / e.size;
};

function practiceFor(topic, spec, skill) {
  if (spec?.tutor?.practice) return spec.tutor.practice;
  const ex = topic.exercises?.[0] || `Use ${topic.title} in a tiny example`;
  const pre = topic.prerequisites?.[0];
  return {
    q: `Think about this exercise: “${ex}”. In your own words, what would your first two steps be?`,
    hints: [
      'Break it down: what is the smallest first step you could take in five minutes?',
      pre ? `Which idea from “${pre}” could you reuse here?` : 'What do you already know that applies here?',
      'Try it, then look at what actually happened and compare it with what you expected.',
    ],
    answer: `A good plan starts with the smallest working version of "${ex}", checks the result, then improves it one step at a time.`,
    generic: true,
  };
}

function mockTutor({ path, topic, history = [], message }) {
  const msg = (message || '').trim();
  const low = msg.toLowerCase();
  const skill = path.skillLevel || 'beginner';
  if (!topic) {
    return { content: `I can help with anything in your “${path.title}” path. Pick a topic from the list on the left and ask away, or tell me what you are trying to understand.` };
  }
  const spec = findSpec(path.domain, topic.title) || {};
  const tutor = spec.tutor || {};
  const practice = practiceFor(topic, spec, skill);
  const lastAssistant = [...history].reverse().find((m) => m.role === 'assistant')?.content || '';
  const sincePractice = [];
  for (let i = history.length - 1; i >= 0; i--) {
    const m = history[i];
    if (m.role === 'assistant' && m.content.startsWith('**Practice question**')) break;
    sincePractice.unshift(m);
  }
  const hasPractice = history.some((m) => m.role === 'assistant' && m.content.startsWith('**Practice question**'));
  const hintsGiven = hasPractice ? sincePractice.filter((m) => m.role === 'assistant' && m.content.startsWith('**Hint')).length : 0;
  const hints = practice.hints || [];

  const askPractice = () => ({ content: `**Practice question**\n\n${practice.q}\n\nTake a shot at it. If you get stuck, ask for a hint and I will nudge you without giving the answer away.` });
  const reveal = () => ({ content: `**Walkthrough**\n\n${practice.answer}\n\nWould you like another practice question, or an example of ${topic.title} in action?` });

  // Revealing the answer
  if (has(low, /\b(give up|just tell me|just give me|reveal|(?:give|tell|show) me the (?:answer|solution)|show (?:me )?the answer|what'?s the answer|what is the answer|the answer\??$|solution|walk me through)/)) {
    if (hasPractice && (hintsGiven >= 1 || has(low, /give up|just tell me|reveal|walk me through/))) return reveal();
    if (hasPractice) return { content: `**Hint 1**\n\nLet's try a hint before the full answer, since working it out yourself is what makes it stick.\n\n${hints[0] || 'Start with the smallest step you are sure about.'}` };
    return askPractice();
  }
  // Hints
  if (has(low, /\b(hint|stuck|clue|nudge|i don'?t know|dont know|not sure|no idea|help me)\b/)) {
    if (!hasPractice) return askPractice();
    if (hintsGiven < hints.length) {
      return { content: `**Hint ${hintsGiven + 1}**\n\n${hints[hintsGiven]}${hintsGiven + 1 < hints.length ? '\n\nStill stuck? Ask for another hint.' : '\n\nThat is my last hint. If you want, say "walk me through it" and I will show the solution.'}` };
    }
    return { content: 'You have used all my hints. Say "walk me through it" and I will show you the solution step by step, or try again with a fresh attempt.' };
  }
  // Practice question
  if (has(low, /\b(quiz me|practice|test me|challenge|give me a (?:question|problem)|exercise|ask me)\b/)) return askPractice();
  // Simplify
  if (has(low, /\b(simpl|eli5|like i'?m (?:5|five)|too hard|confus|don'?t understand|dont understand|easier)\b/)) {
    return { content: `No problem, let's make it simpler.\n\n${tutor.analogy || `Think of ${topic.title} as one small tool in a toolbox: you only need to know what job it does, and you can learn the details when you use it.`}\n\nIn one line: ${firstSentence(topic.description)}\n\nDoes that make more sense? I can also show an example.` };
  }
  // Examples
  if (has(low, /\b(example|show me how|demo|sample|illustrate)\b/)) {
    if (tutor.example) return { content: `Here is a small example for **${topic.title}**:\n\n\`\`\`\n${tutor.example}\n\`\`\`\n\nRead it line by line and tell me what you think each part does. I will confirm or correct you.` };
    const ex = topic.exercises?.[0];
    return { content: `Here is how I would approach a real example of **${topic.title}**${ex ? `: “${ex}”` : ''}.\n\n1. Start with the smallest working version.\n2. Check the result against what you expected.\n3. Add one improvement at a time.\n\nWant to try the first step yourself? Tell me what you would do and I will give feedback.` };
  }
  // Attempt at a practice question
  const isAttempt = lastAssistant.startsWith('**Practice question**') || lastAssistant.startsWith('**Hint');
  if (isAttempt && msg.split(/\s+/).length >= 3) {
    const score = practice.generic ? (msg.split(/\s+/).length >= 8 ? 1 : 0.2) : overlap(msg, practice.answer);
    if (score >= 0.4) {
      return { content: `**Nice work.** You are on the right track.\n\n${practice.generic ? 'Breaking a task into a tiny first step is exactly how to approach it.' : practice.answer}\n\nWant a harder practice question, or should we explore a related idea?` };
    }
    const next = hints[Math.min(hintsGiven, hints.length - 1)];
    return { content: `Close, but not quite there yet. Let's refine it.\n\n${next ? `**Hint ${Math.min(hintsGiven, hints.length - 1) + 1}**\n\n${next}` : 'Re-read the question and try once more.'}\n\nTry again with that in mind.` };
  }
  // Default: explain, adapted to level
  const intro = {
    beginner: `Let's keep it simple.`,
    intermediate: `Here is the concise version.`,
    advanced: `Here is the short version, then some depth.`,
  }[skill] || 'Here is the idea.';
  const pre = topic.prerequisites?.[0];
  const body = [
    `${intro} **${topic.title}**: ${topic.description}`,
    tutor.analogy ? `**Analogy:** ${tutor.analogy}` : null,
    skill === 'advanced'
      ? `**Think about:** where ${topic.title} is overkill, how it interacts with ${pre ? `“${pre}”` : 'what you already know'}, and what you would measure to know you are doing it well.`
      : skill === 'intermediate'
        ? `**Check yourself:** can you explain it without jargon? ${pre ? `It builds on “${pre}”.` : ''}`.trim()
        : `**Why it matters:** this is a building block for the next topics in your path${pre ? `, and it builds on “${pre}”` : ''}.`,
    `Would you like an **example**, a **practice question**, or a **simpler** explanation?`,
  ].filter(Boolean).join('\n\n');
  return { content: body };
}

// ---------- provider ----------
export const mockProvider = {
  name: 'sample',
  label: 'Built-in sample generator (offline)',
  async generatePath(input) { return buildRoadmap(input); },
  async generateQuiz(ctx) { return mockQuiz(ctx); },
  async tutor(ctx) { return mockTutor(ctx); },
};
