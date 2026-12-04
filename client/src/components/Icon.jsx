// Small stroke-icon set (24px grid). Decorative by default; pass `label` to expose to screen readers.
const P = {
  home: 'M3 11.5 12 4l9 7.5M5.5 10v9.5h13V10',
  map: 'M9 4 3.5 6.5v13L9 17m0-13 6 2.5m-6-2.5v13m6-10.5L20.5 4v13L15 19.5m0-13v13',
  chart: 'M4 20V10m6 10V4m6 16v-7m5 7H3',
  folder: 'M3.5 7.5A1.5 1.5 0 0 1 5 6h4l2 2.5h8A1.5 1.5 0 0 1 20.5 10v8A1.5 1.5 0 0 1 19 19.5H5A1.5 1.5 0 0 1 3.5 18z',
  chat: 'M4 5.5h16v10H12l-4.5 4v-4H4z',
  gear: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zm7.4-3a7.5 7.5 0 0 0-.1-1.4l2-1.5-2-3.5-2.3.9a7.5 7.5 0 0 0-2.4-1.4L14.2 3h-4l-.4 2.1a7.5 7.5 0 0 0-2.4 1.4l-2.3-.9-2 3.5 2 1.5a7.5 7.5 0 0 0 0 2.8l-2 1.5 2 3.5 2.3-.9a7.5 7.5 0 0 0 2.4 1.4l.4 2.1h4l.4-2.1a7.5 7.5 0 0 0 2.4-1.4l2.3.9 2-3.5-2-1.5a7.5 7.5 0 0 0 .1-1.4z',
  sun: 'M12 16.5a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9zM12 2.5v2m0 15v2M2.5 12h2m15 0h2M5.3 5.3l1.4 1.4m10.6 10.6 1.4 1.4m0-13.4-1.4 1.4M6.7 17.3l-1.4 1.4',
  moon: 'M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z',
  check: 'm5 12.5 4.5 4.5L19 7.5',
  flame: 'M12 3c1 3.5 5 5.5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 .3 1.5 1 2 2 2-1-3 0-5 1-8z',
  clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zm0-13.5V12l3 2',
  flag: 'M5 21V4m0 1h11l-2 4 2 4H5',
  plus: 'M12 5v14M5 12h14',
  trash: 'M4.5 7h15M9.5 7V4.5h5V7M6.5 7l.8 12.5h9.4L17.5 7',
  arrow: 'M5 12h14m-5.5-5.5L19 12l-5.5 5.5',
  back: 'M19 12H5m5.5-5.5L5 12l5.5 5.5',
  sparkle: 'M12 3.5l1.8 5.2 5.2 1.8-5.2 1.8L12 17.5l-1.8-5.2L5 10.5l5.2-1.8zM18.5 15.5l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z',
  logout: 'M10 4.5H5.5v15H10M15 8l4 4-4 4m4-4H9',
  book: 'M5 4.5h10.5A2.5 2.5 0 0 1 18 7v13H7.5A2.5 2.5 0 0 1 5 17.5zM5 17.5A2.5 2.5 0 0 1 7.5 15H18',
  target: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zm0-5a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm0-3a1 1 0 1 0 0-2 1 1 0 0 0 0 2z',
  trophy: 'M8 4.5h8v5a4 4 0 0 1-8 0zM8 6H4.5v1.5A3 3 0 0 0 8 10.5M16 6h3.5v1.5a3 3 0 0 1-3.5 3M12 13.5V17m-3.5 3.5h7M10 17h4',
  x: 'M6 6l12 12M18 6 6 18',
  edit: 'M4.5 19.5l1-4L16 5a2 2 0 0 1 3 3L8.5 18.5zM14.5 6.5l3 3',
  more: 'M5 12h.01M12 12h.01M19 12h.01',
  lock: 'M6.5 11h11v8.5h-11zM8.5 11V8a3.5 3.5 0 0 1 7 0v3',
  quiz: 'M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.7.4-1 .9-1 1.7M12 17h.01M4 4.5h16v15H4z',
  chevron: 'm9 6 6 6-6 6',
  archive: 'M4 5.5h16v3.5H4zM5.5 9v10.5h13V9M10 13h4',
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm-7.5 8.5a7.5 7.5 0 0 1 15 0',
};

export default function Icon({ name, size = 20, label, className = '', strokeWidth = 1.8 }) {
  return (
    <svg
      className={`icon ${className}`} width={size} height={size} viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round"
      role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true} focusable="false"
    >
      <path d={P[name] || P.sparkle} />
    </svg>
  );
}

export function Logo({ size = 30 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <rect width="32" height="32" rx="9" fill="var(--primary)" />
      <path d="M9 22c0-5 14-3 14-9" fill="none" stroke="var(--on-primary)" strokeWidth="3" strokeLinecap="round" />
      <circle cx="9" cy="22" r="2.6" fill="var(--on-primary)" />
      <circle cx="23" cy="11" r="2.6" fill="var(--on-primary)" />
    </svg>
  );
}
