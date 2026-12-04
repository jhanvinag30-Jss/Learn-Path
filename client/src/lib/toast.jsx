import { createContext, useContext, useState, useCallback, useRef } from 'react';

const ToastCtx = createContext(() => {});
export const useToast = () => useContext(ToastCtx);

export function ToastProvider({ children }) {
  const [items, setItems] = useState([]);
  const id = useRef(0);
  const push = useCallback((message, kind = 'info') => {
    const key = ++id.current;
    setItems((x) => [...x, { key, message, kind }]);
    setTimeout(() => setItems((x) => x.filter((i) => i.key !== key)), 4200);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="toasts" role="status" aria-live="polite">
        {items.map((t) => <div key={t.key} className={`toast toast-${t.kind}`}>{t.message}</div>)}
      </div>
    </ToastCtx.Provider>
  );
}
