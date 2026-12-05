import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, Search, X, Check } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';

/** Single-value searchable dropdown. options: [{ value, label }] */
export default function SearchSelect({ id, value, onChange, options, placeholder = '— Select —', disabled, invalid }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [hi, setHi] = useState(0);
  const ref = useRef();
  useEffect(() => {
    const h = (e) => ref.current && !ref.current.contains(e.target) && setOpen(false);
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, []);
  useEffect(() => { if (!open) setQ(''); setHi(0); }, [open]);
  const shown = useMemo(() => options.filter((o) => o.label.toLowerCase().includes(q.toLowerCase())).slice(0, 200), [options, q]);
  const current = options.find((o) => o.value === value);
  const pick = (v) => { onChange(v); setOpen(false); };

  return (
    <div className={`sselect ${disabled ? 'disabled' : ''}`} ref={ref}>
      <button type="button" id={id} className={`sselect-box ${open ? 'focus' : ''} ${invalid ? 'invalid' : ''}`} disabled={disabled}
        onClick={() => setOpen(!open)} aria-haspopup="listbox">
        <span className={current ? '' : 'muted'}>{current ? current.label : (value || placeholder)}</span>
        {value && !disabled && <X size={14} className="sselect-clear" onClick={(e) => { e.stopPropagation(); onChange(''); }} />}
        <ChevronDown size={16} className="multi-caret" />
      </button>
      <AnimatePresence>
        {open && (
          <motion.div className="multi-pop" initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }}>
            <div className="sselect-search"><Search size={14} />
              <input autoFocus placeholder="Type to search…" value={q} onChange={(e) => { setQ(e.target.value); setHi(0); }}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowDown') { e.preventDefault(); setHi((h) => Math.min(h + 1, shown.length - 1)); }
                  if (e.key === 'ArrowUp') { e.preventDefault(); setHi((h) => Math.max(h - 1, 0)); }
                  if (e.key === 'Enter') { e.preventDefault(); if (shown[hi]) pick(shown[hi].value); }
                  if (e.key === 'Escape') setOpen(false);
                }} />
            </div>
            <div className="multi-list" role="listbox">
              {shown.length === 0 && <div className="muted pad">No matches</div>}
              {shown.map((o, i) => (
                <button type="button" key={o.value} className={`${o.value === value ? 'on' : ''} ${i === hi ? 'hi' : ''}`} onMouseEnter={() => setHi(i)} onClick={() => pick(o.value)}>
                  <span className="tick">{o.value === value && <Check size={12} />}</span>{o.label}
                </button>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
