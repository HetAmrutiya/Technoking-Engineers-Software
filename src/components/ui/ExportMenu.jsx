import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Download, FileSpreadsheet, FileText, FileDown, Loader2 } from 'lucide-react';
import { runExport } from '../../utils/exporter';
import { useToast } from '../../context/ToastContext';

/** Export dropdown: Excel, CSV or PDF. getSpec() returns { filename, title, columns, rows }. */
export default function ExportMenu({ getSpec, label = 'Export', className = 'btn btn-soft btn-sm' }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState('');
  const ref = useRef();
  const toast = useToast();
  useEffect(() => {
    const h = (e) => ref.current && !ref.current.contains(e.target) && setOpen(false);
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, []);
  const go = async (fmt) => {
    setBusy(fmt); setOpen(false);
    try {
      const spec = getSpec();
      if (!spec.rows.length) toast('Nothing to export for the current filters', 'info');
      else await runExport(fmt, spec);
    } catch (e) { console.error(e); toast('Export failed: ' + e.message, 'error'); }
    setBusy('');
  };
  return (
    <div className="export-menu" ref={ref}>
      <button type="button" className={className} onClick={() => setOpen(!open)} aria-haspopup="menu" disabled={!!busy}>
        {busy ? <Loader2 size={15} className="spin" /> : <Download size={15} />} {label}
      </button>
      <AnimatePresence>
        {open && (
          <motion.div className="dropdown export-dd" role="menu" initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }}>
            <button role="menuitem" onClick={() => go('excel')}><FileSpreadsheet size={16} className="xl" /> Excel (.xlsx)</button>
            <button role="menuitem" onClick={() => go('csv')}><FileText size={16} /> CSV</button>
            <button role="menuitem" onClick={() => go('pdf')}><FileDown size={16} className="pdf" /> PDF</button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
