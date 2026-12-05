import { useEffect, useRef, useState } from 'react';
import { ChevronDown, X, Check } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';

/** options: [{ value, label }] */
export default function MultiSelect({ value = [], onChange, options, placeholder = 'Select…' }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const ref = useRef();
  useEffect(() => {
    const h = (e) => ref.current && !ref.current.contains(e.target) && setOpen(false);
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, []);
  const sel = Array.isArray(value) ? value : [];
  const toggle = (v) => onChange(sel.includes(v) ? sel.filter((x) => x !== v) : [...sel, v]);
  const labelOf = (v) => options.find((o) => o.value === v)?.label || v;
  const shown = options.filter((o) => o.label.toLowerCase().includes(q.toLowerCase()));

  return (
    <div className="multi" ref={ref}>
      <div className={`multi-box ${open ? 'focus' : ''}`} onClick={() => setOpen(true)} tabIndex={0}
        onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), setOpen((o) => !o))}>
        {sel.length === 0 && <span className="muted">{placeholder}</span>}
        {sel.map((v) => (
          <span key={v} className="chip">{labelOf(v)}
            <button type="button" onClick={(e) => { e.stopPropagation(); toggle(v); }} aria-label="Remove"><X size={12} /></button>
          </span>
        ))}
        <ChevronDown size={16} className="multi-caret" />
      </div>
      <AnimatePresence>
        {open && (
          <motion.div className="multi-pop" initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }}>
            <input autoFocus placeholder="Search…" value={q} onChange={(e) => setQ(e.target.value)} />
            <div className="multi-list">
              {shown.length === 0 && <div className="muted pad">No matches</div>}
              {shown.map((o) => (
                <button type="button" key={o.value} className={sel.includes(o.value) ? 'on' : ''} onClick={() => toggle(o.value)}>
                  <span className="tick">{sel.includes(o.value) && <Check size={12} />}</span>{o.label}
                </button>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
