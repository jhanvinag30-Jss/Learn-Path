import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { PublicLayout } from '../components/Shell.jsx';
import { useAuth } from '../lib/auth.jsx';
import { DRAFT_KEY } from '../components/PathForm.jsx';

const hasDraft = () => { try { return !!sessionStorage.getItem(DRAFT_KEY); } catch { return false; } };

export default function Auth({ mode }) {
  const isSignup = mode === 'signup';
  const { login, register } = useAuth();
  const nav = useNavigate();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const draft = hasDraft();

  const submit = async (e) => {
    e.preventDefault();
    setError(''); setBusy(true);
    try {
      if (isSignup) await register(name, email, password); else await login(email, password);
      nav(hasDraft() ? '/build' : '/paths', { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <PublicLayout>
      <div className="auth card">
        <h1>{isSignup ? 'Create your free account' : 'Welcome back'}</h1>
        <p className="muted">
          {draft ? 'Your goal is saved. Create an account and we will build your path right away.' : isSignup ? 'Save your learning paths and track your progress.' : 'Log in to resume your learning paths.'}
        </p>
        <form onSubmit={submit} noValidate>
          {isSignup && (
            <div className="field">
              <label htmlFor="name">Your name</label>
              <input id="name" className="input" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} required />
            </div>
          )}
          <div className="field">
            <label htmlFor="email">Email</label>
            <input id="email" type="email" className="input" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </div>
          <div className="field">
            <label htmlFor="password">Password</label>
            <input id="password" type="password" className="input" autoComplete={isSignup ? 'new-password' : 'current-password'} value={password} onChange={(e) => setPassword(e.target.value)} minLength={8} required aria-describedby="pw-hint" />
            {isSignup && <span id="pw-hint" className="hint">At least 8 characters.</span>}
          </div>
          {error && <p className="form-error" role="alert">{error}</p>}
          <button className="btn btn-primary btn-lg btn-block" disabled={busy}>{busy ? 'Please wait…' : isSignup ? 'Create account' : 'Log in'}</button>
        </form>
        <p className="auth-switch muted">
          {isSignup ? <>Already have an account? <Link to="/login">Log in</Link></> : <>New to LearnPath? <Link to="/signup">Create an account</Link></>}
        </p>
      </div>
    </PublicLayout>
  );
}
