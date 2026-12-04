import { useEffect, useRef } from 'react';

/** Accessible confirmation dialog built on the native <dialog> element. */
export default function Confirm({ open, title, body, confirmLabel = 'Confirm', danger, onConfirm, onCancel, children }) {
  const ref = useRef(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog ref={ref} className="dialog" onCancel={(e) => { e.preventDefault(); onCancel(); }} onClick={(e) => { if (e.target === ref.current) onCancel(); }}>
      {open && (
        <div className="dialog-body">
          <h3>{title}</h3>
          {body && <p className="muted">{body}</p>}
          {children}
          <div className="dialog-actions">
            <button className="btn btn-ghost" onClick={onCancel}>Cancel</button>
            <button className={`btn ${danger ? 'btn-danger' : 'btn-primary'}`} onClick={onConfirm}>{confirmLabel}</button>
          </div>
        </div>
      )}
    </dialog>
  );
}
