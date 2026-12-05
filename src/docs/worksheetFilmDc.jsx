/** Worksheet (job allocation against an authorised inward) and Film DC (radiographs delivered to the customer). */
import { ClipboardList, NotebookPen, FileStack, PenLine } from 'lucide-react';
import { byId, rid, n } from './engine/helpers';
import { num } from '../utils/format';
import Badge from '../components/ui/Badge';

export const worksheets = {
  key: 'worksheets', title: 'Worksheet', singular: 'Worksheet', printTitle: 'Worksheet / Job Card', icon: NotebookPen,
  numberField: 'wsNo', numberKey: 'worksheet', numberLabel: 'WS No.', dateField: 'date',
  refs: ['materialInwards', 'clients', 'operators', 'cities'],
  viewSubtitle: (d, { refs }) => `${byId(refs.materialInwards, d.inwardId)?.inwardNo || ''} · ${byId(refs.clients, d.customerId)?.name || ''}`,
  sections: [{ title: 'Worksheet', icon: ClipboardList, fields: [
    { name: 'wsNo', label: 'WS No.', type: 'text', auto: true, placeholder: 'Auto-generated on submit' },
    { name: 'date', label: 'Date', type: 'date', required: true, default: 'today' },
    { name: 'inwardId', label: 'Material Inward', type: 'ref', ref: 'materialInwards', required: true, searchable: true, span: 2,
      filter: (i) => i.authStatus === 'Authorised' || !i.authStatus },
    { name: 'customerId', label: 'Customer', type: 'ref', ref: 'clients', readOnly: true },
    { name: 'process', label: 'Process', type: 'text', readOnly: true },
    { name: 'operators', label: 'Operators', type: 'multiref', ref: 'operators', required: true, span: 2 },
    { name: 'plannedDate', label: 'Planned Testing Date', type: 'date' },
    { name: 'site', label: 'Site', type: 'lookup', master: 'cities' },
    { name: 'status', label: 'Status', type: 'select', options: ['Open', 'In Progress', 'Completed'], default: 'Open', required: true },
  ] }],
  tables: [{
    key: 'items', title: 'Jobs Allotted', allowAdd: false, startRows: 0,
    columns: [
      { key: 'jobDescription', label: 'Job Description', readOnly: true, w: 220 },
      { key: 'totalQty', label: 'Total Qty.', readOnly: true, w: 90 },
      { key: 'requiredQty', label: 'Req. Qty.', readOnly: true, w: 90 },
      { key: 'allotQty', label: 'Allotted Qty.', type: 'number', w: 100 },
      { key: 'remark', label: 'Instruction / Remark', w: 220 },
    ],
  }],
  footer: [{ title: 'Instructions', icon: PenLine, fields: [{ name: 'instructions', label: 'Instructions to Operator', type: 'textarea', span: 4 }] }],
  onChange: (name, value, doc, ctx) => {
    if (name !== 'inwardId' || !value) return null;
    const inw = byId(ctx.refs.materialInwards, value);
    if (!inw) return null;
    return { customerId: inw.customerId, process: inw.process,
      items: (inw.items || []).map((it) => ({ _id: rid(), itemId: it.id, jobDescription: it.jobDescription, totalQty: it.totalQty, requiredQty: it.requiredQty, allotQty: it.requiredQty })) };
  },
  validate: (d) => (!(d.items || []).length ? { _t_items: 'Select an inward to load its jobs.' } : {}),
  signatures: [{ label: 'Prepared By', field: 'createdBy' }, { label: 'Operator', field: 'operatorsText' }, { label: 'Approved By', field: 'approvedBy' }],
  list: {
    columns: [
      { key: 'wsNo', label: 'WS No.', render: (r) => <b>{r.wsNo}</b> },
      { key: 'date', label: 'Date', date: true },
      { key: 'inwardId', label: 'Inward No.', value: (r, { refs }) => byId(refs.materialInwards, r.inwardId)?.inwardNo || '' },
      { key: 'customerId', label: 'Customer', ref: 'clients' },
      { key: 'process', label: 'Process' },
      { key: 'operators', label: 'Operators', value: (r, { refs }) => (r.operators || []).map((o) => byId(refs.operators, o)?.name).filter(Boolean).join(', ') },
      { key: 'plannedDate', label: 'Planned', date: true },
      { key: 'status', label: 'Status', render: (r) => <Badge>{r.status}</Badge> },
    ],
    filters: [{ name: 'status', label: 'Status', options: ['Open', 'In Progress', 'Completed'] }],
  },
};

/** Groups the films of selected RT reports by brand and size. */
function filmRows(reportIds, refs) {
  const out = [];
  reportIds.forEach((id) => {
    const r = byId(refs.rtReports, id);
    if (!r) return;
    const bySize = {};
    (r.details || []).forEach((d) => { const s = d.filmSize || r.filmSize || '—'; bySize[s] = (bySize[s] || 0) + n(d.films); });
    Object.entries(bySize).forEach(([size, films]) => {
      const sq = n(refs.films?.find((f) => f.name === size)?.sqInch);
      out.push({ _id: rid(), reportId: id, reportNo: r.reportNo, reportDate: r.reportDate, filmBrand: r.filmBrand, filmSize: size, films, sqInch: Math.round(films * sq * 100) / 100 });
    });
  });
  return out;
}

export const filmDCs = {
  key: 'filmDCs', title: 'Film DC', singular: 'Film DC', printTitle: 'Delivery Challan — Radiographs', icon: FileStack,
  numberField: 'dcNo', numberKey: 'filmDc', numberLabel: 'DC No.', dateField: 'dcDate',
  refs: ['clients', 'rtReports', 'films', 'filmBrands', 'materialInwards', 'invoices'],
  viewSubtitle: (d, { refs }) => byId(refs.clients, d.customerId)?.name || '',
  sections: [{ title: 'Film Delivery Challan', icon: FileStack, fields: [
    { name: 'dcNo', label: 'DC No.', type: 'text', auto: true, placeholder: 'Auto-generated on submit' },
    { name: 'dcDate', label: 'DC Date', type: 'date', required: true, default: 'today' },
    { name: 'customerId', label: 'Customer', type: 'ref', ref: 'clients', required: true, searchable: true, span: 2 },
    { name: 'reportIds', label: 'RT Reports', type: 'multiref', ref: 'rtReports', required: true, span: 4, filter: (r, d) => !d.customerId || r.customerId === d.customerId },
    { name: 'deliveredBy', label: 'Delivered By', type: 'text' },
    { name: 'receivedBy', label: 'Received By', type: 'text' },
    { name: 'vehicleNo', label: 'Vehicle / Courier', type: 'text' },
    { name: 'remarks', label: 'Remarks', type: 'text' },
  ] }],
  tables: [{
    key: 'items', title: 'Films Delivered', startRows: 0, allowAdd: false,
    columns: [
      { key: 'reportNo', label: 'Report No.', readOnly: true, w: 130 },
      { key: 'reportDate', label: 'Report Date', readOnly: true, w: 110 },
      { key: 'filmBrand', label: 'Film Brand', master: 'filmBrands', w: 140 },
      { key: 'filmSize', label: 'Film Size', master: 'films', w: 130 },
      { key: 'films', label: 'No. of Films', type: 'number', w: 100, req: true },
      { key: 'sqInch', label: 'Sq. Inches', type: 'number', w: 100 },
      { key: 'remark', label: 'Remark', w: 160 },
    ],
    totals: { films: (rows) => num(rows.reduce((s, r) => s + n(r.films), 0)), sqInch: (rows) => num(rows.reduce((s, r) => s + n(r.sqInch), 0), 2) },
  }],
  onChange: (name, value, doc, ctx) => {
    if (name === 'customerId') return { reportIds: [], items: [] };
    if (name === 'reportIds') return { items: filmRows(value || [], ctx.refs) };
    return null;
  },
  compute: (d) => ({ totalFilms: (d.items || []).reduce((s, r) => s + n(r.films), 0), totalSqInch: Math.round((d.items || []).reduce((s, r) => s + n(r.sqInch), 0) * 100) / 100 }),
  signatures: [{ label: 'Prepared By', field: 'createdBy' }, { label: 'Delivered By', field: 'deliveredBy' }, { label: 'Received By', field: 'receivedBy' }],
  list: {
    columns: [
      { key: 'dcNo', label: 'DC No.', render: (r) => <b>{r.dcNo}</b> },
      { key: 'dcDate', label: 'DC Date', date: true },
      { key: 'customerId', label: 'Customer', ref: 'clients' },
      { key: 'reports', label: 'Reports', value: (r) => (r.items || []).map((i) => i.reportNo).filter((v, i, a) => a.indexOf(v) === i).join(', ') },
      { key: 'totalFilms', label: 'Films', align: 'right' },
      { key: 'totalSqInch', label: 'Sq. Inch', align: 'right' },
      { key: 'billed', label: 'Invoice', value: (r, { refs }) => ((refs.invoices || []).find((inv) => (inv.items || []).some((i) => i.dcId === r.id))?.invoiceNo || 'Pending'),
        render: (r, { refs }) => { const inv = (refs.invoices || []).find((x) => (x.items || []).some((i) => i.dcId === r.id)); return <Badge tone={inv ? 'green' : 'amber'}>{inv ? inv.invoiceNo : 'Pending'}</Badge>; } },
    ],
    filters: [{ name: 'customerId', label: 'Customers', options: ({ refs }) => (refs.clients || []).map((c) => ({ value: c.id, label: c.name })) }],
  },
  printExtra: (d) => <p className="doc-note">Total films: <b>{num(d.totalFilms)}</b> · Total area: <b>{num(d.totalSqInch, 2)} sq. inch</b> · Received in good condition.</p>,
};
