import { MODULES } from './config';

/** Human label for a record of a collection, used in dropdowns and tables. */
export function recordLabel(col, row) {
  if (!row) return '';
  if (col === 'invoices') return `${row.invoiceNo || 'Draft'}${row.clientName ? ' — ' + row.clientName : ''}`;
  if (col === 'users') return row.name || row.username;
  if (col === 'materialInwards') return `${row.inwardNo || '—'}${row.customerName ? ' · ' + row.customerName : ''}${row.process ? ' · ' + row.process : ''}`;
  if (col === 'materialOutwards') return `${row.outwardNo || '—'}${row.customerName ? ' · ' + row.customerName : ''}`;
  if (col === 'roles') return row.name || row.id;
  if (col === 'filmIssues') return `${row.issueNo || '—'}`;
  const m = MODULES[col];
  if (m?.numberField) {
    const extra = row.project || row.subject || row.description || row.method || '';
    return `${row[m.numberField] || '—'}${extra ? ' · ' + extra : ''}`;
  }
  if (m?.labelField) return `${row[m.labelField] || '—'}${m.labelExtra && row[m.labelExtra] ? ` (${row[m.labelExtra]})` : ''}`;
  const num = row.reportNo || row.wsNo || row.dcNo || row.invoiceNo || row.outwardNo || row.inwardNo;
  if (num) return `${num}${row.revNo ? ` (Rev ${row.revNo})` : ''}${row.jobDescription ? ' · ' + row.jobDescription : ''}`;
  return row.name || row.id;
}

export const toOptions = (col, rows) => rows.map((r) => ({ value: r.id, label: recordLabel(col, r) }));

export function labelMap(col, rows) {
  const m = {};
  rows.forEach((r) => { m[r.id] = recordLabel(col, r); });
  return m;
}
