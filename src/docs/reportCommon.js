/** Building blocks shared by RT / UT / MPT / LPT reports. */
import { api, getWorkingFY } from '../services/db';
import { rid, byId, n } from './engine/helpers';

export const REPORT_REFS = ['clients', 'materialInwards', 'worksheets', 'operators', 'cities', 'procedures', 'referenceStandards',
  'acceptanceStandards', 'materials', 'findings', 'results', 'sensitivities', 'settings'];

/** Inwards that can be reported: authorised, of the selected customer, for this process. */
export const inwardFilter = (process) => (inw, doc) => (inw.authStatus === 'Authorised' || !inw.authStatus)
  && (!doc.customerId || inw.customerId === doc.customerId) && (!process || inw.process === process);

/** Quantity of an inward item not yet covered by other reports of the same type. */
export function pendingQty(row, doc, ctx, key) {
  if (!doc.inwardId || !row.itemId) return '';
  const inw = byId(ctx.refs.materialInwards, doc.inwardId);
  const item = (inw?.items || []).find((i) => i.id === row.itemId);
  if (!item) return '';
  const base = n(item.requiredQty) || n(item.totalQty);
  const done = (ctx.refs[key] || []).filter((d) => d.inwardId === doc.inwardId && d.id !== doc.id && d.reportType !== 'Rev.')
    .flatMap((d) => d.details || []).filter((r) => r.itemId === row.itemId).reduce((s, r) => s + n(r.qty), 0);
  return Math.max(0, base - done);
}

export function headerTop({ key, process, sources, numberLabel = 'Report No.' }) {
  return [
    { name: 'reportType', label: 'Report', type: 'radio', options: ['Regular', 'Rev.'], default: 'Regular' },
    { name: 'source', label: 'Type', type: 'radio', options: sources, default: sources[sources.length - 1] === 'Manual' ? 'From Inward' : sources[1] },
    { name: 'revOf', label: 'Revision of Report', type: 'ref', ref: key, searchable: true, show: (d) => d.reportType === 'Rev.', required: true, span: 2,
      filter: (r) => r.reportType !== 'Rev.' },
    { name: 'reportNo', label: numberLabel, type: 'text', auto: true, placeholder: 'Auto-generated on submit' },
    { name: 'reportDate', label: 'Report Date', type: 'date', required: true, default: 'today' },
    { name: 'customerId', label: 'Customer', type: 'ref', ref: 'clients', required: true, searchable: true, quickAdd: true },
    { name: 'inwardId', label: 'Material Inward', type: 'ref', ref: 'materialInwards', searchable: true, show: (d) => d.source === 'From Inward', required: true,
      filter: inwardFilter(process) },
    { name: 'copyFrom', label: 'Copy Report Detail', type: 'copyFrom', customerField: 'customerId', describe: 'jobDescription',
      copy: (src) => copyTechnical(src) },
    { name: 'customersClient', label: "Customer's Client", type: 'text' },
    { name: 'testingDate', label: 'Date Of Testing', type: 'date', required: true, default: 'today' },
    { name: 'receiptDate', label: 'Date Of Receipt', type: 'date' },
    { name: 'worksheetId', label: 'WS No. & Date', type: 'ref', ref: 'worksheets', filter: (w, d) => !d.inwardId || w.inwardId === d.inwardId },
  ];
}

const IDENTITY = ['id', 'reportNo', 'reportSerial', 'revNo', 'revOf', 'reportType', 'reportDate', 'testingDate', 'createdAt', 'updatedAt', 'createdBy',
  'updatedBy', 'ulrNo', 'fy', 'inwardId', 'worksheetId', 'details', 'uploads'];
/** Copies technical settings from an earlier report (not its number, dates, inward or results). */
export function copyTechnical(src) {
  const out = {};
  Object.entries(src).forEach(([k, v]) => { if (!IDENTITY.includes(k)) out[k] = v; });
  ['equipment', 'probes'].forEach((t) => { if (src[t]) out[t] = src[t].map((r) => ({ ...r, _id: rid() })); });
  return out;
}

export const signOff = [
  { name: 'ulr', label: 'ULR', type: 'select', options: ['Not Applicable', 'Full (F)', 'Partial (P)'], default: 'Not Applicable' },
  { name: 'ulrNo', label: 'ULR No.', type: 'text', placeholder: 'Generated on submit (NABL)', show: (d) => d.ulr && d.ulr !== 'Not Applicable' },
  { name: 'testedBy', label: 'Tested By', type: 'ref', ref: 'operators', required: true, quickAdd: true },
  { name: 'signedBy', label: 'Signature', type: 'ref', ref: 'operators', required: true },
  { name: 'reviewedBy', label: 'Reviewed By', type: 'text' },
  { name: 'witnessBy', label: 'Witness By', type: 'text' },
];

export const signatures = [
  { label: 'Tested By', field: 'testedBy', operator: true },
  { label: 'Reviewed By', field: 'reviewedBy' },
  { label: 'Witness By', field: 'witnessBy' },
  { label: 'Authorised Signature', field: 'signedBy', operator: true },
];

/** Shared onChange: revision copies, inward prefill and worksheet link. `mapItem` turns an inward item into a detail row. */
export function reportOnChange(key, mapItem, extraFromInward) {
  return (name, value, doc, ctx) => {
    if (name === 'revOf' && value) {
      const src = byId(ctx.docs, value);
      if (!src) return null;
      const revs = ctx.docs.filter((d) => d.revOf === value || d.id === value).map((d) => n(d.revNo));
      return { ...src, id: undefined, reportType: 'Rev.', revOf: value, reportNo: src.reportNo, revNo: Math.max(0, ...revs) + 1, reportDate: doc.reportDate, ulrNo: src.ulrNo };
    }
    if (name === 'reportType' && value === 'Regular') return { revOf: '', revNo: '', reportNo: '' };
    if (name === 'customerId') return { inwardId: '', worksheetId: '' };
    if (name === 'inwardId' && value) {
      const inw = byId(ctx.refs.materialInwards, value);
      if (!inw) return null;
      const temp = { ...doc, inwardId: value };
      const details = (inw.items || []).map((it) => ({ _id: rid(), itemId: it.id, ...mapItem(it, inw) }))
        .map((r) => ({ ...r, qty: r.qty ?? pendingQty(r, temp, ctx, key) }));
      const ws = (ctx.refs.worksheets || []).find((w) => w.inwardId === value);
      return {
        customerId: inw.customerId, receiptDate: inw.date, jobType: inw.type, details: details.length ? details : doc.details,
        worksheetId: ws?.id || doc.worksheetId, jobDescription: doc.jobDescription || (inw.items || []).map((i) => i.jobDescription).join(', ').slice(0, 120),
        acceptanceStandard: doc.acceptanceStandard || inw.items?.[0]?.acceptanceStd || '', referenceStandard: doc.referenceStandard || inw.items?.[0]?.referenceStd || '',
        material: doc.material || inw.items?.[0]?.material || '', ...(extraFromInward?.(inw) || {}),
      };
    }
    return null;
  };
}

/** Generates the NABL ULR (TC number + year + location + running number + F/P) when ULR is applicable. */
export async function ulrBeforeSave(data) {
  if (!data.ulr || data.ulr === 'Not Applicable' || data.ulrNo) return {};
  const s = (await api.get('settings', 'company')) || {};
  const seq = await api.nextNumber(`ulr_${getWorkingFY()}`);
  const yy = getWorkingFY().slice(2, 4);
  return { ulrNo: `${s.nablTc || 'TC0000'}${yy}${s.ulrLocation || '0'}${String(seq).padStart(8, '0')}${data.ulr.includes('(P)') ? 'P' : 'F'}` };
}

/** Revisions keep the original report number; new reports get the next number. */
export const reportNumberOverride = (data) => data.reportType === 'Rev.' && data.reportNo;
