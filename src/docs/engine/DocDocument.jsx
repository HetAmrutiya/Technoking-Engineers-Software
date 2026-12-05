import { fmtDate, inr, num } from '../../utils/format';
import { recordLabel } from '../../modules/labels';
import DocHeader from '../../components/DocHeader';
import { allFields, labelOf } from './helpers';

const blank = (v) => v === undefined || v === null || v === '' || (Array.isArray(v) && !v.length);

/** Formats a stored value for display (reference labels, dates, files, money). */
export function display(f, v, refs = {}) {
  if (blank(v)) return '';
  const t = f.type;
  if (t === 'ref') return recordLabel(f.ref, (refs[f.ref] || []).find((r) => r.id === v)) || '—';
  if (t === 'multiref') return v.map((id) => recordLabel(f.ref, (refs[f.ref] || []).find((r) => r.id === id))).filter(Boolean).join(', ');
  if (Array.isArray(v)) return v.map((x) => (x?.name ? x.name : x)).join(', ');
  if (t === 'date') return fmtDate(v);
  if (t === 'currency' || f.money) return inr(v);
  if (t === 'file') return v?.name || '';
  if (f.format) return f.format(v);
  return String(v);
}

/** Printable document generated from a document config (company letterhead, fields, detail tables, signatures). */
export default function DocDocument({ cfg, doc, refs, company }) {
  const fields = allFields(cfg).filter((f) => !['copyFrom', 'files'].includes(f.type) && !f.noPrint && (!f.show || f.show(doc, { refs })));
  const rowsKV = fields.map((f) => {
    const label = f.type === 'labelled' ? doc[f.labelName] || f.defaultLabel : f.label;
    return [label, display(f, doc[f.name], refs)];
  }).filter(([, v]) => v !== '');
  const half = Math.ceil(rowsKV.length / 2);
  const op = (oid) => (refs.operators || []).find((o) => o.id === oid);
  return (
    <div className="print-doc doc">
      <DocHeader company={company} title={(cfg.printTitle || cfg.singular).toUpperCase()}
        meta={[[cfg.numberLabel || 'No.', doc[cfg.numberField]], ...(doc.revNo ? [['Rev. No.', doc.revNo]] : []), ['Date', fmtDate(doc[cfg.dateField])], ...(doc.ulrNo ? [['ULR', doc.ulrNo]] : [])]} />
      <div className="doc-grid">
        {[rowsKV.slice(0, half), rowsKV.slice(half)].map((part, i) => (
          <table className="doc-kv" key={i}><tbody>{part.map(([k, v]) => <tr key={k}><th>{k}</th><td>{v}</td></tr>)}</tbody></table>
        ))}
      </div>
      {(cfg.tables || []).filter((t) => (doc[t.key] || []).length && (!t.show || t.show(doc, { refs }))).map((t) => {
        const cols = t.columns.filter((c) => !c.show || c.show(doc, { refs }));
        return (
          <div key={t.key}>
            <h4 className="doc-h">{t.title}</h4>
            <div className="table-scroll">
              <table className="doc-table">
                <thead><tr><th>#</th>{cols.map((c) => <th key={c.key}>{labelOf(c, doc)}</th>)}</tr></thead>
                <tbody>{doc[t.key].map((r, i) => (
                  <tr key={r._id || i}><td>{i + 1}</td>{cols.map((c) => {
                    const v = c.compute ? c.compute(r, doc, { refs }) : r[c.key];
                    const shown = c.ref ? recordLabel(c.ref, (refs[c.ref] || []).find((x) => x.id === v)) : c.money ? inr(v) : c.type === 'date' ? fmtDate(v) : v;
                    return <td key={c.key}>{shown ?? ''}</td>;
                  })}</tr>
                ))}</tbody>
                {t.totals && <tfoot><tr><td><b>Total</b></td>{cols.map((c) => <td key={c.key}><b>{t.totals[c.key]?.(doc[t.key], doc) ?? ''}</b></td>)}</tr></tfoot>}
              </table>
            </div>
          </div>
        );
      })}
      {cfg.printExtra?.(doc, { refs, company })}
      {cfg.signatures && (
        <div className="doc-sign">
          {cfg.signatures.map((s) => {
            const o = s.operator ? op(doc[s.field]) : null;
            return (
              <div key={s.label}>
                {o?.signature?.url && <img src={o.signature.url} alt="" className="sig-img" />}
                <span>{s.label}</span><b>{o ? o.name : doc[s.field] || ' '}</b>{o?.qualification && <small className="muted">{o.qualification}</small>}
              </div>
            );
          })}
        </div>
      )}
      <p className="doc-foot">This is a computer-generated document from Technoking ERP.</p>
    </div>
  );
}
