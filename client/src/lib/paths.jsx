import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { api } from './api.js';
import { useAuth } from './auth.jsx';

const Ctx = createContext(null);
export const usePaths = () => useContext(Ctx);

const getStored = () => { try { return Number(localStorage.getItem('lp_active')) || null; } catch { return null; } };
const setStored = (id) => { try { id ? localStorage.setItem('lp_active', String(id)) : localStorage.removeItem('lp_active'); } catch { /* storage unavailable */ } };

/**
 * Holds the learner's path list and the currently open path (full roadmap + progress).
 * Every mutation endpoint returns { path, progress }, which `apply` drops straight into state.
 */
export function PathsProvider({ children }) {
  const { user } = useAuth();
  const [list, setList] = useState([]);
  const [active, setActive] = useState(null); // { path, progress }
  const [loading, setLoading] = useState(false);
  const [booted, setBooted] = useState(false);

  const loadList = useCallback(async () => {
    const r = await api.get('/paths');
    setList(r.paths);
    return r.paths;
  }, []);

  const openPath = useCallback(async (id) => {
    const r = await api.get(`/paths/${id}`);
    setActive({ path: r.path, progress: r.progress });
    setStored(r.path.id);
    return r;
  }, []);

  const apply = useCallback((payload) => {
    if (payload?.path) setActive({ path: payload.path, progress: payload.progress });
  }, []);

  useEffect(() => {
    if (!user) { setList([]); setActive(null); setBooted(false); return; }
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const paths = await loadList();
        const stored = getStored();
        const target = paths.find((p) => p.id === stored) || paths.find((p) => !p.archived) || paths[0];
        if (target && !cancelled) await openPath(target.id);
      } catch { /* surfaced by pages */ }
      if (!cancelled) { setLoading(false); setBooted(true); }
    })();
    return () => { cancelled = true; };
  }, [user, loadList, openPath]);

  const clearActive = () => { setActive(null); setStored(null); };

  return (
    <Ctx.Provider value={{ list, active, loading, booted, loadList, openPath, apply, setList, setActive, clearActive }}>
      {children}
    </Ctx.Provider>
  );
}
