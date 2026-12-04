import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { api, tokenStore, setUnauthorizedHandler } from './api.js';

const AuthCtx = createContext(null);
export const useAuth = () => useContext(AuthCtx);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(!tokenStore.get());

  const logout = useCallback(() => {
    tokenStore.clear();
    try { localStorage.removeItem('lp_active'); } catch { /* storage unavailable */ }
    setUser(null);
  }, []);

  useEffect(() => { setUnauthorizedHandler(logout); }, [logout]);

  useEffect(() => {
    if (!tokenStore.get()) return;
    api.get('/auth/me').then((r) => setUser(r.user)).catch(() => tokenStore.clear()).finally(() => setReady(true));
  }, []);

  const accept = ({ token, user: u }) => { tokenStore.set(token); setUser(u); return u; };
  const login = async (email, password) => accept(await api.post('/auth/login', { email, password }, { auth: false }));
  const register = async (name, email, password) => accept(await api.post('/auth/register', { name, email, password }, { auth: false }));

  return <AuthCtx.Provider value={{ user, setUser, ready, login, register, logout }}>{children}</AuthCtx.Provider>;
}
