import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AppShell } from '../components/Shell.jsx';
import Confirm from '../components/Confirm.jsx';
import Icon from '../components/Icon.jsx';
import { api } from '../lib/api.js';
import { useAuth } from '../lib/auth.jsx';
import { useTheme } from '../lib/theme.jsx';
import { useToast } from '../lib/toast.jsx';

export default function Settings() {
  const { user, setUser, logout } = useAuth();
  const { theme, toggle } = useTheme();
  const toast = useToast();
  const nav = useNavigate();
  const [name, setName] = useState(user.name);
  const [cur, setCur] = useState('');
  const [next, setNext] = useState('');
  const [ai, setAi] = useState(null);
  const [del, setDel] = useState(false);
  const [delPw, setDelPw] = useState('');
  useEffect(() => { api.get('/paths/ai/status').then(setAi).catch(() => {}); }, []);

  const saveName = async (e) => {
    e.preventDefault();
    try { const r = await api.patch('/auth/me', { name }); setUser(r.user); toast('Profile updated', 'ok'); } catch (err) { toast(err.message, 'error'); }
  };
  const savePw = async (e) => {
    e.preventDefault();
    try { await api.post('/auth/password', { currentPassword: cur, newPassword: next }); setCur(''); setNext(''); toast('Password changed', 'ok'); } catch (err) { toast(err.message, 'error'); }
  };

  return (
    <AppShell>
      <div className="page-head"><h1>Profile & settings</h1></div>
      <div className="settings">
        <section className="card pad">
          <h2>Profile</h2>
          <form onSubmit={saveName}>
            <div className="field"><label htmlFor="sname">Name</label><input id="sname" className="input" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} /></div>
            <div className="field"><label htmlFor="semail">Email</label><input id="semail" className="input" value={user.email} disabled /></div>
            <button className="btn btn-primary" disabled={!name.trim() || name.trim() === user.name}>Save profile</button>
          </form>
        </section>
        <section className="card pad">
          <h2>Appearance</h2>
          <div className="switch-row">
            <div><strong>Dark mode</strong><p className="muted small">Easier on the eyes in low light.</p></div>
            <button role="switch" aria-checked={theme === 'dark'} className={`switch ${theme === 'dark' ? 'on' : ''}`} onClick={toggle}><span className="sr-only">Dark mode</span><i /></button>
          </div>
        </section>
        <section className="card pad">
          <h2>Password</h2>
          <form onSubmit={savePw}>
            <div className="field"><label htmlFor="cp">Current password</label><input id="cp" type="password" className="input" autoComplete="current-password" value={cur} onChange={(e) => setCur(e.target.value)} /></div>
            <div className="field"><label htmlFor="np">New password</label><input id="np" type="password" className="input" autoComplete="new-password" minLength={8} value={next} onChange={(e) => setNext(e.target.value)} /><span className="hint">At least 8 characters.</span></div>
            <button className="btn btn-primary" disabled={!cur || next.length < 8}>Change password</button>
          </form>
        </section>
        <section className="card pad">
          <h2>AI provider</h2>
          {ai && (
            <>
              <p><span className={`pill ${ai.live ? 'pill-soft' : 'pill-diff d2'}`}>{ai.live ? 'Live AI' : 'Sample mode'}</span> {ai.label}</p>
              {!ai.live && <p className="muted small">Roadmaps, quizzes and the tutor use the built-in sample generator. To use a real model, set <code>ANTHROPIC_API_KEY</code> on the server and restart. No frontend changes needed.</p>}
            </>
          )}
        </section>
        <section className="card pad danger-zone">
          <h2>Account</h2>
          <div className="row-actions">
            <button className="btn btn-ghost" onClick={() => { logout(); nav('/'); }}><Icon name="logout" size={18} /> Log out</button>
            <button className="btn btn-danger-ghost" onClick={() => setDel(true)}><Icon name="trash" size={18} /> Delete account</button>
          </div>
        </section>
      </div>
      <Confirm open={del} danger title="Delete your account?" body="This permanently deletes your account, all learning paths and all progress. This cannot be undone." confirmLabel="Delete everything"
        onCancel={() => { setDel(false); setDelPw(''); }}
        onConfirm={async () => { try { await api.del('/auth/me', { password: delPw }); logout(); nav('/'); } catch (err) { toast(err.message, 'error'); } }}>
        <div className="field"><label htmlFor="dpw">Confirm your password</label><input id="dpw" type="password" className="input" value={delPw} onChange={(e) => setDelPw(e.target.value)} autoComplete="current-password" /></div>
      </Confirm>
    </AppShell>
  );
}
