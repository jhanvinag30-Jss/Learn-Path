import { NavLink, Link, useNavigate } from 'react-router-dom';
import Icon, { Logo } from './Icon.jsx';
import { useAuth } from '../lib/auth.jsx';
import { useTheme } from '../lib/theme.jsx';
import { usePaths } from '../lib/paths.jsx';

const NAV = [
  { to: '/', label: 'Home', icon: 'home', end: true },
  { to: '/paths', label: 'My Paths', full: 'My Learning Paths', icon: 'map' },
  { to: '/dashboard', label: 'Dashboard', icon: 'chart' },
  { to: '/projects', label: 'Projects', icon: 'folder' },
  { to: '/tutor', label: 'AI Tutor', icon: 'chat' },
  { to: '/settings', label: 'Settings', full: 'Profile & Settings', icon: 'gear' },
];

export function ThemeToggle() {
  const { theme, toggle } = useTheme();
  return (
    <button className="icon-btn" onClick={toggle} aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'} title={theme === 'dark' ? 'Light mode' : 'Dark mode'}>
      <Icon name={theme === 'dark' ? 'sun' : 'moon'} />
    </button>
  );
}

function PathSwitcher() {
  const { list, active, openPath } = usePaths();
  const choices = list.filter((p) => !p.archived || p.id === active?.path.id);
  if (choices.length < 1) return null;
  return (
    <label className="switcher">
      <span className="sr-only">Current learning path</span>
      <select value={active?.path.id || ''} onChange={(e) => openPath(Number(e.target.value))} className="select select-sm">
        {choices.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
      </select>
    </label>
  );
}

export function AppShell({ children }) {
  const { user, logout } = useAuth();
  const { active } = usePaths();
  const nav = useNavigate();
  const pct = active?.progress.pct ?? 0;
  return (
    <div className="shell">
      <a className="skip-link" href="#main">Skip to content</a>
      <aside className="sidebar" aria-label="Primary">
        <Link to="/" className="brand"><Logo /><span>LearnPath</span></Link>
        <nav className="nav">
          {NAV.map((n) => (
            <NavLink key={n.to} to={n.to} end={n.end} className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
              <Icon name={n.icon} /><span>{n.full || n.label}</span>
            </NavLink>
          ))}
        </nav>
        {active && (
          <NavLink to="/roadmap" className="current-path" title="Open roadmap">
            <span className="muted small">Current path</span>
            <strong>{active.path.title}</strong>
            <span className="mini-bar"><span style={{ width: `${pct}%` }} /></span>
            <span className="small muted">{pct}% complete</span>
          </NavLink>
        )}
        <div className="sidebar-foot">
          <div className="who">
            <span className="avatar" aria-hidden="true">{user.name.slice(0, 1).toUpperCase()}</span>
            <span className="who-text"><strong>{user.name}</strong><span className="muted small">{user.email}</span></span>
          </div>
          <button className="icon-btn" onClick={() => { logout(); nav('/'); }} aria-label="Log out" title="Log out"><Icon name="logout" /></button>
        </div>
      </aside>

      <div className="content">
        <header className="topbar">
          <Link to="/" className="brand brand-mobile"><Logo size={28} /><span>LearnPath</span></Link>
          <div className="topbar-right">
            <PathSwitcher />
            <ThemeToggle />
          </div>
        </header>
        <main id="main" className="main" tabIndex={-1}>{children}</main>
      </div>

      <nav className="tabbar" aria-label="Primary mobile">
        {NAV.map((n) => (
          <NavLink key={n.to} to={n.to} end={n.end} className={({ isActive }) => `tab ${isActive ? 'active' : ''}`}>
            <Icon name={n.icon} size={22} /><span>{n.label}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  );
}

export function PublicLayout({ children }) {
  return (
    <div className="public">
      <a className="skip-link" href="#main">Skip to content</a>
      <header className="public-bar">
        <Link to="/" className="brand"><Logo /><span>LearnPath</span></Link>
        <div className="public-actions">
          <ThemeToggle />
          <Link to="/login" className="btn btn-ghost">Log in</Link>
          <Link to="/signup" className="btn btn-primary">Sign up free</Link>
        </div>
      </header>
      <main id="main" tabIndex={-1}>{children}</main>
      <footer className="public-foot muted small">LearnPath builds a personalised roadmap for whatever you want to learn.</footer>
    </div>
  );
}

export function EmptyPaths({ title = 'No learning path yet', body = 'Tell us what you want to learn and we will build your first roadmap.' }) {
  return (
    <div className="empty card">
      <Icon name="map" size={34} />
      <h2>{title}</h2>
      <p className="muted">{body}</p>
      <Link className="btn btn-primary" to="/">Build a learning path</Link>
    </div>
  );
}
