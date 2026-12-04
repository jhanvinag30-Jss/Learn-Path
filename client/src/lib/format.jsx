import { Fragment } from 'react';

export const hoursLabel = (h) => {
  if (h === null || h === undefined) return '';
  if (h < 1) return `${Math.round(h * 60)} min`;
  return `${Number.isInteger(h) ? h : h.toFixed(1)} h`;
};

export const levelName = (l) => ({ beginner: 'Beginner', intermediate: 'Intermediate', advanced: 'Advanced' }[l] || l);
export const levelIndex = (l) => ({ beginner: 1, intermediate: 2, advanced: 3 }[l] || 1);

export function timeAgo(iso) {
  if (!iso) return '';
  const d = new Date(iso.replace(' ', 'T') + 'Z');
  const s = Math.max(1, Math.round((Date.now() - d.getTime()) / 1000));
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  if (s < 86400 * 30) return `${Math.floor(s / 86400)} d ago`;
  return d.toLocaleDateString();
}

// Minimal, safe markdown for tutor messages: **bold**, `code`, ``` fenced code ```, line breaks. No HTML injection.
function inline(text, keyBase) {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((p, i) => {
    if (p.startsWith('**') && p.endsWith('**')) return <strong key={keyBase + i}>{p.slice(2, -2)}</strong>;
    if (p.startsWith('`') && p.endsWith('`') && p.length > 1) return <code key={keyBase + i}>{p.slice(1, -1)}</code>;
    return <Fragment key={keyBase + i}>{p}</Fragment>;
  });
}

export function RichText({ text }) {
  const blocks = text.split(/```/g);
  return (
    <>
      {blocks.map((b, i) => {
        if (i % 2 === 1) return <pre key={i}><code>{b.replace(/^\w*\n/, '').trim()}</code></pre>;
        return b.split(/\n{2,}/).filter(Boolean).map((para, j) => {
          const lines = para.split('\n');
          const isList = lines.every((l) => /^\s*(?:\d+\.|[-*])\s/.test(l));
          if (isList) {
            const ordered = /^\s*\d+\./.test(lines[0]);
            const Tag = ordered ? 'ol' : 'ul';
            return <Tag key={`${i}-${j}`}>{lines.map((l, k) => <li key={k}>{inline(l.replace(/^\s*(?:\d+\.|[-*])\s/, ''), `${i}${j}${k}`)}</li>)}</Tag>;
          }
          return <p key={`${i}-${j}`}>{lines.map((l, k) => <Fragment key={k}>{k > 0 && <br />}{inline(l, `${i}${j}${k}`)}</Fragment>)}</p>;
        });
      })}
    </>
  );
}
