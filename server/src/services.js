// Domain logic: persisting roadmaps, loading paths, progress, streaks and recommendations.
import { db, q, tx, today } from './db.js';

const parse = (s, d = []) => { try { const v = JSON.parse(s); return v ?? d; } catch { return d; } };
const r1 = (n) => Math.round(n * 10) / 10;

// ---------- persistence ----------
export function savePath(userId, input, roadmap, provider) {
  return tx(() => {
    const info = q.run(
      `INSERT INTO paths (user_id, title, goal, skill_level, weekly_hours, learning_goal, summary, notes, domain, provider)
       VALUES (?,?,?,?,?,?,?,?,?,?)`,
      userId, roadmap.title, input.goal, roadmap.skillLevel || 'beginner', roadmap.weeklyHours || 5,
      input.learningGoal || '', roadmap.summary || '', JSON.stringify(roadmap.notes || []), roadmap.domain || 'generic', provider,
    );
    const pathId = Number(info.lastInsertRowid);
    let topicPos = 0;
    roadmap.stages.forEach((st, si) => {
      const sInfo = q.run(
        'INSERT INTO stages (path_id, position, name, level, description, milestone) VALUES (?,?,?,?,?,?)',
        pathId, si, st.name, st.level, st.description || '', st.milestone || '',
      );
      const stageId = Number(sInfo.lastInsertRowid);
      for (const t of st.topics) {
        q.run(
          `INSERT INTO topics (path_id, stage_id, position, title, description, difficulty, est_hours, prerequisites, exercises)
           VALUES (?,?,?,?,?,?,?,?,?)`,
          pathId, stageId, topicPos++, t.title, t.description, t.difficulty, t.estHours,
          JSON.stringify(t.prerequisites || []), JSON.stringify(t.exercises || []),
        );
      }
      for (const p of st.projects || []) {
        q.run(
          `INSERT INTO projects (path_id, stage_id, title, goal, requirements, technologies, tasks, est_hours)
           VALUES (?,?,?,?,?,?,?,?)`,
          pathId, stageId, p.title, p.goal, JSON.stringify(p.requirements), JSON.stringify(p.technologies), JSON.stringify(p.tasks), p.estHours,
        );
      }
    });
    return pathId;
  });
}

// ---------- loading ----------
export function loadPath(pathId, userId) {
  const p = q.get('SELECT * FROM paths WHERE id = ? AND user_id = ?', pathId, userId);
  if (!p) return null;
  const stages = q.all('SELECT * FROM stages WHERE path_id = ? ORDER BY position', pathId);
  const topics = q.all(
    `SELECT t.*,
       (SELECT CAST(score AS REAL) / total FROM quiz_attempts qa WHERE qa.topic_id = t.id AND qa.user_id = ? ORDER BY qa.id DESC LIMIT 1) AS last_quiz,
       (SELECT MAX(CAST(score AS REAL) / total) FROM quiz_attempts qa WHERE qa.topic_id = t.id AND qa.user_id = ?) AS best_quiz,
       (SELECT COUNT(*) FROM quiz_attempts qa WHERE qa.topic_id = t.id AND qa.user_id = ?) AS quiz_attempts
     FROM topics t WHERE t.path_id = ? ORDER BY t.position`,
    userId, userId, userId, pathId,
  );
  const projects = q.all('SELECT * FROM projects WHERE path_id = ? ORDER BY id', pathId);
  const doneTasks = q.all(
    'SELECT project_id, task_index FROM project_tasks WHERE done = 1 AND project_id IN (SELECT id FROM projects WHERE path_id = ?)',
    pathId,
  );
  const doneByProject = new Map();
  for (const r of doneTasks) {
    if (!doneByProject.has(r.project_id)) doneByProject.set(r.project_id, new Set());
    doneByProject.get(r.project_id).add(r.task_index);
  }

  const completedTitles = new Set(topics.filter((t) => t.completed).map((t) => t.title));
  const mapTopic = (t) => {
    const prerequisites = parse(t.prerequisites);
    return {
      id: t.id, stageId: t.stage_id, position: t.position, title: t.title, description: t.description,
      difficulty: t.difficulty, estHours: t.est_hours, prerequisites,
      exercises: parse(t.exercises), completed: !!t.completed, completedAt: t.completed_at,
      lastQuiz: t.last_quiz, bestQuiz: t.best_quiz, quizAttempts: t.quiz_attempts,
      ready: prerequisites.every((x) => completedTitles.has(x)),
    };
  };
  const mapProject = (pr) => {
    const tasks = parse(pr.tasks);
    const done = doneByProject.get(pr.id) || new Set();
    return {
      id: pr.id, stageId: pr.stage_id, title: pr.title, goal: pr.goal,
      requirements: parse(pr.requirements), technologies: parse(pr.technologies),
      tasks: tasks.map((text, i) => ({ text, done: done.has(i) })),
      estHours: pr.est_hours, completed: !!pr.completed, completedAt: pr.completed_at,
    };
  };

  return {
    id: p.id, title: p.title, goal: p.goal, skillLevel: p.skill_level, weeklyHours: p.weekly_hours,
    learningGoal: p.learning_goal, summary: p.summary, notes: parse(p.notes), domain: p.domain,
    provider: p.provider, archived: !!p.archived, createdAt: p.created_at, lastOpenedAt: p.last_opened_at,
    stages: stages.map((s) => ({
      id: s.id, position: s.position, name: s.name, level: s.level, description: s.description, milestone: s.milestone,
      topics: topics.filter((t) => t.stage_id === s.id).map(mapTopic),
      projects: projects.filter((pr) => pr.stage_id === s.id).map(mapProject),
    })),
  };
}

// ---------- progress ----------
export function summarize(path) {
  const topics = path.stages.flatMap((s) => s.topics);
  const projects = path.stages.flatMap((s) => s.projects);
  const topicsDone = topics.filter((t) => t.completed);
  const projectsDone = projects.filter((p) => p.completed);
  const totalHours = topics.reduce((t, x) => t + x.estHours, 0) + projects.reduce((t, x) => t + x.estHours, 0);
  const doneHours = topicsDone.reduce((t, x) => t + x.estHours, 0) + projectsDone.reduce((t, x) => t + x.estHours, 0);
  const pct = totalHours ? Math.round((doneHours / totalHours) * 100) : 0;
  const stageIdx = path.stages.findIndex((s) => s.topics.some((t) => !t.completed) || s.projects.some((p) => !p.completed));
  const nextTopic = topics.find((t) => !t.completed && t.ready) || topics.find((t) => !t.completed) || null;
  return {
    pct, topicsTotal: topics.length, topicsCompleted: topicsDone.length,
    projectsTotal: projects.length, projectsCompleted: projectsDone.length,
    totalHours: r1(totalHours), remainingHours: r1(totalHours - doneHours),
    currentStageIndex: stageIdx === -1 ? path.stages.length - 1 : stageIdx,
    currentStage: stageIdx === -1 ? null : path.stages[stageIdx].name,
    finished: stageIdx === -1,
    nextTopic: nextTopic && { id: nextTopic.id, title: nextTopic.title, estHours: nextTopic.estHours, stageId: nextTopic.stageId },
  };
}

// ---------- study log / streak ----------
export function logHours(userId, pathId, topicId, hours, note, day = today()) {
  q.run('INSERT INTO study_log (user_id, path_id, topic_id, hours, day, note) VALUES (?,?,?,?,?,?)', userId, pathId, topicId ?? null, hours, day, note || '');
}

const dayStr = (d) => d.toISOString().slice(0, 10);
const addDays = (d, n) => { const x = new Date(d); x.setUTCDate(x.getUTCDate() + n); return x; };

export function streak(userId) {
  const days = new Set(q.all('SELECT DISTINCT day FROM study_log WHERE user_id = ?', userId).map((r) => r.day));
  const now = new Date(`${today()}T00:00:00Z`);
  let cursor = days.has(dayStr(now)) ? now : days.has(dayStr(addDays(now, -1))) ? addDays(now, -1) : null;
  let current = 0;
  while (cursor && days.has(dayStr(cursor))) { current++; cursor = addDays(cursor, -1); }
  const sorted = [...days].sort();
  let longest = 0; let run = 0; let prev = null;
  for (const d of sorted) {
    run = prev && dayStr(addDays(new Date(`${prev}T00:00:00Z`), 1)) === d ? run + 1 : 1;
    longest = Math.max(longest, run); prev = d;
  }
  return { current, longest, studiedToday: days.has(dayStr(now)) };
}

export function weekSeries(userId, pathId) {
  const now = new Date(`${today()}T00:00:00Z`);
  const rows = q.all('SELECT day, SUM(hours) AS h FROM study_log WHERE user_id = ? AND path_id = ? AND day >= ? GROUP BY day', userId, pathId, dayStr(addDays(now, -6)));
  const map = new Map(rows.map((r) => [r.day, r.h]));
  return Array.from({ length: 7 }, (_, i) => {
    const d = addDays(now, i - 6);
    return { day: dayStr(d), label: d.toLocaleDateString('en-US', { weekday: 'short', timeZone: 'UTC' }), hours: r1(map.get(dayStr(d)) || 0) };
  });
}

// ---------- recommendations ----------
export function recommend(path, userId) {
  const sum = summarize(path);
  const topics = path.stages.flatMap((s) => s.topics);
  const recs = [];
  const attempts = q.all(
    `SELECT qa.score, qa.total, qa.topic_id FROM quiz_attempts qa JOIN topics t ON t.id = qa.topic_id
     WHERE qa.user_id = ? AND t.path_id = ? ORDER BY qa.id DESC LIMIT 5`, userId, path.id,
  );
  const avg = attempts.length ? attempts.reduce((t, a) => t + a.score / a.total, 0) / attempts.length : null;

  // 1. Review weak topics (low latest quiz score)
  const weak = topics.filter((t) => t.lastQuiz !== null && t.lastQuiz !== undefined && t.lastQuiz < 0.6).sort((a, b) => a.lastQuiz - b.lastQuiz).slice(0, 2);
  for (const t of weak) {
    recs.push({ type: 'review', title: `Review “${t.title}”`, reason: `You scored ${Math.round(t.lastQuiz * 100)}% on its latest quiz. A short review and the AI Tutor's practice questions will help before you move on.`, topicId: t.id, priority: 1 });
  }

  // 2. Project ready: all topics in a stage done but project not complete
  for (const st of path.stages) {
    const allDone = st.topics.length && st.topics.every((t) => t.completed);
    for (const pr of st.projects) {
      if (allDone && !pr.completed) {
        const done = pr.tasks.filter((t) => t.done).length;
        recs.push({ type: 'project', title: `${done ? 'Continue' : 'Start'} project: ${pr.title}`, reason: `You finished every topic in “${st.name}”. A hands-on project turns knowledge into skill${done ? ` (you have completed ${done} of ${pr.tasks.length} tasks)` : ''}.`, projectId: pr.id, priority: 2 });
      }
    }
  }

  // 3. Next topic, with reasons that use skill level, goal, time and quiz performance
  if (sum.nextTopic) {
    const t = topics.find((x) => x.id === sum.nextTopic.id);
    const reasons = [];
    const share = t.estHours / path.weeklyHours;
    if (!t.prerequisites.length || t.ready) reasons.push(t.prerequisites.length ? 'You have completed all of its prerequisites.' : 'It is the natural next step in your path.');
    else reasons.push('Some prerequisites are still open, so expect it to feel harder.');
    if (share <= 1) reasons.push(`It needs about ${t.estHours}h, which fits inside your ${path.weeklyHours}h weekly budget.`);
    else reasons.push(`It needs about ${t.estHours}h, so plan to spread it over ${Math.ceil(share)} weeks at ${path.weeklyHours}h per week.`);
    if (path.learningGoal) reasons.push(`It moves you toward your goal: ${path.learningGoal}.`);
    if (avg !== null && avg >= 0.85) reasons.push(`Your recent quiz average is ${Math.round(avg * 100)}%, so you can go a little faster.`);
    else if (path.skillLevel === 'beginner') reasons.push('Take it slowly and use the AI Tutor for examples.');
    recs.push({ type: 'topic', title: `Learn next: ${t.title}`, reason: reasons.join(' '), topicId: t.id, priority: 3 });
  }

  // 4. Pacing nudge
  const week = weekSeries(userId, path.id).reduce((t, d) => t + d.hours, 0);
  if (!sum.finished) {
    if (week < path.weeklyHours * 0.5) {
      recs.push({ type: 'pace', title: 'Schedule a study session', reason: `You studied ${r1(week)}h in the last 7 days against a ${path.weeklyHours}h weekly goal. A 30-60 minute session today keeps your streak and momentum alive.`, priority: 4 });
    } else if (week >= path.weeklyHours) {
      recs.push({ type: 'pace', title: 'Weekly goal reached', reason: `You studied ${r1(week)}h this week, which meets your ${path.weeklyHours}h goal. Consider a quiz or reflection to lock it in.`, priority: 4 });
    }
  }
  if (avg !== null && avg < 0.6 && !weak.length) {
    recs.push({ type: 'review', title: 'Slow down and consolidate', reason: `Your last ${attempts.length} quiz scores average ${Math.round(avg * 100)}%. Revisit recent topics before adding new ones.`, priority: 1 });
  }
  if (sum.finished) {
    recs.push({ type: 'done', title: 'Path complete!', reason: 'You finished every topic and project. Create a follow-up path that goes deeper, or learn a complementary skill.', priority: 0 });
  }
  return recs.sort((a, b) => a.priority - b.priority).slice(0, 5);
}

export function dashboard(path, userId) {
  const sum = summarize(path);
  const hours = q.get('SELECT COALESCE(SUM(hours),0) AS h FROM study_log WHERE user_id = ? AND path_id = ?', userId, path.id).h;
  const attempts = q.all(
    `SELECT qa.score, qa.total, qa.created_at, t.title FROM quiz_attempts qa JOIN topics t ON t.id = qa.topic_id
     WHERE qa.user_id = ? AND t.path_id = ? ORDER BY qa.id DESC LIMIT 8`, userId, path.id,
  );
  const avg = attempts.length ? attempts.reduce((t, a) => t + a.score / a.total, 0) / attempts.length : null;
  const weeksLeft = path.weeklyHours ? Math.ceil(sum.remainingHours / path.weeklyHours) : null;
  return {
    pathId: path.id, title: path.title, ...sum,
    hoursStudied: r1(hours),
    streak: streak(userId),
    last7Days: weekSeries(userId, path.id),
    weeklyGoal: path.weeklyHours,
    weeksLeft,
    stages: path.stages.map((s) => {
      const items = s.topics.length + s.projects.length;
      const done = s.topics.filter((t) => t.completed).length + s.projects.filter((p) => p.completed).length;
      return { id: s.id, name: s.name, level: s.level, completed: done, total: items, pct: items ? Math.round((done / items) * 100) : 0 };
    }),
    quiz: { attempts: attempts.length, average: avg === null ? null : Math.round(avg * 100), recent: attempts.map((a) => ({ title: a.title, pct: Math.round((a.score / a.total) * 100), at: a.created_at })) },
    recommendations: recommend(path, userId),
  };
}

export function pathList(userId) {
  const rows = q.all('SELECT id FROM paths WHERE user_id = ? ORDER BY last_opened_at DESC, id DESC', userId);
  return rows.map(({ id }) => {
    const p = loadPath(id, userId);
    const sum = summarize(p);
    return {
      id: p.id, title: p.title, goal: p.goal, skillLevel: p.skillLevel, weeklyHours: p.weeklyHours, summary: p.summary,
      domain: p.domain, archived: p.archived, createdAt: p.createdAt, lastOpenedAt: p.lastOpenedAt,
      progress: { pct: sum.pct, topicsCompleted: sum.topicsCompleted, topicsTotal: sum.topicsTotal, currentStage: sum.currentStage, finished: sum.finished, nextTopic: sum.nextTopic?.title || null },
    };
  });
}

export { parse };
