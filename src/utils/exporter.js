import { BRAND, lsKey } from '../brand';
/**
 * Excel (.xlsx), CSV and PDF export for any table.
 * spec = { filename, title, columns: [{ label, value(row) }], rows }
 * Heavy libraries are loaded only when an export is requested.
 */
import { downloadCSV } from './format';
import { getSettings } from '../services/db';

const cell = (v) => (v == null ? '' : Array.isArray(v) ? v.join(', ') : typeof v === 'object' ? (v.name || '') : v);
const stamp = () => new Date().toISOString().slice(0, 10);

function save(blob, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

export async function exportExcel({ filename, title, columns, rows }) {
  const { default: ExcelJS } = await import('exceljs');
  const wb = new ExcelJS.Workbook();
  wb.creator = BRAND.product;
  const ws = wb.addWorksheet((title || 'Sheet1').slice(0, 30).replace(/[\\/?*[\]:]/g, ' '));
  const company = (await getSettings().catch(() => ({}))).name || BRAND.name;
  ws.addRow([company]).font = { bold: true, size: 14, color: { argb: 'FF0B2A47' } };
  ws.addRow([title || '', `Generated ${new Date().toLocaleString('en-IN')}`]).font = { italic: true, color: { argb: 'FF64748B' } };
  ws.addRow([]);
  const head = ws.addRow(columns.map((c) => c.label));
  head.eachCell((c) => {
    c.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0B2A47' } };
    c.alignment = { vertical: 'middle', wrapText: true };
  });
  rows.forEach((r) => {
    const row = ws.addRow(columns.map((c) => {
      const v = cell(c.value(r));
      return typeof v === 'string' && v !== '' && /^-?\d+(\.\d+)?$/.test(v) && v.length < 15 ? Number(v) : v;
    }));
    row.eachCell((c) => { c.border = { bottom: { style: 'hair', color: { argb: 'FFCBD5E1' } } }; });
  });
  columns.forEach((c, i) => {
    const longest = Math.max(c.label.length, ...rows.slice(0, 300).map((r) => String(cell(c.value(r))).length));
    ws.getColumn(i + 1).width = Math.min(Math.max(10, longest + 2), 50);
  });
  ws.views = [{ state: 'frozen', ySplit: 4 }];
  ws.autoFilter = { from: { row: 4, column: 1 }, to: { row: 4, column: columns.length } };
  const buf = await wb.xlsx.writeBuffer();
  save(new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), `${filename}-${stamp()}.xlsx`);
}

export async function exportPDF({ filename, title, columns, rows }) {
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([import('jspdf'), import('jspdf-autotable')]);
  const landscape = columns.length > 6;
  const doc = new jsPDF({ orientation: landscape ? 'landscape' : 'portrait', unit: 'pt', format: 'a4' });
  const company = (await getSettings().catch(() => ({}))).name || BRAND.name;
  const W = doc.internal.pageSize.getWidth();
  doc.setFillColor(11, 42, 71); doc.rect(0, 0, W, 54, 'F');
  doc.setTextColor(255, 255, 255); doc.setFontSize(13); doc.text(company, 30, 24);
  doc.setFontSize(10); doc.setTextColor(170, 214, 240); doc.text(title || '', 30, 41);
  doc.setTextColor(200, 220, 235); doc.text(new Date().toLocaleString('en-IN'), W - 30, 41, { align: 'right' });
  autoTable(doc, {
    startY: 66,
    head: [columns.map((c) => c.label)],
    body: rows.map((r) => columns.map((c) => String(cell(c.value(r))))),
    styles: { fontSize: columns.length > 10 ? 6.5 : 8, cellPadding: 3, overflow: 'linebreak' },
    headStyles: { fillColor: [18, 114, 171], textColor: 255 },
    alternateRowStyles: { fillColor: [245, 249, 252] },
    margin: { left: 24, right: 24 },
    didDrawPage: () => {
      const n = doc.internal.getNumberOfPages();
      doc.setFontSize(8); doc.setTextColor(120);
      doc.text(`Page ${n}`, W - 30, doc.internal.pageSize.getHeight() - 14, { align: 'right' });
    },
  });
  doc.save(`${filename}-${stamp()}.pdf`);
}

export function exportCSV({ filename, columns, rows }) {
  downloadCSV(`${filename}-${stamp()}.csv`, rows, columns.map((c) => ({ label: c.label, value: (r) => cell(c.value(r)) })));
}

export async function runExport(format, spec) {
  if (format === 'excel') return exportExcel(spec);
  if (format === 'pdf') return exportPDF(spec);
  return exportCSV(spec);
}

/** Builds an export spec from the older downloadCSV(name, rows, columns) style arguments. */
export const specOf = (name, rows, columns, title) => ({
  filename: name.replace(/\.csv$/, '').replace(/-\d{4}-\d{2}-\d{2}$/, ''),
  title: title || name.replace(/\.csv$/, '').replace(/[-_]/g, ' ').replace(/\b\w/g, (m) => m.toUpperCase()),
  rows, columns,
});
