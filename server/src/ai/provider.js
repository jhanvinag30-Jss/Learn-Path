/**
 * AI provider contract
 * --------------------
 * LearnPath never talks to an AI vendor directly. Every AI feature goes through an object with:
 *
 *   name:  string                      short id stored with each path (e.g. "anthropic")
 *   label: string                      human-friendly label shown in the UI
 *   generatePath({ goal, skillLevel, weeklyHours, learningGoal })
 *       -> { title, summary, notes[], domain, stages[] }          (see normalizeRoadmap)
 *   generateQuiz({ path, topic })
 *       -> { questions: [{ question, options[], answerIndex, explanation, wrongNotes? }] }
 *   tutor({ path, topic, history[], message })
 *       -> { content: string }
 *
 * To add a provider (OpenAI, Gemini, a local model...), create a file exporting such an object and
 * register it in ai/index.js. Nothing in the routes or the frontend needs to change.
 */
export {};
