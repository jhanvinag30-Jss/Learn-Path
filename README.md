# LearnPath

Turn anything you want to learn into a clear, personalised path. Describe a goal ("I want to learn game development, I already know Python, 5 hours a week, I want to build indie games") and LearnPath builds a Beginner → Intermediate → Advanced roadmap that skips what you already know, with topics, time estimates, prerequisites, projects, milestones, quizzes and an AI tutor.

## Run it

Requires Node 22.5+ (uses the built-in `node:sqlite`, so no native modules to compile).

```bash
npm run install:all
npm start            # builds the client, serves app + API on http://localhost:4000
```

Development with hot reload (two terminals): `npm run dev:server` and `npm run dev:client` (http://localhost:5173, proxies `/api`).
With the server running, `npm test` runs the end-to-end API checks (`BASE=http://localhost:4000` by default).

## What's included

| Area | Where |
|---|---|
| Landing page + goal form (level, weekly hours, goal) | `client/src/pages/Landing.jsx`, `components/PathForm.jsx` |
| Personalised roadmap generation | `server/src/ai/` |
| Interactive roadmap (connected cards, Mark Complete, milestones) | `client/src/components/Roadmap.jsx` |
| Projects (goal, requirements, tech, steps, checklist) | `client/src/pages/Projects.jsx` |
| Dashboard (progress ring, streak, hours, projects, next topic, week chart) | `client/src/pages/Dashboard.jsx`, `server/src/services.js` |
| AI Tutor (hints first, adapts to level, per-topic chat history) | `client/src/pages/Tutor.jsx` |
| Recommendations (completed topics, level, goal, weekly time, quiz/project results) | `recommend()` in `server/src/services.js` |
| Quizzes (multiple choice, score, explanations, review advice) | `client/src/pages/Quiz.jsx` |
| Accounts (register, login, multiple paths, resume, rename, archive, delete) | `server/src/routes/`, `client/src/pages/Paths.jsx` |
| Dark/light mode, responsive layout, accessible controls | `client/src/styles.css` |

Stack: React 18 + Vite + React Router; Express; SQLite; bcrypt password hashing and signed JWTs; rate limiting on auth, path creation and tutor calls.

## Swapping the AI provider

All AI work goes through one interface (`server/src/ai/provider.js`): `generatePath`, `generateQuiz`, `tutor`. The frontend never talks to a vendor, and the routes only call `ai/index.js`.

* **No key set:** the built-in sample provider (`mockProvider.js`) is used. It has curated catalogs for game development, Python, web development, data science, photography and digital marketing, and a generic builder for anything else. It reads your stated level, hours per week and goal from the form *or* your sentence, and drops beginner material you already know.
* **Real model:** set `ANTHROPIC_API_KEY` (optionally `ANTHROPIC_MODEL`) and restart. `Settings → AI provider` shows which mode is live. If a live call fails or returns malformed output, the app falls back to the sample generator rather than showing an error.
* **Another vendor:** add a file exporting an object with the three methods, then register it in `ai/index.js`.

## Data model (SQLite, `server/data/learnpath.db`)

users, paths, stages, topics, projects, quizzes, quiz attempts, topic progress, study log and tutor messages. See `server/src/db.js`.

## Notes

* Set `JWT_SECRET` in production (see `server/.env.example`). Without it a random secret is generated and kept in `server/data/`.
* The sample catalogs cover six domains in depth; other goals get a sensible generic roadmap, so quality for unusual topics improves a lot once a real model is connected.
