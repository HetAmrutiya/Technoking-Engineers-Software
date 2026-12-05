import { specOf } from '../utils/exporter';
import ExportMenu from '../components/ui/ExportMenu';
import { useMemo, useState } from 'react';
import { FileSpreadsheet, Download, Printer } from 'lucide-react';
import { useCollections } from '../hooks/useCollection';
import { labelMap } from '../modules/labels';
import { fmtDate, inr, num, daysUntil, downloadCSV, today } from '../utils/format';
import { balanceOf } from '../utils/inward';
import PageHeader from '../components/ui/PageHeader';
import DataTable from '../components/ui/DataTable';
import Badge from '../components/ui/Badge';

const fyStart = () => { const d = new Date(); const y = d.getMonth() >= 3 ? d.getFullYear() : d.getFullYear() - 1; return `${y}-04-01`; };

const REGISTERS = {
  inward: 'Material Inward Register',
  inwardDetail: 'Inward Item-wise Register',
  pending: 'Pending Material (balance at lab)',
  outward: 'Material Outward Register',
  customer: 'Customer-wise Summary',
  reports: 'Inspection Report Register',
  film: 'Film Consumption Register',
  calibration: 'Calibration Due Register',
  instrument: 'Instrument Issue Register',
};

/** Ready-made MIS registers with date / customer filters, CSV export and print. */
export default function Registers() {
  const d = useCollections(['materialInwards', 'materialOutwards', 'inspectionReports', 'clients', 'filmIssues', 'filmTypes', 'employees', 'equipment', 'calibrations', 'instrumentMovements']);
  const [type, setType] = useState('inward');
  const [from, setFrom] = useState(fyStart());
  const [to, setTo] = useState(today());
  const [customer, setCustomer] = useState('');
  const inRange = (x) => (!from || (x || '') >= from) && (!to || (x || '') <= to);
  const emp = labelMap('employees', d.employees);
  const films = labelMap('filmTypes', d.filmTypes);
  const inst = labelMap('equipment', d.equipment);
  const cust = labelMap('clients', d.clients);
  const inwNo = Object.fromEntries(d.materialInwards.map((r) => [r.id, r.inwardNo]));
  const byCust = (r, key = 'customerId') => !customer || r[key] === customer;

  const { rows, columns, usesDate = true, usesCustomer = true } = useMemo(() => {
    const T = (key, label, extra = {}) => ({ key, label, ...extra });
    const D = (key, label) => T(key, label, { render: (r) => fmtDate(r[key]) });
    const N = (key, label, dec = 2) => T(key, label, { align: 'right', render: (r) => num(r[key], dec) });
    switch (type) {
      case 'inward': return {
        rows: d.materialInwards.filter((r) => inRange(r.date) && byCust(r)),
        columns: [T('inwardNo', 'Inward No.'), D('date', 'Date'), T('customerName', 'Customer'), T('type', 'Type'), T('process', 'Process'), T('challanNo', 'Challan No.'),
          N('totalQty', 'Total Qty'), N('requiredQty', 'Req. Qty'), T('areaToBeCovered', 'Area to be Covered'), D('deliveryDate', 'Delivery'), T('dispatchStatus', 'Dispatch', { render: (r) => <Badge>{r.dispatchStatus === 'Dispatched' ? 'Completed' : r.dispatchStatus || 'Pending'}</Badge> })],
      };
      case 'inwardDetail': return {
        rows: d.materialInwards.filter((r) => inRange(r.date) && byCust(r)).flatMap((r) => (r.items || []).map((it) => ({ ...it, id: r.id + it.id, inwardNo: r.inwardNo, date: r.date, customerName: r.customerName, process: r.process, balance: balanceOf(it) }))),
        columns: [T('inwardNo', 'Inward No.'), D('date', 'Date'), T('customerName', 'Customer'), T('process', 'Process'), T('jobDescription', 'Job Description'), T('infoType', 'Info. Type'),
          T('material', 'Material'), N('thickness', 'Thk'), N('totalQty', 'Total'), N('requiredQty', 'Required'), T('scope', 'Scope'), T('acceptanceStd', 'Acceptance'), N('dispatchedQty', 'Dispatched'), N('balance', 'Balance')],
      };
      case 'pending': return {
        rows: d.materialInwards.filter((r) => byCust(r) && r.dispatchStatus !== 'Dispatched').flatMap((r) => (r.items || []).filter((it) => balanceOf(it) > 0)
          .map((it) => ({ ...it, id: r.id + it.id, inwardNo: r.inwardNo, date: r.date, customerName: r.customerName, process: r.process, deliveryDate: r.deliveryDate, balance: balanceOf(it), workStatus: r.workStatus }))),
        usesDate: false,
        columns: [T('inwardNo', 'Inward No.'), D('date', 'Inward Date'), T('customerName', 'Customer'), T('process', 'Process'), T('jobDescription', 'Job Description'), N('totalQty', 'Total'),
          N('dispatchedQty', 'Dispatched'), N('balance', 'Balance at Lab'), T('workStatus', 'Status', { render: (r) => <Badge>{r.workStatus || 'Received'}</Badge> }),
          T('deliveryDate', 'Delivery', { render: (r) => { const n = daysUntil(r.deliveryDate); return <span className="cell-stack">{fmtDate(r.deliveryDate)}{n != null && n < 0 && <Badge tone="red">Late {-n}d</Badge>}</span>; } })],
      };
      case 'outward': return {
        rows: d.materialOutwards.filter((r) => inRange(r.date) && byCust(r)).flatMap((r) => (r.items || []).map((i) => ({ ...i, id: r.id + i.itemId, outwardNo: r.outwardNo, date: r.date, customerName: r.customerName, inwardNo: r.inwardNo, dcNo: r.dcNo, vehicleNo: r.vehicleNo, status: r.status }))),
        columns: [T('outwardNo', 'Outward No.'), D('date', 'Date'), T('customerName', 'Customer'), T('inwardNo', 'Inward No.'), T('dcNo', 'DC No.'), T('jobDescription', 'Job Description'), N('dispatchQty', 'Qty'), T('vehicleNo', 'Vehicle'), T('status', 'Status')],
      };
      case 'customer': {
        const m = {};
        d.materialInwards.filter((r) => inRange(r.date)).forEach((r) => {
          const x = m[r.customerId] ||= { id: r.customerId, name: r.customerName || cust[r.customerId], inwards: 0, total: 0, required: 0, charges: 0, dispatched: 0, open: 0 };
          x.inwards += 1; x.total += Number(r.totalQty) || 0; x.required += Number(r.requiredQty) || 0; x.charges += Number(r.estimatedCharges) || 0;
          x.dispatched += Number(r.dispatchedTotal) || 0; if (r.dispatchStatus !== 'Dispatched') x.open += 1;
        });
        return { rows: Object.values(m).sort((a, b) => b.inwards - a.inwards), usesCustomer: false,
          columns: [T('name', 'Customer'), N('inwards', 'Inwards', 0), N('open', 'Open', 0), N('total', 'Total Qty'), N('required', 'Required Qty'), N('dispatched', 'Dispatched'), T('charges', 'Est. Charges', { align: 'right', render: (r) => inr(r.charges) })] };
      }
      case 'reports': return {
        rows: d.inspectionReports.filter((r) => inRange(r.date) && byCust(r, 'clientId')).map((r) => ({ ...r, customer: cust[r.clientId], inwardNo: inwNo[r.inwardId] || '—' })),
        columns: [T('reportNo', 'Report No.'), D('date', 'Date'), T('customer', 'Customer'), T('inwardNo', 'Inward No.'), T('method', 'Process'), T('component', 'Component'),
          N('jointsTested', 'Tested', 0), N('accepted', 'Acc.', 0), N('rejected', 'Rej.', 0), T('result', 'Result', { render: (r) => <Badge>{r.result}</Badge> }), T('status', 'Status', { render: (r) => <Badge>{r.status}</Badge> })],
      };
      case 'film': return {
        rows: d.filmIssues.filter((r) => inRange(r.date)).map((r) => ({ ...r, film: films[r.filmTypeId], to: emp[r.issuedTo], inwardNo: inwNo[r.inwardId] || '—', net: (Number(r.qtyIssued) || 0) - (Number(r.qtyReturned) || 0) })),
        usesCustomer: false,
        columns: [T('issueNo', 'Issue No.'), D('date', 'Date'), T('film', 'Film'), T('to', 'Issued To'), T('inwardNo', 'Inward No.'), T('site', 'Site'),
          N('qtyIssued', 'Issued', 0), N('qtyUsed', 'Exposed', 0), N('qtyWasted', 'Rejected', 0), N('qtyReturned', 'Returned', 0), N('net', 'Net Consumed', 0)],
      };
      case 'calibration': return {
        rows: d.equipment.filter((e) => e.status !== 'Retired').map((e) => ({ ...e, days: daysUntil(e.calibrationDue) })).sort((a, b) => (a.days ?? 9e9) - (b.days ?? 9e9)),
        usesDate: false, usesCustomer: false,
        columns: [T('assetCode', 'Asset Code'), T('name', 'Instrument'), T('type', 'Type'), T('serialNo', 'Serial No.'), D('calibrationDate', 'Last Calibration'), D('calibrationDue', 'Due Date'),
          T('days', 'Days Left', { align: 'right', render: (r) => (r.days == null ? '—' : <Badge tone={r.days < 0 ? 'red' : r.days <= 30 ? 'amber' : 'green'}>{r.days < 0 ? `Overdue ${-r.days}` : r.days}</Badge>) }), T('calibratedBy', 'Agency')],
      };
      default: return {
        rows: d.instrumentMovements.filter((r) => inRange(r.issueDate)).map((r) => ({ ...r, inst: inst[r.instrumentId], to: emp[r.issuedTo] })),
        usesCustomer: false,
        columns: [T('movementNo', 'Gate Pass'), T('inst', 'Instrument'), T('to', 'Issued To'), T('site', 'Site'), D('issueDate', 'Issued'), D('expectedReturn', 'Expected'), D('returnDate', 'Returned'), T('status', 'Status', { render: (r) => <Badge>{r.status}</Badge> })],
      };
    }
  }, [type, from, to, customer, d]); // eslint-disable-line

  return (
    <div className="page">
      <PageHeader icon={FileSpreadsheet} title="Registers & MIS" subtitle="Choose a register, set filters, then export or print" />
      <div className="print-title">{REGISTERS[type]} {usesDate ? `— ${fmtDate(from)} to ${fmtDate(to)}` : ''}</div>
      <div className="report-tabs no-print">{Object.entries(REGISTERS).map(([k, v]) => <button key={k} className={k === type ? 'on' : ''} onClick={() => setType(k)}>{v}</button>)}</div>
      <div className="filterbar no-print">
        {usesDate && <div className="daterange"><span className="muted">From</span><input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /><span className="muted">To</span><input type="date" value={to} onChange={(e) => setTo(e.target.value)} /></div>}
        {usesCustomer && <select value={customer} onChange={(e) => setCustomer(e.target.value)} className={customer ? 'on' : ''}><option value="">All Customers</option>{d.clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>}
        <span className="muted">{rows.length} rows</span>
        <div className="grow" />
        <ExportMenu getSpec={() => specOf(`${type}-register.csv`, rows, columns.map((c) => ({ label: c.label, value: (r) => r[c.key] })))} />
        <button className="btn btn-soft btn-sm" onClick={() => window.print()}><Printer size={15} /> Print</button>
      </div>
      <DataTable key={type} columns={columns} rows={rows} emptyText="No records for these filters" pageSizes={[25, 50, 100, 500]} />
    </div>
  );
}
