/** Film and Instrument module definitions (generic CRUD screens) and their stock / status side-effects. */
import { PackagePlus, PackageMinus, BadgeCheck, ArrowLeftRight } from 'lucide-react';
import { api } from '../services/db';
import { daysUntil, num } from '../utils/format';
import Badge from '../components/ui/Badge';

const ALL = ['admin', 'manager', 'accounts', 'employee'];
const OPS = ['admin', 'manager'];

const dueBadge = (d) => {
  const n = daysUntil(d);
  if (n == null) return null;
  if (n < 0) return <Badge tone="red">Overdue {-n}d</Badge>;
  if (n <= 30) return <Badge tone="amber">Due in {n}d</Badge>;
  return null;
};

/**
 * Film stock movements, keyed by Film Brand + Film Size (the same lists used on RT reports).
 * Consumption is taken automatically from RT reports (Total No. of Films per size).
 */
export function filmMovements(refs) {
  const ev = [];
  (refs.filmInwards || []).forEach((r) => ev.push({ date: r.date, brand: r.filmBrand, size: r.filmSize, ref: r.entryNo, type: 'Inward', detail: `Batch ${r.batchNo || '—'}`, inQty: Number(r.qty) || 0, outQty: 0, id: 'i' + r.id }));
  (refs.filmIssues || []).forEach((r) => {
    const q = Number(r.qty) || 0;
    const inward = ['Returned', 'Opening Stock', 'Physical Count (+)'].includes(r.adjustType);
    ev.push({ date: r.date, brand: r.filmBrand, size: r.filmSize, ref: r.issueNo, type: r.adjustType, detail: r.remarks || '', inQty: inward ? q : 0, outQty: inward ? 0 : q, id: 'a' + r.id });
  });
  (refs.rtReports || []).filter((r) => r.reportType !== 'Rev.').forEach((r) => (r.details || []).forEach((d, i) => {
    const q = Number(d.films) || 0;
    if (q) ev.push({ date: r.reportDate, brand: r.filmBrand, size: d.filmSize || r.filmSize, ref: r.reportNo, type: 'RT Report', detail: d.identification || '', inQty: 0, outQty: q, id: 'r' + r.id + i });
  }));
  return ev.sort((x, y) => String(x.date).localeCompare(String(y.date)));
}

export async function filmBalance(brand, size, excludeId) {
  const refs = Object.fromEntries(await Promise.all(['filmInwards', 'filmIssues', 'rtReports'].map(async (c) => [c, await api.list(c)])));
  refs.filmIssues = refs.filmIssues.filter((r) => r.id !== excludeId);
  return filmMovements(refs).filter((e) => e.brand === brand && e.size === size).reduce((s, e) => s + e.inQty - e.outQty, 0);
}

export const FILM_INSTRUMENT = {
  /* ------------------------------- Film ------------------------------- */
  filmInwards: {
    title: 'Film Inward', singular: 'Film Inward', icon: PackagePlus, group: 'Film',
    access: { view: ALL, edit: OPS }, numberField: 'entryNo', numberPrefix: 'FIN', numberKey: 'filmInward',
    fields: [
      { name: 'entryNo', label: 'Entry No.', type: 'text', auto: true },
      { name: 'date', label: 'Receipt Date', type: 'date', required: true, default: 'today' },
      { name: 'supplierId', label: 'Supplier', type: 'ref', ref: 'suppliers', required: true },
      { name: 'invoiceNo', label: 'Supplier Invoice / DC No.', type: 'text' },
      { name: 'filmBrand', label: 'Film Brand', type: 'lookup', master: 'filmBrands', required: true },
      { name: 'filmSize', label: 'Film Size', type: 'lookup', master: 'films', required: true },
      { name: 'batchNo', label: 'Batch / Emulsion No.', type: 'text', required: true },
      { name: 'expiryDate', label: 'Expiry Date', type: 'date', required: true },
      { name: 'boxes', label: 'No. of Boxes', type: 'number', min: 0 },
      { name: 'filmsPerBox', label: 'Films per Box', type: 'number', default: 100 },
      { name: 'qty', label: 'Total Films', type: 'number', help: 'Leave blank to calculate boxes × films per box' },
      { name: 'rate', label: 'Rate per Film (₹)', type: 'currency' },
      { name: 'invoiceFile', label: 'Invoice / DC Copy', type: 'file' },
      { name: 'remarks', label: 'Remarks', type: 'textarea', span: 2 },
    ],
    columns: ['entryNo', 'date', 'supplierId', 'filmBrand', 'filmSize', 'batchNo', 'qty', 'expiryDate'],
    filters: ['filmBrand', 'filmSize', 'supplierId'], dateField: 'date', totals: ['qty'],
    renderers: { expiryDate: (v) => <span className="cell-stack">{v || '—'}{dueBadge(v)}</span> },
    beforeSave: async (data) => {
      if (!data.qty && data.boxes) data.qty = Number(data.boxes) * (Number(data.filmsPerBox) || 0);
      if (!(Number(data.qty) > 0)) throw new Error('Total films must be greater than zero.');
      return data;
    },
  },

  filmIssues: {
    title: 'Film Issue / Adjustment', singular: 'Film Adjustment', icon: PackageMinus, group: 'Film',
    access: { view: ALL, edit: OPS }, numberField: 'issueNo', numberPrefix: 'FIS', numberKey: 'filmIssue',
    fields: [
      { name: 'issueNo', label: 'Entry No.', type: 'text', auto: true },
      { name: 'date', label: 'Date', type: 'date', required: true, default: 'today' },
      { name: 'adjustType', label: 'Type', type: 'select', required: true, default: 'Issue to Site',
        options: ['Issue to Site', 'Damaged / Fogged', 'Returned', 'Opening Stock', 'Physical Count (+)', 'Physical Count (−)'] },
      { name: 'filmBrand', label: 'Film Brand', type: 'lookup', master: 'filmBrands', required: true },
      { name: 'filmSize', label: 'Film Size', type: 'lookup', master: 'films', required: true },
      { name: 'qty', label: 'No. of Films', type: 'number', required: true, min: 1 },
      { name: 'issuedTo', label: 'Issued To / By', type: 'ref', ref: 'operators' },
      { name: 'remarks', label: 'Remarks', type: 'textarea', span: 2 },
    ],
    columns: ['issueNo', 'date', 'adjustType', 'filmBrand', 'filmSize', 'qty', 'issuedTo'],
    filters: ['adjustType', 'filmBrand', 'filmSize'], dateField: 'date', totals: ['qty'],
    beforeSave: async (data, { prev }) => {
      const out = ['Issue to Site', 'Damaged / Fogged', 'Physical Count (−)'].includes(data.adjustType);
      if (out) {
        const bal = await filmBalance(data.filmBrand, data.filmSize, prev?.id);
        if (Number(data.qty) > bal) throw new Error(`Only ${num(bal)} films of ${data.filmBrand} ${data.filmSize} are in stock.`);
      }
      return data;
    },
  },

  /* ----------------------------- Instrument ----------------------------- */
  calibrations: {
    title: 'Calibration Records', singular: 'Calibration', icon: BadgeCheck, group: 'Instrument', more: true,
    access: { view: ALL, edit: OPS },
    fields: [
      { name: 'instrumentId', label: 'Instrument', type: 'ref', ref: 'equipment', required: true },
      { name: 'calibrationDate', label: 'Calibration Date', type: 'date', required: true, default: 'today' },
      { name: 'dueDate', label: 'Next Due Date', type: 'date', required: true },
      { name: 'agency', label: 'Calibration Agency / Lab', type: 'text', required: true },
      { name: 'certificateNo', label: 'Certificate No.', type: 'text', required: true },
      { name: 'type', label: 'Type', type: 'select', options: ['External (NABL)', 'In-house Verification', 'After Repair', 'Initial'], default: 'External (NABL)' },
      { name: 'result', label: 'Result', type: 'select', options: ['Pass', 'Pass after Adjustment', 'Fail'], required: true, default: 'Pass' },
      { name: 'certificate', label: 'Certificate (PDF)', type: 'file', span: 2 },
      { name: 'remarks', label: 'Remarks', type: 'textarea', span: 2 },
    ],
    columns: ['instrumentId', 'calibrationDate', 'dueDate', 'agency', 'certificateNo', 'result'],
    filters: ['instrumentId', 'result'], dateField: 'calibrationDate',
    renderers: { dueDate: (v) => <span className="cell-stack">{v || '—'}{dueBadge(v)}</span> },
    /** The latest calibration updates the instrument master (dates, certificate and status). */
    afterSave: async (row) => {
      const all = (await api.list('calibrations')).filter((c) => c.instrumentId === row.instrumentId)
        .sort((a, b) => String(b.calibrationDate).localeCompare(String(a.calibrationDate)));
      const latest = all[0];
      const inst = await api.get('equipment', row.instrumentId);
      if (!latest || !inst) return null;
      const patch = { calibrationDate: latest.calibrationDate, calibrationDue: latest.dueDate, calibratedBy: latest.agency };
      if (latest.certificate) patch.certificate = latest.certificate;
      if (latest.result === 'Fail') patch.status = 'Under Repair';
      else if (inst.status === 'Calibration Due' || inst.status === 'Under Repair') patch.status = 'Available';
      await api.update('equipment', inst.id, patch);
      return `Calibration saved — ${inst.name} now due ${latest.dueDate}.`;
    },
  },

  instrumentMovements: {
    title: 'Instrument Issue / Return', singular: 'Instrument Movement', icon: ArrowLeftRight, group: 'Instrument', more: true,
    access: { view: ALL, edit: OPS }, numberField: 'movementNo', numberPrefix: 'IIR', numberKey: 'instrumentIssue',
    fields: [
      { name: 'movementNo', label: 'Gate Pass No.', type: 'text', auto: true },
      { name: 'instrumentId', label: 'Instrument', type: 'ref', ref: 'equipment', required: true },
      { name: 'issueDate', label: 'Issue Date', type: 'date', required: true, default: 'today' },
      { name: 'issuedTo', label: 'Issued To', type: 'ref', ref: 'operators', required: true },
      { name: 'inwardId', label: 'Against Material Inward', type: 'ref', ref: 'materialInwards' },
      { name: 'workOrderId', label: 'Job Work', type: 'ref', ref: 'workOrders' },
      { name: 'site', label: 'Site / Location', type: 'text' },
      { name: 'expectedReturn', label: 'Expected Return', type: 'date' },
      { name: 'returnDate', label: 'Actual Return Date', type: 'date' },
      { name: 'condition', label: 'Condition on Return', type: 'select', options: ['Good', 'Needs Service', 'Damaged'] },
      { name: 'status', label: 'Status', type: 'select', options: ['Issued', 'Returned'], default: 'Issued', required: true },
      { name: 'remarks', label: 'Remarks', type: 'textarea', span: 2 },
    ],
    columns: ['movementNo', 'instrumentId', 'issuedTo', 'issueDate', 'expectedReturn', 'returnDate', 'status'],
    filters: ['instrumentId', 'issuedTo', 'status'], dateField: 'issueDate',
    renderers: { expectedReturn: (v, r) => <span className="cell-stack">{v || '—'}{r.status === 'Issued' && dueBadge(v)}</span> },
    beforeSave: async (data, { prev }) => {
      if (data.status === 'Returned' && !data.returnDate) throw new Error('Enter the actual return date.');
      if (data.status === 'Issued') {
        const open = (await api.list('instrumentMovements'))
          .find((m) => m.instrumentId === data.instrumentId && m.status === 'Issued' && m.id !== prev?.id);
        if (open) throw new Error(`This instrument is already issued (gate pass ${open.movementNo}). Return it first.`);
      }
      return data;
    },
    afterSave: async (row) => {
      const issued = row.status === 'Issued';
      const patch = issued ? { status: 'In Use', assignedTo: row.issuedTo }
        : { status: row.condition === 'Good' || !row.condition ? 'Available' : 'Under Repair', assignedTo: '' };
      await api.update('equipment', row.instrumentId, patch);
      return issued ? 'Instrument issued — status set to In Use.' : 'Instrument returned.';
    },
  },
};

function DESC() { return { name: 'description', label: 'Description', type: 'textarea', span: 2 }; }
