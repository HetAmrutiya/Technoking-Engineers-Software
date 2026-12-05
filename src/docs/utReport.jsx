/** UT Report — fields follow the reference "Add UT Report" screen, including the configurable column labels. */
import { Waves, ClipboardList, Settings2, PenLine, Upload } from 'lucide-react';
import { byId, n } from './engine/helpers';
import { headerTop, signOff, signatures, reportOnChange, ulrBeforeSave, pendingQty, REPORT_REFS } from './reportCommon';
import { fmtDate } from '../utils/format';
import Badge from '../components/ui/Badge';

const fromInward = (d) => d.source === 'From Inward';
const eq = (ctx, id) => byId(ctx.refs.utEquipments, id) || {};
const pr = (ctx, id) => byId(ctx.refs.utProbes, id) || {};

/** Detail table shared by UT / MPT / LPT (labels come from the "… Label" fields). */
export function detailTable(key, { utNo = false, findingsProcess }) {
  return {
    key: 'details', title: `${key === 'utReports' ? 'UT' : key === 'mptReports' ? 'MPT' : 'LPT'} Report Detail`, addLabel: 'Add',
    columns: [
      { key: 'chNo', label: 'Ch. No.', w: 100 },
      { key: 'chDate', label: 'Ch. Date', type: 'date', w: 130 },
      { key: 'offerNo', label: 'Offer No.', w: 100 },
      { key: 'offerDate', label: 'Offer Date', type: 'date', w: 130 },
      { key: 'jobDesc', label: 'Job Description', labelFrom: 'jobDescLabel', w: 200, req: true },
      ...(utNo ? [{ key: 'utNo', label: 'UT No.', labelFrom: 'utNoLabel', w: 100 }] : []),
      { key: 'heatNo', label: 'Heat No.', labelFrom: 'heatNoLabel', w: 100 },
      { key: 'jointNo', label: 'Joint No.', w: 90 },
      { key: 'partNo', label: 'Part No.', labelFrom: 'partNoLabel', w: 100 },
      { key: 'pending', label: 'Pending Qty.', w: 90, compute: (r, d, ctx) => pendingQty(r, d, ctx, key), show: fromInward },
      { key: 'qty', label: 'Quantity', labelFrom: 'qtyLabel', type: 'number', w: 90, req: true },
      { key: 'observation', label: 'Observation', master: 'findings', w: 190, req: true, filter: (f) => !f?.process || ['All', findingsProcess].includes(f.process) },
      { key: 'result', label: 'Result', master: 'results', w: 110, req: true, default: 'Ok' },
    ],
    totals: { qty: (rows) => rows.reduce((s, r) => s + n(r.qty), 0) },
  };
}

export const mapInwardItem = (it, inw) => ({ chNo: inw.challanNo, chDate: inw.challanDate, offerNo: inw.offerNo, offerDate: inw.offerDate, jobDesc: it.jobDescription });

export const LABEL_FIELDS = (utNo) => [
  ...(utNo ? [{ name: 'utNoLabel', label: 'UT No. Label', type: 'text', default: 'UT No.', required: true }] : []),
  { name: 'heatNoLabel', label: 'Heat No. Label', type: 'text', default: 'Heat No.', required: true },
  { name: 'qtyLabel', label: 'Qty. Label', type: 'text', default: 'Quantity', required: true },
  { name: 'jobDescLabel', label: 'Job Description Label', type: 'text', default: 'Job Description', required: true },
  { name: 'partNoLabel', label: 'Part No. Label', type: 'text', default: 'Part No.', required: true },
];

export const utReports = {
  key: 'utReports', title: 'UT Report', singular: 'UT Report', printTitle: 'Ultrasonic Examination Report', icon: Waves,
  numberField: 'reportNo', numberKey: 'utReport', numberLabel: 'Report No.', dateField: 'reportDate',
  refs: [...REPORT_REFS, 'utEquipments', 'utProbes'],
  viewSubtitle: (d, { refs }) => `${byId(refs.clients, d.customerId)?.name || ''} · ${d.jobDescription || ''}`,
  sections: [
    { title: 'Report Information', icon: ClipboardList, fields: [
      ...headerTop({ key: 'utReports', process: 'UT', sources: ['From Inward', 'Manual'] }),
      { name: 'jobType', label: 'Job Type', type: 'text' },
      { name: 'surfaceCondition', label: 'Sur. Condition', type: 'text' },
      { name: 'basicCalBlock', label: 'Basic Cali. Block', type: 'text' },
      { name: 'jobDescription', label: 'Job Description', type: 'text', span: 2 },
    ] },
    { title: 'Examination Details', icon: Settings2, fields: [
      { name: 'extentOfExam', label: 'Extent Of Exa.', type: 'text' },
      { name: 'refSensitivity', label: 'Ref. Sensitivity', type: 'text' },
      { name: 'scanSensitivity', label: 'Scanning Sensitivity', type: 'text' },
      { name: 'stageOfExam', label: 'Stage Of Exa.', type: 'text' },
      { name: 'worksheetNo', label: 'Worksheet No.', type: 'text' },
      { name: 'conditionOfSample', label: 'Condition Of Sample', type: 'text' },
      { name: 'surfaceTemp', label: 'Surface Temp.', type: 'text' },
      { name: 'testCarriedOut', label: 'Test Carried Out at', type: 'text' },
      { name: 'material', label: 'Material', type: 'lookup', master: 'materials', required: true, quickAdd: true },
      { name: 'couplant', label: 'Couplant', type: 'text' },
      { name: 'tpi', label: 'TPI Agency / Contractor', type: 'labelled', labelName: 'tpiLabel', defaultLabel: 'TPI Agency / Contractor' },
      { name: 'method', label: 'Method', type: 'text' },
      { name: 'procedureNo', label: 'Procedure No.', type: 'lookup', master: 'procedures', filter: (p) => p.process === 'UT' },
      { name: 'deviations', label: 'Addi. To Deviations', type: 'select', options: ['None', 'Yes — see remark'] },
      { name: 'referenceStandard', label: 'Reference Std.', type: 'lookup', master: 'referenceStandards' },
      { name: 'acceptanceStandard', label: 'Acceptance Std.', type: 'lookup', master: 'acceptanceStandards' },
      ...LABEL_FIELDS(true),
    ] },
  ],
  tables: [
    detailTable('utReports', { utNo: true, findingsProcess: 'UT' }),
    { key: 'equipment', title: 'Equipment', addLabel: 'Add', columns: [
      { key: 'equipmentId', label: 'UT Equipment', ref: 'utEquipments', w: 200, req: true },
      { key: 'make', label: 'Make', compute: (r, d, ctx) => eq(ctx, r.equipmentId).make },
      { key: 'type', label: 'Type', compute: (r, d, ctx) => eq(ctx, r.equipmentId).type },
      { key: 'serialNo', label: 'Serial No.', compute: (r, d, ctx) => eq(ctx, r.equipmentId).serialNo },
      { key: 'caliDue', label: 'Cali Due Date', compute: (r, d, ctx) => fmtDate(eq(ctx, r.equipmentId).caliDueDate) },
    ] },
    { key: 'probes', title: 'Probe', addLabel: 'Add', columns: [
      { key: 'probeId', label: 'Probe', ref: 'utProbes', w: 200, req: true },
      { key: 'probeType', label: 'Type Of Probe', compute: (r, d, ctx) => pr(ctx, r.probeId).probeType },
      { key: 'size', label: 'Size Of Probe', compute: (r, d, ctx) => pr(ctx, r.probeId).size },
      { key: 'angle', label: 'Refraction Angle', compute: (r, d, ctx) => pr(ctx, r.probeId).refractionAngle },
      { key: 'freq', label: 'Frequency', compute: (r, d, ctx) => pr(ctx, r.probeId).frequency },
      { key: 'probeSr', label: 'Probe Sr. No.', compute: (r, d, ctx) => pr(ctx, r.probeId).serialNo },
    ] },
  ],
  footer: [
    { title: 'Uploads', icon: Upload, fields: [{ name: 'uploads', label: 'Uploads', type: 'files' }] },
    { title: 'Sign-off', icon: PenLine, fields: [...signOff, { name: 'remark', label: 'Remark', type: 'textarea', span: 2 }] },
  ],
  onChange: reportOnChange('utReports', mapInwardItem),
  beforeSave: ulrBeforeSave,
  signatures,
  list: reportList(),
};

export function reportList() {
  return {
    columns: [
      { key: 'reportNo', label: 'Report No.', render: (r) => <b>{r.reportNo}</b> },
      { key: 'revNo', label: 'Rev No.', render: (r) => r.revNo || '—' },
      { key: 'reportDate', label: 'Report Date', date: true },
      { key: 'testingDate', label: 'Testing Date', date: true },
      { key: 'source', label: 'Inward Type' },
      { key: 'jobType', label: 'Job Type' },
      { key: 'customerId', label: 'Customer', ref: 'clients' },
      { key: 'jobDescription', label: 'Job Description' },
      { key: 'result', label: 'Result', value: (r) => [...new Set((r.details || []).map((x) => x.result).filter(Boolean))].join(', '),
        render: (r) => [...new Set((r.details || []).map((x) => x.result).filter(Boolean))].map((x) => <Badge key={x}>{x}</Badge>) },
    ],
    filters: [{ name: 'customerId', label: 'Customers', options: ({ refs }) => (refs.clients || []).map((c) => ({ value: c.id, label: c.name })) }],
    searchExtra: (r) => (r.details || []).map((x) => `${x.jobDesc} ${x.heatNo} ${x.partNo}`).join(' '),
  };
}
