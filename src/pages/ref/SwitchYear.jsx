import { useState } from 'react';
import { motion } from 'framer-motion';
import { CalendarRange, Check, Plus } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useCollection } from '../../hooks/useCollection';
import { api, fyOf, fyRange } from '../../services/db';
import { fmtDate } from '../../utils/format';
import PageHeader from '../../components/ui/PageHeader';

/** Switch Year: choose the working financial year. Lists, numbering and new records follow the selected year. */
export default function SwitchYear() {
  const { fy, setFy, can, user } = useAuth();
  const toast = useToast();
  const [years] = useCollection('financialYears');
  const [next, setNext] = useState('');
  const current = fyOf();
  const all = [...new Set([current, fy, ...years.map((y) => y.name)])].sort().reverse();

  const add = async () => {
    if (!/^\d{4}-\d{2}$/.test(next)) return toast('Format: 2027-28', 'error');
    if (Number(next.slice(5)) !== (Number(next.slice(2, 4)) + 1) % 100) return toast('The second part must be the following year (e.g. 2027-28)', 'error');
    if (all.includes(next)) return toast('Year already exists', 'error');
    await api.create('financialYears', { name: next, ...fyRange(next) }, user); setNext(''); toast(`FY ${next} added`);
  };

  return (
    <div className="page narrow">
      <PageHeader icon={CalendarRange} title="Switch Year" subtitle="Lists, document numbers and new entries use the selected financial year" />
      <div className="fy-grid">
        {all.map((y, i) => {
          const r = fyRange(y);
          return (
            <motion.button key={y} className={`fy-card ${y === fy ? 'on' : ''}`} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }}
              onClick={() => { setFy(y); toast(`Working year switched to FY ${y}`); }}>
              <strong>FY {y}</strong>
              <span className="muted">{fmtDate(r.from)} – {fmtDate(r.to)}</span>
              {y === current && <span className="chip sm">Current</span>}
              {y === fy && <span className="fy-check"><Check size={16} /></span>}
            </motion.button>
          );
        })}
      </div>
      {can('switchYear', 'edit') && (
        <div className="card">
          <div className="card-head"><h3>Add financial year</h3></div>
          <div className="copy-row"><input placeholder="e.g. 2027-28" value={next} onChange={(e) => setNext(e.target.value)} />
            <button className="btn btn-primary btn-sm" onClick={add}><Plus size={15} /> Add</button></div>
        </div>
      )}
    </div>
  );
}
