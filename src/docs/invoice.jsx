/** Invoice — fields follow the reference "Add Invoice" screen (Regular / Proforma / Regular from Proforma, DC-based detail). */
import { Receipt, ClipboardList, Calculator, Inbox } from 'lucide-react';
import { byId, byName, rid, n } from './engine/helpers';
import { inr, amountInWords, fmtDate } from '../utils/format';
import Badge from '../components/ui/Badge';

const r2 = (v) => Math.round(v * 100) / 100;

/** DCs of the customer not yet billed on any regular invoice. */
export function pendingDCs(doc, ctx) {
  const cust = doc.dcCustomerId;
  if (!cust) return [];
  const billed = new Set((ctx.refs.invoices || []).filter((i) => i.id !== ctx.id && i.docType !== 'Proforma Invoice').flatMap((i) => (i.items || []).map((x) => x.dcId)));
  const inRows = new Set((doc.items || []).map((x) => x.dcId));
  const film = (ctx.refs.filmDCs || []).filter((d) => d.customerId === cust && !billed.has(d.id) && !inRows.has(d.id)).flatMap((d) => (d.items || []).map((it) => ({
    _id: rid(), dcId: d.id, dcType: 'Film', dcNo: d.dcNo, dcDate: d.dcDate, reportNo: it.reportNo, filmBrand: it.filmBrand,
    description: `Radiography — ${it.filmSize}`, qty: it.films, unit: 'Film', rate: '',
  })));
  const mat = (ctx.refs.materialOutwards || []).filter((d) => d.customerId === cust && d.status !== 'Cancelled' && !billed.has(d.id) && !inRows.has(d.id)).flatMap((d) => {
    const inw = byId(ctx.refs.materialInwards, d.inwardId);
    return (d.items || []).map((it) => {
      const src = (inw?.items || []).find((x) => x.id === it.itemId);
      return { _id: rid(), dcId: d.id, dcType: 'Material', dcNo: d.outwardNo, dcDate: d.date, reportNo: inw?.inwardNo || '', filmBrand: '',
        description: `${inw?.process || ''} — ${it.jobDescription}`, qty: it.dispatchQty, unit: 'Nos', rate: src?.charges || '' };
    });
  });
  return [...film, ...mat];
}

/** Defaults taken from the Bill To customer: GSTIN, intra/inter-state tax type and due date from the credit period. */
function billToPatch(value, doc, ctx) {
  const c = byId(ctx.refs.clients, value);
  const s = (ctx.refs.settings || []).find((x) => x.id === 'company') || {};
  const intra = !c?.state || !s.state || c.state === s.state;
  const tax = (ctx.refs.gstConfigs || []).find((g) => (intra ? n(g.cgst) > 0 : n(g.igst) > 0));
  const due = new Date(doc.billDate || Date.now()); due.setDate(due.getDate() + (n(c?.creditDays) || 30));
  return { gstin: c?.gstin || '', taxType: doc.taxType || tax?.name || '', dueDate: due.toISOString().slice(0, 10) };
}

export const invoices = {
  key: 'invoices', title: 'Invoice', singular: 'Invoice', icon: Receipt, printTitle: 'Tax Invoice',
  numberField: 'invoiceNo', numberKey: 'invoice', numberLabel: 'Bill No.', dateField: 'billDate',
  numberKeyOf: (d) => (d.docType === 'Proforma Invoice' ? 'proforma' : 'invoice'),
  refs: ['clients', 'gstConfigs', 'sacCodes', 'banks', 'operators', 'filmDCs', 'materialOutwards', 'materialInwards', 'payments', 'settings', 'states'],
  viewSubtitle: (d, { refs }) => `${d.docType} · ${byId(refs.clients, d.billToId)?.name || ''} · ${inr(d.grandTotal)}`,
  sections: [
    { title: 'Invoice Information', icon: ClipboardList, fields: [
      { name: 'docType', label: 'Invoice Type', type: 'radio', options: ['Regular Invoice', 'Proforma Invoice', 'Regular (From Proforma)'], default: 'Regular Invoice', span: 2 },
      { name: 'jobType', label: 'Job Type', type: 'radio', options: ['Casting', 'Fabrication'], default: 'Casting' },
      { name: 'proformaId', label: 'Proforma Invoice', type: 'ref', ref: 'invoices', show: (d) => d.docType === 'Regular (From Proforma)', required: true,
        filter: (i, d) => i.docType === 'Proforma Invoice' && (!d.dcCustomerId || i.dcCustomerId === d.dcCustomerId) },
      { name: 'invoiceNo', label: 'Bill No.', type: 'text', auto: true, placeholder: 'Auto-generated on submit' },
      { name: 'billDate', label: 'Bill Date', type: 'date', required: true, default: 'today' },
      { name: 'refNo', label: 'Ref No.', type: 'text' },
      { name: 'refDate', label: 'Ref Date', type: 'date' },
      { name: 'dcCustomerId', label: 'DC Customer', type: 'ref', ref: 'clients', required: true, searchable: true },
      { name: 'billToId', label: 'Bill To', type: 'ref', ref: 'clients', required: true, searchable: true, quickAdd: true },
      { name: 'taxType', label: 'Tax Type', type: 'lookup', master: 'gstConfigs', required: true },
      { name: 'sac', label: 'SAC', type: 'lookup', master: 'sacCodes', required: true, quickAdd: true },
      { name: 'gstin', label: 'GSTIN', type: 'text' },
      { name: 'customerClient', label: 'Customer Client', type: 'text' },
      { name: 'bankId', label: 'Bank Name', type: 'ref', ref: 'banks', required: true },
      { name: 'dueDate', label: 'Due Date', type: 'date' },
    ] },
  ],
  tables: [{
    key: 'items', title: 'Invoice Detail', addLabel: 'Add',
    extraActions: (doc, ctx, setRows) => (
      <button type="button" className="btn btn-soft btn-sm" disabled={!doc.dcCustomerId} title="Add the customer's un-billed Film DC / Material DC lines"
        onClick={() => { const add = pendingDCs(doc, ctx); setRows([...(doc.items || []).filter((r) => r.description || r.dcNo), ...add]); }}>
        <Inbox size={15} /> Pending DCs
      </button>
    ),
    columns: [
      { key: 'dcNo', label: 'DC No.', w: 110 },
      { key: 'dcDate', label: 'DC Date', type: 'date', w: 130 },
      { key: 'reportNo', label: 'Report No.', w: 120 },
      { key: 'filmBrand', label: 'Film Brand', w: 120 },
      { key: 'description', label: 'Description', w: 220, req: true },
      { key: 'qty', label: 'Qty.', type: 'number', w: 80, req: true },
      { key: 'unit', label: 'Unit', options: ['Film', 'Sq. Inch', 'Nos', 'Joint', 'Job', 'Inch-Dia', 'Meter', 'Day', 'Lot'], w: 100, default: 'Nos' },
      { key: 'rate', label: 'Rate', type: 'number', w: 100, req: true },
      { key: 'amount', label: 'Amount', w: 110, money: true, compute: (r) => r2(n(r.qty) * n(r.rate)) },
    ],
    totals: { qty: (rows) => rows.reduce((s, r) => s + n(r.qty), 0), amount: (rows) => inr(rows.reduce((s, r) => s + n(r.qty) * n(r.rate), 0)) },
  }],
  footer: [
    { title: 'Amount', icon: Calculator, fields: [
      { name: 'basicAmount', label: 'Basic Amount', type: 'computed', format: inr },
      { name: 'discount', label: 'Discount', type: 'number', default: 0 },
      { name: 'valueOfGoods', label: 'Value Of Goods', type: 'computed', format: inr },
      { name: 'otherCharge', label: 'Other Charge', type: 'number', default: 0 },
      { name: 'sgstText', label: 'SGST', type: 'computed' },
      { name: 'cgstText', label: 'CGST', type: 'computed' },
      { name: 'igstText', label: 'IGST', type: 'computed' },
      { name: 'subTotal', label: 'Sub Total', type: 'computed', format: inr },
      { name: 'roundOff', label: 'Round Off', type: 'computed' },
      { name: 'grandTotal', label: 'Amount', type: 'computed', format: inr },
      { name: 'signatory', label: 'Signature', type: 'ref', ref: 'operators', required: true },
      { name: 'notes', label: 'Terms / Notes', type: 'textarea', span: 2 },
    ] },
  ],
  compute: (d, ctx) => {
    const tax = byName(ctx.refs.gstConfigs, d.taxType) || {};
    const basic = (d.items || []).reduce((s, r) => s + n(r.qty) * n(r.rate), 0);
    const value = Math.max(0, basic - n(d.discount));
    const sgst = r2((value * n(tax.sgst)) / 100), cgst = r2((value * n(tax.cgst)) / 100), igst = r2((value * n(tax.igst)) / 100);
    const sub = value + sgst + cgst + igst + n(d.otherCharge);
    const grand = Math.round(sub);
    const paid = (ctx.refs.payments || []).filter((p) => p.invoiceId === ctx.id).reduce((s, p) => s + n(p.amount) + n(p.tds), 0);
    return {
      basicAmount: r2(basic), valueOfGoods: r2(value), sgst, cgst, igst, sgstPct: n(tax.sgst), cgstPct: n(tax.cgst), igstPct: n(tax.igst),
      sgstText: `${n(tax.sgst)}% · ${inr(sgst)}`, cgstText: `${n(tax.cgst)}% · ${inr(cgst)}`, igstText: `${n(tax.igst)}% · ${inr(igst)}`,
      subTotal: r2(sub), roundOff: r2(grand - sub), grandTotal: grand, clientName: byId(ctx.refs.clients, d.billToId)?.name || '',
      clientId: d.billToId, paidAmount: d.paidAmount ?? paid, status: d.docType === 'Proforma Invoice' ? 'Proforma' : (d.status && d.status !== 'Proforma' ? d.status : 'Unpaid'),
    };
  },
  onChange: (name, value, doc, ctx) => {
    if (name === 'dcCustomerId' && value) return doc.billToId && doc.billToId !== value ? null : { billToId: value, ...billToPatch(value, doc, ctx) };
    if (name === 'billToId' && value) return billToPatch(value, doc, ctx);
    if (name === 'proformaId' && value) {
      const p = byId(ctx.docs, value);
      return p ? { dcCustomerId: p.dcCustomerId, billToId: p.billToId, taxType: p.taxType, sac: p.sac, gstin: p.gstin, bankId: p.bankId, discount: p.discount,
        otherCharge: p.otherCharge, items: (p.items || []).map((r) => ({ ...r, _id: rid() })) } : null;
    }
    return null;
  },
  printExtra: (d, { refs }) => {
    const bank = byId(refs.banks, d.bankId);
    return (
      <div className="doc-grid">
        <div>
          <p className="doc-note"><b>Amount in words:</b> {amountInWords(d.grandTotal || 0)}</p>
          {bank && <p className="doc-note"><b>Bank:</b> {bank.name} · A/c {bank.accountNo} · IFSC {bank.ifsc} {bank.branch && `· ${bank.branch}`}</p>}
        </div>
        <table className="doc-kv"><tbody>
          <tr><th>Basic Amount</th><td>{inr(d.basicAmount)}</td></tr><tr><th>Discount</th><td>{inr(d.discount)}</td></tr>
          <tr><th>Value of Goods</th><td>{inr(d.valueOfGoods)}</td></tr>
          {n(d.sgst) > 0 && <tr><th>SGST @ {d.sgstPct}%</th><td>{inr(d.sgst)}</td></tr>}{n(d.cgst) > 0 && <tr><th>CGST @ {d.cgstPct}%</th><td>{inr(d.cgst)}</td></tr>}
          {n(d.igst) > 0 && <tr><th>IGST @ {d.igstPct}%</th><td>{inr(d.igst)}</td></tr>}
          <tr><th>Other Charge</th><td>{inr(d.otherCharge)}</td></tr><tr><th>Round Off</th><td>{n(d.roundOff).toFixed(2)}</td></tr>
          <tr><th><b>Total</b></th><td><b>{inr(d.grandTotal)}</b></td></tr>
        </tbody></table>
      </div>
    );
  },
  signatures: [{ label: "Receiver's Signature", field: 'receiver' }, { label: 'Authorised Signatory', field: 'signatory', operator: true }],
  list: {
    columns: [
      { key: 'invoiceNo', label: 'In. No.', render: (r) => <b>{r.invoiceNo}</b> },
      { key: 'billDate', label: 'In. Date', date: true },
      { key: 'docType', label: 'Doc. Type' },
      { key: 'jobType', label: 'Job Type' },
      { key: 'dcCustomerId', label: 'Customer', ref: 'clients' },
      { key: 'billToId', label: 'Bill To', ref: 'clients' },
      { key: 'grandTotal', label: 'Amount', align: 'right', value: (r) => n(r.grandTotal), render: (r) => inr(r.grandTotal) },
      { key: 'status', label: 'Status', render: (r) => <Badge>{r.status || 'Unpaid'}</Badge> },
      { key: 'dueDate', label: 'Due', render: (r) => fmtDate(r.dueDate) },
    ],
    filters: [{ name: 'docType', label: 'Doc Types', options: ['Regular Invoice', 'Proforma Invoice', 'Regular (From Proforma)'] },
      { name: 'status', label: 'Status', options: ['Unpaid', 'Partially Paid', 'Paid', 'Proforma', 'Cancelled'] },
      { name: 'dcCustomerId', label: 'Customers', options: ({ refs }) => (refs.clients || []).map((c) => ({ value: c.id, label: c.name })) }],
  },
  validate: (d) => (d.docType !== 'Proforma Invoice' && n(d.grandTotal) <= 0 ? { _t_items: 'Invoice amount must be greater than zero.' } : {}),
};
