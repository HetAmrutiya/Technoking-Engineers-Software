import { motion, useMotionValue, animate } from 'framer-motion';
import { useEffect, useState } from 'react';

function Counter({ value, format }) {
  const mv = useMotionValue(0);
  const [display, setDisplay] = useState(format ? format(0) : 0);
  useEffect(() => {
    const c = animate(mv, Number(value) || 0, { duration: 0.9, ease: 'easeOut', onUpdate: (v) => setDisplay(format ? format(v) : Math.round(v)) });
    return c.stop;
  }, [value]); // eslint-disable-line
  return <>{display}</>;
}

export default function StatCard({ icon: Icon, label, value, format, hint, tone = 'blue', delay = 0, onClick }) {
  return (
    <motion.div
      className={`stat-card tone-${tone} ${onClick ? 'clickable' : ''}`}
      initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay }}
      whileHover={{ y: -3 }} onClick={onClick}
    >
      <div className="stat-icon">{Icon && <Icon size={20} />}</div>
      <div className="stat-body">
        <span className="stat-label">{label}</span>
        <strong className="stat-value"><Counter value={value} format={format} /></strong>
        {hint && <span className="stat-hint">{hint}</span>}
      </div>
    </motion.div>
  );
}
