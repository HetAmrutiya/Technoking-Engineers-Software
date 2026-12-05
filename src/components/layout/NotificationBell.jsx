import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Bell, Cpu, BadgeAlert, Package, IndianRupee, PackageOpen, ClipboardCheck, CheckCheck } from 'lucide-react';
import { useCollections } from '../../hooks/useCollection';
import { useAuth } from '../../context/AuthContext';
import { daysUntil, num } from '../../utils/format';
import { lsKey } from '../../brand';

/**
 * Top-bar notifications, worked out live from the data: calibration due, certificates expiring, low stock,
 * inward deliveries due, inwards waiting for authorisation and overdue invoices. Only modules the user
 * may view are read. "Mark all as read" is remembered per user on this device.
 */
export default function NotificationBell() {
  const { user, can } = useAuth();
  const nav = useNavigate();
  const [open, setOpen] = useState(false);
  const box = useRef(null);
  const cols = useMemo(() => ['equipment', 'employees', 'inventory', 'materialInwards', 'invoices'].filter((c) => can(c, 'view')), [can]);
  const d = useCollections(cols);
  const seenKey = lsKey(`seen:${user.id}`);
  const [seen, setSeen] = useState(() => { try { return JSON.parse(localStorage.getItem(seenKey) || '[]'); } catch { return []; } });

  const items = useMemo(() => {
    const out = [];
    (d.materialInwards || []).forEach((r) => {
      if ((r.authStatus || 'Pending') === 'Pending' && can('inwardAuthorise', 'view')) out.push({ id: `auth-${r.id}`, icon: ClipboardCheck, tone: 'amber', text: `Inward ${r.inwardNo} (${r.customerName || '—'}) is waiting for authorisation`, to: '/inwardAuthorise' });
      const n = daysUntil(r.deliveryDate);
      if (r.dispatchStatus !== 'Dispatched' && n != null && n <= 2) out.push({ id: `del-${r.id}-${n < 0 ? 'late' : n}`, icon: PackageOpen, tone: n < 0 ? 'red' : 'amber', text: `Inward ${r.inwardNo} delivery ${n < 0 ? `overdue by ${-n}d` : n === 0 ? 'due today' : `due in ${n}d`}`, to: `/materialInwards/${r.id}` });
    });
    (d.equipment || []).forEach((e) => { const n = daysUntil(e.calibrationDue); if (e.status !== 'Retired' && n != null && n <= 30) out.push({ id: `cal-${e.id}-${n < 0 ? 'late' : 'due'}`, icon: Cpu, tone: n < 0 ? 'red' : 'amber', text: `${e.name} calibration ${n < 0 ? 'overdue' : `due in ${n}d`}`, to: '/equipment' }); });
    (d.employees || []).forEach((e) => { const n = daysUntil(e.certExpiry); if (e.status === 'Active' && n != null && n <= 45) out.push({ id: `cert-${e.id}-${n < 0 ? 'late' : 'due'}`, icon: BadgeAlert, tone: n < 0 ? 'red' : 'amber', text: `${e.name}'s certificate ${n < 0 ? 'has expired' : `expires in ${n}d`}`, to: '/employees' }); });
    (d.inventory || []).forEach((i) => { if (Number(i.quantity) <= Number(i.reorderLevel || 0)) out.push({ id: `stock-${i.id}-${i.quantity}`, icon: Package, tone: 'red', text: `Low stock: ${i.name} (${num(i.quantity)} ${i.unit || ''} left)`, to: '/inventory' }); });
    (d.invoices || []).forEach((i) => { const n = daysUntil(i.dueDate); if (i.status !== 'Paid' && n != null && n < 0) out.push({ id: `inv-${i.id}`, icon: IndianRupee, tone: 'red', text: `Invoice ${i.invoiceNo} is overdue by ${-n}d`, to: `/invoices/${i.id}` }); });
    return out.sort((a, b) => (a.tone === b.tone ? 0 : a.tone === 'red' ? -1 : 1));
  }, [d, can]);

  const unread = items.filter((i) => !seen.includes(i.id)).length;
  const markAll = () => { const ids = items.map((i) => i.id); setSeen(ids); try { localStorage.setItem(seenKey, JSON.stringify(ids)); } catch {} };

  useEffect(() => {
    if (!open) return undefined;
    const close = (e) => { if (box.current && !box.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [open]);

  return (
    <div className="bell" ref={box}>
      <button className="icon-btn" onClick={() => setOpen(!open)} aria-label={`Notifications${unread ? `, ${unread} unread` : ''}`} aria-expanded={open}>
        <Bell size={18} />
        {unread > 0 && <span className="bell-count">{unread > 99 ? '99+' : unread}</span>}
      </button>
      <AnimatePresence>
        {open && (
          <motion.div className="dropdown bell-panel" initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }}>
            <div className="bell-head">
              <b>Notifications</b>
              {items.length > 0 && <button className="link-btn" onClick={markAll}><CheckCheck size={14} /> Mark all as read</button>}
            </div>
            {items.length === 0 && <p className="muted bell-empty">Nothing needs your attention right now.</p>}
            <div className="bell-list">
              {items.slice(0, 30).map((a) => (
                <button key={a.id} className={`bell-item tone-${a.tone} ${seen.includes(a.id) ? 'read' : ''}`} onClick={() => { setOpen(false); nav(a.to); }}>
                  <a.icon size={16} /><span>{a.text}</span>
                </button>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
