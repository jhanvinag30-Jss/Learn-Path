// Turns a free-text learning request into structured signals (domain, known skills, level).
// Used by the offline sample generator; real AI providers receive the raw text instead.
import python from './catalog/python.js';
import gamedev from './catalog/gamedev.js';
import photography from './catalog/photography.js';
import marketing from './catalog/marketing.js';
import webdev from './catalog/webdev.js';
import datascience from './catalog/datascience.js';

export const CATALOGS = [gamedev, datascience, photography, marketing, webdev, python];

const KNOWN_CLAUSE = /(?:i\s+)?(?:already\s+)?(?:know|knows|am\s+familiar\s+with|familiar\s+with|have\s+(?:some\s+)?experience\s+(?:in|with)|experienced\s+(?:in|with)|comfortable\s+with|learned|studied|use|own|have\s+a)\s+([^.;\n]+)/i;

const LANG_TAGS = [
  ['python', /\bpython\b/i, 'Python'],
  ['javascript', /\bjavascript\b|\bjs\b|\btypescript\b|\bnode(\.?js)?\b/i, 'JavaScript'],
  ['c#', /c#|csharp|c sharp/i, 'C#'],
  ['c++', /c\+\+|\bcpp\b/i, 'C++'],
  ['java', /\bjava\b/i, 'Java'],
];
const OTHER_TAGS = [
  ['html', /\bhtml\b/i],
  ['css', /\bcss\b/i],
  ['statistics', /\bstatistic|\bstats\b/i],
  ['camera', /\bcamera|\bdslr\b|\bmirrorless\b/i],
];

export function extractKnown(text) {
  const m = text.match(KNOWN_CLAUSE);
  const clause = m ? m[1].split(/\s+(?:and\s+)?(?:i\s+(?:can|want|would|have|need|study|plan|am)|my goal|because|so\s+that)\b|,/i)[0] : '';
  const tags = new Set();
  const langs = [];
  const probe = clause || '';
  for (const [tag, re, label] of LANG_TAGS) {
    if (re.test(probe)) { tags.add(tag); langs.push(label); }
  }
  if (langs.length || /\bprogramming\b|\bcoding\b|\bdeveloper\b|\bcode\b|any language|software/i.test(probe)) tags.add('programming');
  for (const [tag, re] of OTHER_TAGS) if (re.test(probe)) tags.add(tag);
  return { clause: clause.trim(), tags, langs, matchIndex: m ? m.index : -1 };
}

/** Pick the catalog whose pattern appears earliest in the "what to learn" part of the text. */
export function detectDomain(headText) {
  let best = null;
  for (const cat of CATALOGS) {
    const m = headText.match(cat.match);
    if (m && (best === null || m.index < best.index)) best = { cat, index: m.index };
  }
  return best ? best.cat : null;
}

const PREFIX = /^\s*(?:hi[, ]*)?(?:i\s+(?:really\s+)?(?:want|would like|wish|need|plan|am trying|'d like)\s+to\s+(?:learn|study|master|understand|get into|get better at|become good at|pick up)|help me (?:to )?learn|teach me|how (?:do i|to) learn|learn(?:ing)?|i\s+want\s+to\s+(?:be|become))\s+(?:how\s+to\s+|about\s+|to\s+)?/i;

export function extractSubject(headText) {
  let s = headText.replace(PREFIX, '').replace(/^(?:a|an|the)\s+/i, '');
  s = s.split(/[.;\n]|,\s|\s+(?:and|but)\s+(?:i|my)\b|\s+because\b|\s+so that\b/i)[0].trim();
  s = s.replace(/[?!"“”]+$/g, '').trim();
  if (!s) s = headText.trim().slice(0, 60) || 'a new skill';
  return s.length > 70 ? s.slice(0, 70).trim() : s;
}

export function toTitleCase(s) {
  return s.replace(/\w\S*/g, (w) => (w.length <= 2 && w !== w.toUpperCase() ? w : w[0].toUpperCase() + w.slice(1)));
}

export function analyze({ goal, skillLevel, weeklyHours, learningGoal }) {
  const text = `${goal || ''}. ${learningGoal || ''}`.trim();
  const known = extractKnown(goal || '');
  // Learning goal can also reveal known skills ("I already know ...")
  if (learningGoal) {
    const k2 = extractKnown(learningGoal);
    k2.tags.forEach((t) => known.tags.add(t));
    k2.langs.forEach((l) => !known.langs.includes(l) && known.langs.push(l));
    if (!known.clause) known.clause = k2.clause;
  }
  const head = known.matchIndex > 0 ? (goal || '').slice(0, known.matchIndex) : (goal || '');
  const cat = detectDomain(head) || detectDomain(goal || '');
  const subject = extractSubject(head || goal || '');

  let level = ['beginner', 'intermediate', 'advanced'].includes(skillLevel) ? skillLevel : null;
  let levelSource = level ? 'selected' : 'auto';
  if (!level) {
    if (/\badvanced\b|expert|years of experience|senior|professional\s+(?:in|with)/i.test(text)) level = 'advanced';
    else if (/\bintermediate\b|some experience|know the basics|already know the basics|used to|few years/i.test(text)) level = 'intermediate';
    else if (cat && cat.id === 'python' && known.tags.has('python')) level = 'intermediate';
    else level = 'beginner';
  }
  const weekly = Math.min(60, Math.max(1, Number(weeklyHours) || (/(\d+(?:\.\d+)?)\s*(?:h|hr|hrs|hours?)\s*(?:\/|per|a|each)?\s*(?:week|wk)/i.exec(text)?.[1] ?? 5)));
  return { cat, subject, known, level, levelSource, weekly: Number(weekly), text };
}
