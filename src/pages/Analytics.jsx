import { specOf } from '../utils/exporter';
import ExportMenu from '../components/ui/ExportMenu';
import { useMemo, useState } from 'react';
import { BarChart3, Download, Printer } from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, Legend } from 'recharts';
import { useCollections } from '../hooks/useCollection';
import { useAuth } from '../context/AuthContext';
import PageHeader from '../components/ui/PageHeader';
import DataTable from '../components/ui/DataTable';
import { inr, num, downloadCSV, today } from '../utils/format';
import { labelMap } from '../modules/labels';

const fyStart = () => { const d = new Date(); const y = d.getMonth() >= 3 ? d.getFullYear() : d.getFullYear() - 1; return `${y}-04-01`; };

const REPORTS = {
  client: { label: 'Client-wise Billing & Outstanding', finance: true },
  method: { label: 'NDT Method-wise Jobs & Results', finance: false },
  manpower: { label: 'Manpower Utilisation (Job Log)', finance: false },
  attendance: { label: 'Attendance Summary', finance: false },
  expense: { label: 'Expense Analysis by Category', finance: true },
  workorder: { label: 'Work Order Profitability', finance: true },
};

export default function Analytics() {
  const { user } = useAuth();
  const { can } = useAuth();
  const finance = can('invoices', 'view');
  const d = useCollections(['invoices', 'clients', 'workOrders', 'inspectionReports', 'jobLogs', 'employees', 'attendance', 'expenses', 'payments']);
  const reports = Object.entries(REPORTS).filter(([, r]) => finance || !r.finance);
  const [type, setType] = useState(reports[0][0]);
  const [from, setFrom] = useState(fyStart());
  const [to, setTo] = useState(today());
  const inRange = (x) => (!from || (x || '') >= from) && (!to || (x || '') <= to);
  const empNames = labelMap('employees', d.employees);
  const woLabels = labelMap('workOrders', d.workOrders);

  const { rows, columns, chart, chartKeys } = useMemo(() => {
    if (type === 'client') {
      const map = {};
      d.clients.forEach((c) => { map[c.id] = { id: c.id, name: c.name, invoices: 0, billed: 0, received: 0 }; });
      d.invoices.filter((i) => i.status !== 'Cancelled' && i.docType !== 'Proforma Invoice' && inRange(i.billDate || i.date)).forEach((i) => {
        const r = map[i.clientId] ||= { id: i.clientId, name: i.clientName || '—', invoices: 0, billed: 0, received: 0 };
        r.invoices += 1; r.billed += Number(i.grandTotal) || 0; r.received += Number(i.paidAmount) || 0;
      });
      const rows = Object.values(map).filter((r) => r.invoices).map((r) => ({ ...r, outstanding: r.billed - r.received })).sort((a, b) => b.billed - a.billed);
      return {
        rows, chart: rows.slice(0, 10).map((r) => ({ name: r.name.slice(0, 14), Billed: r.billed, Received: r.received })), chartKeys: ['Billed', 'Received'],
        columns: [
          { key: 'name', label: 'Client' }, { key: 'invoices', label: 'Invoices', align: 'right' },
          { key: 'billed', label: 'Billed', align: 'right', render: (r) => inr(r.billed) }, { key: 'received', label: 'Received', align: 'right', render: (r) => inr(r.received) },
          { key: 'outstanding', label: 'Outstanding', align: 'right', render: (r) => <b>{inr(r.outstanding)}</b> },
        ],
      };
    }
    if (type === 'method') {
      const map = {};
      d.inspectionReports.filter((r) => inRange(r.date)).forEach((r) => {
        const k = r.method || '—';
        const x = map[k] ||= { id: k, method: k, reports: 0, joints: 0, accepted: 0, rejected: 0 };
        x.reports += 1; x.joints += Number(r.jointsTested) || 0; x.accepted += Number(r.accepted) || 0; x.rejected += Number(r.rejected) || 0;
      });
      const rows = Object.values(map).map((x) => ({ ...x, rate: x.accepted + x.rejected ? (x.rejected / (x.accepted + x.rejected)) * 100 : 0 }));
      return {
        rows, chart: rows.map((r) => ({ name: r.method.split(' - ')[0], Accepted: r.accepted, Rejected: r.rejected })), chartKeys: ['Accepted', 'Rejected'],
        columns: [
          { key: 'method', label: 'Method' }, { key: 'reports', label: 'Reports', align: 'right' }, { key: 'joints', label: 'Joints Tested', align: 'right' },
          { key: 'accepted', label: 'Accepted', align: 'right' }, { key: 'rejected', label: 'Rejected', align: 'right' },
          { key: 'rate', label: 'Reject Rate', align: 'right', render: (r) => num(r.rate, 1) + '%' },
        ],
      };
    }
    if (type === 'manpower') {
      const map = {};
      d.jobLogs.filter((l) => inRange(l.date)).forEach((l) => {
        const x = map[l.employeeId] ||= { id: l.employeeId, name: empNames[l.employeeId] || '—', days: new Set(), hours: 0, overtime: 0, qty: 0, jobs: new Set() };
        x.days.add(l.date); x.hours += Number(l.hours) || 0; x.overtime += Number(l.overtime) || 0; x.qty += Number(l.quantity) || 0; x.jobs.add(l.workOrderId);
      });
      const rows = Object.values(map).map((x) => ({ ...x, days: x.days.size, jobs: x.jobs.size }));
      return {
        rows, chart: rows.map((r) => ({ name: r.name.split(' ')[0], Hours: r.hours, Overtime: r.overtime })), chartKeys: ['Hours', 'Overtime'],
        columns: [
          { key: 'name', label: 'Employee' }, { key: 'days', label: 'Days Logged', align: 'right' }, { key: 'jobs', label: 'Work Orders', align: 'right' },
          { key: 'hours', label: 'Hours', align: 'right', render: (r) => num(r.hours, 1) }, { key: 'overtime', label: 'Overtime', align: 'right', render: (r) => num(r.overtime, 1) },
          { key: 'qty', label: 'Joints / Exposures', align: 'right' },
        ],
      };
    }
    if (type === 'attendance') {
      const S = ['Present', 'On Site', 'Half Day', 'Absent', 'Leave'];
      const map = {};
      d.attendance.filter((a) => inRange(a.date)).forEach((a) => {
        const x = map[a.employeeId] ||= { id: a.employeeId, name: empNames[a.employeeId] || '—', ...Object.fromEntries(S.map((s) => [s, 0])) };
        if (S.includes(a.status)) x[a.status] += 1;
      });
      const rows = Object.values(map).map((x) => ({ ...x, worked: x.Present + x['On Site'] + x['Half Day'] / 2 }));
      return {
        rows, chart: rows.map((r) => ({ name: r.name.split(' ')[0], Worked: r.worked, Absent: r.Absent, Leave: r.Leave })), chartKeys: ['Worked', 'Absent', 'Leave'],
        columns: [{ key: 'name', label: 'Employee' }, ...S.map((s) => ({ key: s, label: s, align: 'right' })), { key: 'worked', label: 'Days Worked', align: 'right', render: (r) => <b>{r.worked}</b> }],
      };
    }
    if (type === 'expense') {
      const map = {};
      d.expenses.filter((e) => e.status !== 'Rejected' && inRange(e.date)).forEach((e) => {
        const x = map[e.category] ||= { id: e.category, category: e.category, count: 0, amount: 0 };
        x.count += 1; x.amount += Number(e.amount) || 0;
      });
      const total = Object.values(map).reduce((s, x) => s + x.amount, 0) || 1;
      const rows = Object.values(map).map((x) => ({ ...x, share: (x.amount / total) * 100 })).sort((a, b) => b.amount - a.amount);
      return {
        rows, chart: rows.map((r) => ({ name: r.category, Amount: r.amount })), chartKeys: ['Amount'],
        columns: [{ key: 'category', label: 'Category' }, { key: 'count', label: 'Entries', align: 'right' }, { key: 'amount', label: 'Amount', align: 'right', render: (r) => inr(r.amount) }, { key: 'share', label: 'Share', align: 'right', render: (r) => num(r.share, 1) + '%' }],
      };
    }
    // workorder profitability
    const rows = d.workOrders.filter((w) => inRange(w.date)).map((w) => {
      const billed = d.invoices.filter((i) => (i.workOrderId === w.id || (i.items || []).some((x) => x.workOrderId === w.id)) && i.status !== 'Cancelled').reduce((s, i) => s + (Number(i.valueOfGoods ?? i.taxable) || 0), 0);
      const spent = d.expenses.filter((e) => e.workOrderId === w.id && e.status !== 'Rejected').reduce((s, e) => s + (Number(e.amount) || 0), 0);
      const hours = d.jobLogs.filter((l) => l.workOrderId === w.id).reduce((s, l) => s + (Number(l.hours) || 0), 0);
      return { id: w.id, wo: woLabels[w.id], status: w.status, poValue: Number(w.poValue) || 0, billed, spent, hours, margin: billed - spent };
    });
    return {
      rows, chart: rows.slice(0, 10).map((r) => ({ name: r.wo.split(' · ')[0].split('/').pop(), Billed: r.billed, Expenses: r.spent })), chartKeys: ['Billed', 'Expenses'],
      columns: [
        { key: 'wo', label: 'Work Order' }, { key: 'status', label: 'Status' }, { key: 'poValue', label: 'PO Value', align: 'right', render: (r) => inr(r.poValue) },
        { key: 'billed', label: 'Billed (taxable)', align: 'right', render: (r) => inr(r.billed) }, { key: 'spent', label: 'Direct Expenses', align: 'right', render: (r) => inr(r.spent) },
        { key: 'hours', label: 'Man-hours', align: 'right' }, { key: 'margin', label: 'Gross Margin', align: 'right', render: (r) => <b className={r.margin < 0 ? 'neg' : 'pos'}>{inr(r.margin)}</b> },
      ],
    };
  }, [type, from, to, d]); // eslint-disable-line

  const COLORS = ['#5FC5FF', '#0B2447', '#D68A1F', '#CC1616'];
  const money = ['client', 'expense', 'workorder'].includes(type);

  return (
    <div className="page">
      <PageHeader icon={BarChart3} title="Reports & Analytics" subtitle="Pick a report and period. Export to Excel (CSV) or print." />
      <div className="print-title">{REPORTS[type].label} — {from} to {to}</div>
      <div className="report-tabs no-print">
        {reports.map(([k, r]) => <button key={k} className={k === type ? 'on' : ''} onClick={() => setType(k)}>{r.label}</button>)}
      </div>
      <div className="filterbar no-print">
        <div className="daterange"><span className="muted">From</span><input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /><span className="muted">To</span><input type="date" value={to} onChange={(e) => setTo(e.target.value)} /></div>
        <div className="grow" />
        <ExportMenu getSpec={() => specOf(`${type}-report.csv`, rows, columns.map((c) => ({ label: c.label, value: (r) => (typeof r[c.key] === 'number' ? r[c.key].toFixed(2) : r[c.key]) })))} />
        <button className="btn btn-soft btn-sm" onClick={() => window.print()}><Printer size={15} /> Print</button>
      </div>
      {chart.length > 0 && (
        <section className="card">
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={chart} margin={{ top: 8, right: 8 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--line)" vertical={false} />
              <XAxis dataKey="name" tickLine={false} axisLine={false} tick={{ fill: 'var(--muted)', fontSize: 12 }} />
              <YAxis tickLine={false} axisLine={false} tick={{ fill: 'var(--muted)', fontSize: 12 }} width={60} tickFormatter={(v) => (money ? (v >= 1e5 ? (v / 1e5).toFixed(1) + 'L' : v >= 1e3 ? (v / 1e3).toFixed(0) + 'k' : v) : v)} />
              <Tooltip formatter={(v) => (money ? inr(v) : num(v, 1))} cursor={{ fill: 'var(--hover)' }} contentStyle={{ background: 'var(--card)', border: '1px solid var(--line)', borderRadius: 12 }} />
              <Legend iconType="circle" />
              {chartKeys.map((k, i) => <Bar key={k} dataKey={k} fill={COLORS[i]} radius={[6, 6, 0, 0]} maxBarSize={36} />)}
            </BarChart>
          </ResponsiveContainer>
        </section>
      )}
      <DataTable columns={columns} rows={rows} emptyText="No data for this period" />
    </div>
  );
}
