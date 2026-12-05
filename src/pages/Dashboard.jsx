import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ClipboardList, FileCheck2, Users, IndianRupee, AlertTriangle, Wallet, FileSearch, TrendingUp, Cpu, Package, Radiation, BadgeAlert, CalendarCheck,
  PackageOpen, Truck, Film as FilmIcon,
} from 'lucide-react';
import {
  ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid, PieChart, Pie, Cell, BarChart, Bar, Legend,
} from 'recharts';
import { useCollections } from '../hooks/useCollection';
import { useAuth } from '../context/AuthContext';
import StatCard from '../components/ui/StatCard';
import DataTable from '../components/ui/DataTable';
import { calibrationItems } from './ref/CalibrationPending';
import { filmMovements } from '../modules/filmInstrument';
import Badge from '../components/ui/Badge';
import { inr, fmtDate, daysUntil, today, num } from '../utils/format';
import { currentActivity } from '../modules/config';
import { labelMap } from '../modules/labels';

const COLORS = ['#5FC5FF', '#0A7BBA', '#0B2447', '#8AD6FF', '#5E6A79', '#D68A1F', '#CC1616', '#A3ADBA'];
const compact = (v) => (v >= 1e7 ? (v / 1e7).toFixed(1) + 'Cr' : v >= 1e5 ? (v / 1e5).toFixed(1) + 'L' : v >= 1e3 ? (v / 1e3).toFixed(0) + 'k' : v);

export default function Dashboard() {
  const { user } = useAuth();
  const nav = useNavigate();
  const d = useCollections(['workOrders', 'inspectionReports', 'employees', 'invoices', 'expenses', 'enquiries', 'equipment', 'inventory', 'sources', 'attendance', 'clients', 'payments', 'materialInwards', 'filmBrands', 'films', 'filmInwards', 'filmIssues', 'rtReports', 'utReports', 'mptReports', 'lptReports', 'utEquipments', 'mptEquipments']);
  const { can } = useAuth();
  const finance = can('invoices', 'view');

  const s = useMemo(() => {
    const now = new Date();
    const fyStart = new Date(now.getMonth() >= 3 ? now.getFullYear() : now.getFullYear() - 1, 3, 1).toISOString().slice(0, 10);
    const ym = today().slice(0, 7);
    const invoices = d.invoices.filter((i) => i.status !== 'Cancelled' && i.docType !== 'Proforma Invoice');
    const revenueFY = invoices.filter((i) => (i.billDate || i.date || '') >= fyStart).reduce((a, i) => a + (Number(i.grandTotal) || 0), 0);
    const outstanding = invoices.reduce((a, i) => a + Math.max(0, (Number(i.grandTotal) || 0) - (Number(i.paidAmount) || 0)), 0);
    const expMonth = d.expenses.filter((e) => (e.date || '').startsWith(ym) && e.status !== 'Rejected').reduce((a, e) => a + (Number(e.amount) || 0), 0);

    // 6-month trend
    const months = Array.from({ length: 6 }).map((_, i) => {
      const dt = new Date(now.getFullYear(), now.getMonth() - 5 + i, 1);
      return { key: `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`, label: dt.toLocaleString('en-IN', { month: 'short' }) };
    });
    const trend = months.map((mo) => ({
      month: mo.label,
      Billing: invoices.filter((i) => (i.billDate || i.date || '').startsWith(mo.key)).reduce((a, i) => a + (Number(i.grandTotal) || 0), 0),
      Collection: d.payments.filter((p) => (p.date || '').startsWith(mo.key)).reduce((a, p) => a + (Number(p.amount) || 0), 0),
      Expenses: d.expenses.filter((e) => (e.date || '').startsWith(mo.key) && e.status !== 'Rejected').reduce((a, e) => a + (Number(e.amount) || 0), 0),
    }));

    const byStatus = {};
    d.workOrders.forEach((w) => { byStatus[w.status || 'Pending'] = (byStatus[w.status || 'Pending'] || 0) + 1; });
    const methods = {};
    d.workOrders.forEach((w) => (w.methods || []).forEach((m) => { const k = m.split(' - ')[0].split(' ')[0]; methods[k] = (methods[k] || 0) + 1; }));

    const alerts = [];
    d.equipment.forEach((e) => { const n = daysUntil(e.calibrationDue); if (e.status !== 'Retired' && n != null && n <= 30) alerts.push({ icon: Cpu, tone: n < 0 ? 'red' : 'amber', text: `${e.name} (${e.assetCode}) calibration ${n < 0 ? 'overdue' : 'due in ' + n + 'd'}`, to: '/equipment' }); });
    d.employees.forEach((e) => { const n = daysUntil(e.certExpiry); if (e.status === 'Active' && n != null && n <= 45) alerts.push({ icon: BadgeAlert, tone: n < 0 ? 'red' : 'amber', text: `${e.name}'s certificate ${n < 0 ? 'expired' : 'expires in ' + n + 'd'}`, to: '/employees' }); });
    d.inventory.forEach((i) => { if (Number(i.quantity) <= Number(i.reorderLevel || 0)) alerts.push({ icon: Package, tone: 'red', text: `Low stock: ${i.name} — ${num(i.quantity)} ${i.unit || ''} left`, to: '/inventory' }); });
    d.sources.forEach((x) => { const a = currentActivity(x); if (a != null && a < 10 && !['Disposed', 'Returned to Supplier'].includes(x.status)) alerts.push({ icon: Radiation, tone: 'amber', text: `${x.isotope} source ${x.sourceNo} at ${a.toFixed(1)} Ci — plan replacement`, to: '/sources' }); });
    if (finance) invoices.forEach((i) => { const n = daysUntil(i.dueDate); if (i.status !== 'Paid' && n != null && n < 0) alerts.push({ icon: IndianRupee, tone: 'red', text: `Invoice ${i.invoiceNo} overdue by ${-n}d (${inr((i.grandTotal || 0) - (i.paidAmount || 0))})`, to: '/invoices' }); });

    d.materialInwards.forEach((r) => { const n = daysUntil(r.deliveryDate); if (r.dispatchStatus !== 'Dispatched' && n != null && n <= 2) alerts.unshift({ icon: PackageOpen, tone: n < 0 ? 'red' : 'amber', text: `Inward ${r.inwardNo} (${r.customerName}) delivery ${n < 0 ? 'overdue by ' + -n + 'd' : n === 0 ? 'due today' : 'due in ' + n + 'd'}`, to: `/materialInwards/${r.id}` }); });
    const filmRows = {};
    filmMovements(d).forEach((e) => { const k = `${e.brand} ${e.size}`; filmRows[k] = (filmRows[k] || 0) + e.inQty - e.outQty; });
    const filmSheets = Object.values(filmRows).reduce((x, v) => x + v, 0);
    Object.entries(filmRows).forEach(([k, v]) => { if (v <= 0) alerts.push({ icon: FilmIcon, tone: 'red', text: `Film ${k}: nil stock`, to: '/filmStock' }); });
    const reportsMonth = ['rtReports', 'utReports', 'mptReports', 'lptReports'].reduce((x, c) => x + d[c].filter((r) => (r.reportDate || '').startsWith(ym)).length, 0);
    const pendingAuth = d.materialInwards.filter((r) => (r.authStatus || 'Pending') === 'Pending').length;
    const att = d.attendance.filter((a) => a.date === today());
    const attSummary = ['Present', 'On Site', 'Absent', 'Leave', 'Half Day'].map((k) => ({ k, n: att.filter((a) => a.status === k).length }));

    return {
      inwardsMonth: d.materialInwards.filter((r) => (r.date || '').startsWith(ym)).length,
      pendingInward: d.materialInwards.filter((r) => r.dispatchStatus !== 'Dispatched').length,
      filmSheets, reportsMonth, pendingAuth,
      activeWO: d.workOrders.filter((w) => ['Pending', 'In Progress', 'On Hold'].includes(w.status)).length,
      pendingReports: d.inspectionReports.filter((r) => ['Draft', 'Under Review'].includes(r.status)).length,
      activeEmp: d.employees.filter((e) => e.status === 'Active').length,
      openEnq: d.enquiries.filter((e) => ['New', 'Quoted', 'Negotiation'].includes(e.status)).length,
      revenueFY, outstanding, expMonth, trend,
      byStatus: Object.entries(byStatus).map(([name, value]) => ({ name, value })),
      methods: Object.entries(methods).map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value).slice(0, 8),
      alerts, attSummary,
    };
  }, [d, finance]);

  const clientNames = labelMap('clients', d.clients);
  const calib = calibrationItems(d).filter((r) => r.due).sort((a, b) => a.days - b.days);
  const recent = d.materialInwards.slice(0, 6);
  const hello = new Date().getHours() < 12 ? 'Good morning' : new Date().getHours() < 17 ? 'Good afternoon' : 'Good evening';

  return (
    <div className="page dashboard">
      <motion.div className="hero" initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }}>
        <div>
          <h1>Welcome, {(user.name || user.username).split(' ')[0]}</h1>
          <p>Here's what's happening across operations today — {new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}.</p>
        </div>
        <div className="hero-actions">
          {can('materialInwards', 'add') && <button className="btn btn-light" onClick={() => nav('/materialInwards/new')}><PackageOpen size={16} /> Add Material Inward</button>}
          {can('materialOutwards', 'add') && <button className="btn btn-light" onClick={() => nav('/materialOutwards/new')}><Truck size={16} /> Material DC</button>}
          {finance && <button className="btn btn-light" onClick={() => nav('/invoices')}><IndianRupee size={16} /> New Invoice</button>}
        </div>
      </motion.div>

      <div className="stats">
        <StatCard icon={PackageOpen} label="Inwards This Month" value={s.inwardsMonth} tone="blue" onClick={() => nav('/materialInwards')} />
        <StatCard icon={Truck} label="Material Pending Dispatch" value={s.pendingInward} tone="amber" delay={0.05} onClick={() => nav('/registers')} />
        <StatCard icon={ClipboardList} label="Pending Authorisation" value={s.pendingAuth} tone="teal" delay={0.1} onClick={() => nav('/inwardAuthorise')} />
        <StatCard icon={FileCheck2} label="Reports This Month" value={s.reportsMonth} tone="violet" delay={0.15} onClick={() => nav('/printRT')} />
        {!finance && <>
          <StatCard icon={FilmIcon} label="Film in Stock (sheets)" value={s.filmSheets} tone="green" delay={0.2} onClick={() => nav('/filmStock')} />
          <StatCard icon={Users} label="Active Manpower" value={s.activeEmp} tone="green" delay={0.25} />
          <StatCard icon={FileSearch} label="Open Enquiries" value={s.openEnq} tone="teal" delay={0.3} onClick={() => nav('/enquiries')} />
          <StatCard icon={AlertTriangle} label="Alerts" value={s.alerts.length} tone="amber" delay={0.35} />
        </>}
        {finance && <>
          <StatCard icon={TrendingUp} label="Billing This FY" value={s.revenueFY} format={inr} tone="blue" delay={0.2} />
          <StatCard icon={IndianRupee} label="Outstanding Receivables" value={s.outstanding} format={inr} tone="amber" delay={0.25} onClick={() => nav('/invoices')} />
          <StatCard icon={Wallet} label="Expenses This Month" value={s.expMonth} format={inr} tone="red" delay={0.3} onClick={() => nav('/expenses')} />
          <StatCard icon={AlertTriangle} label="Alerts" value={s.alerts.length} tone="amber" delay={0.35} />
        </>}
      </div>

      <div className="grid-2">
        <motion.section className="card span-2-lg" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }}>
          <div className="card-head"><h3><Cpu size={17} /> Equipment Date / Expire Date</h3><button className="link" onClick={() => nav('/calibrationPending')}>Calibration pending list</button></div>
          <DataTable rows={calib} pageSizes={[5, 10, 25]} emptyText="No instruments with calibration dates yet"
            columns={[
              { key: 'name', label: 'Equipment', render: (r) => <b>{r.name}</b> }, { key: 'source', label: 'Category' }, { key: 'serialNo', label: 'Serial No.' },
              { key: 'calDate', label: 'Equipment Date', render: (r) => fmtDate(r.calDate) }, { key: 'due', label: 'Expire Date', render: (r) => fmtDate(r.due) },
              { key: 'days', label: 'Status', render: (r) => <Badge tone={r.days < 0 ? 'red' : r.days <= 30 ? 'amber' : 'green'}>{r.days < 0 ? `Expired ${-r.days}d` : `${r.days} days`}</Badge> },
            ]} />
        </motion.section>
        {finance && (
          <motion.section className="card span-2-lg" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}>
            <div className="card-head"><h3>Billing, Collection & Expenses</h3><span className="muted">Last 6 months</span></div>
            <div className="chart-box">
              <ResponsiveContainer width="100%" height={280}>
                <AreaChart data={s.trend} margin={{ left: 0, right: 8, top: 8 }}>
                  <defs>
                    {['#5FC5FF', '#0B2447', '#CC1616'].map((c, i) => (
                      <linearGradient key={c} id={'g' + i} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={c} stopOpacity={0.35} /><stop offset="100%" stopColor={c} stopOpacity={0} /></linearGradient>
                    ))}
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--line)" vertical={false} />
                  <XAxis dataKey="month" tickLine={false} axisLine={false} tick={{ fill: 'var(--muted)', fontSize: 12 }} />
                  <YAxis tickFormatter={compact} tickLine={false} axisLine={false} tick={{ fill: 'var(--muted)', fontSize: 12 }} width={48} />
                  <Tooltip formatter={(v) => inr(v)} contentStyle={{ background: 'var(--card)', border: '1px solid var(--line)', borderRadius: 12 }} />
                  <Legend iconType="circle" />
                  <Area type="monotone" dataKey="Billing" stroke="#2FA9EC" strokeWidth={2.5} fill="url(#g0)" />
                  <Area type="monotone" dataKey="Collection" stroke="#5E6A79" strokeWidth={2.5} fill="url(#g1)" />
                  <Area type="monotone" dataKey="Expenses" stroke="#CC1616" strokeWidth={2} fill="url(#g2)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </motion.section>
        )}

        <motion.section className="card" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.25 }}>
          <div className="card-head"><h3>Work Orders by Status</h3></div>
          {s.byStatus.length ? (
            <ResponsiveContainer width="100%" height={260}>
              <PieChart>
                <Pie data={s.byStatus} dataKey="value" nameKey="name" innerRadius={62} outerRadius={95} paddingAngle={3} cornerRadius={6}>
                  {s.byStatus.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                </Pie>
                <Tooltip contentStyle={{ background: 'var(--card)', border: '1px solid var(--line)', borderRadius: 12 }} />
                <Legend iconType="circle" />
              </PieChart>
            </ResponsiveContainer>
          ) : <div className="empty small">No work orders yet</div>}
        </motion.section>

        <motion.section className="card" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}>
          <div className="card-head"><h3>Jobs by NDT Method</h3></div>
          {s.methods.length ? (
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={s.methods} layout="vertical" margin={{ left: 8, right: 16 }}>
                <XAxis type="number" hide allowDecimals={false} />
                <YAxis type="category" dataKey="name" width={56} tickLine={false} axisLine={false} tick={{ fill: 'var(--muted)', fontSize: 12 }} />
                <Tooltip cursor={{ fill: 'var(--hover)' }} contentStyle={{ background: 'var(--card)', border: '1px solid var(--line)', borderRadius: 12 }} />
                <Bar dataKey="value" name="Work orders" radius={[0, 8, 8, 0]} fill="#5FC5FF" barSize={16} />
              </BarChart>
            </ResponsiveContainer>
          ) : <div className="empty small">No data yet</div>}
        </motion.section>

        <motion.section className="card" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.35 }}>
          <div className="card-head"><h3>Alerts & Reminders</h3><Badge tone={s.alerts.length ? 'amber' : 'green'}>{s.alerts.length || 'All clear'}</Badge></div>
          <div className="alert-list">
            {s.alerts.length === 0 && <div className="empty small">No calibration, certificate, stock or payment alerts 🎉</div>}
            {s.alerts.slice(0, 8).map((a, i) => (
              <motion.button key={i} className={`alert-item tone-${a.tone}`} onClick={() => nav(a.to)} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.4 + i * 0.04 }}>
                <a.icon size={16} /><span>{a.text}</span>
              </motion.button>
            ))}
          </div>
        </motion.section>

        <motion.section className="card" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4 }}>
          <div className="card-head"><h3>Today's Attendance</h3><button className="link" onClick={() => nav('/attendance')}>Open</button></div>
          <div className="att-grid">
            {s.attSummary.map((a) => (
              <div key={a.k} className="att-tile"><strong>{a.n}</strong><Badge>{a.k}</Badge></div>
            ))}
          </div>
          <p className="muted small-text"><CalendarCheck size={14} /> {s.attSummary.reduce((x, a) => x + a.n, 0)} of {s.activeEmp} active employees marked</p>
        </motion.section>

        <motion.section className="card span-2-lg" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.45 }}>
          <div className="card-head"><h3>Recent Material Inwards</h3><button className="link" onClick={() => nav('/materialInwards')}>View all</button></div>
          <div className="mini-list">
            {recent.length === 0 && <div className="empty small">No material inward yet</div>}
            {recent.map((w) => {
              const pct = w.totalQty ? Math.round(((Number(w.dispatchedTotal) || 0) / w.totalQty) * 100) : 0;
              return (
                <div key={w.id} className="mini-row" onClick={() => nav(`/materialInwards/${w.id}`)}>
                  <div className="mini-main"><b>{w.inwardNo}</b><span>{w.customerName}</span></div>
                  <span className="muted hide-sm">{w.process} · {num(w.totalQty)} qty</span>
                  <span className="muted hide-sm">{fmtDate(w.date)}</span>
                  <div className="progress" title={`${pct}% dispatched`}><i style={{ width: `${pct}%` }} /></div>
                  <Badge>{w.workStatus || 'Received'}</Badge>
                </div>
              );
            })}
          </div>
        </motion.section>
      </div>
    </div>
  );
}
