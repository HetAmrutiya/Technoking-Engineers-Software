import { motion } from 'framer-motion';
import { Plus, Copy, Trash2 } from 'lucide-react';
import { fieldOptions } from '../../modules/lookups';
import { emptyRow, labelOf } from './helpers';

/** Inline editable detail table (Add / duplicate / remove rows) used by every document. */
export default function GridTable({ table: t, doc, refs, ctx, onChange, error, readOnly }) {
  const rows = doc[t.key] || [];
  const cols = t.columns.filter((c) => !c.show || c.show(doc, ctx));
  const set = (list) => onChange(list);
  const setCell = (i, key, value) => set(rows.map((r, j) => (j === i ? { ...r, [key]: value, ...(t.onRowChange?.(key, value, { ...r, [key]: value }, doc, ctx) || {}) } : r)));
  const add = () => set([...rows, emptyRow(t)]);
  const dup = (i) => set([...rows.slice(0, i + 1), { ...rows[i], _id: emptyRow(t)._id, itemId: rows[i].itemId }, ...rows.slice(i + 1)]);
  const del = (i) => set(rows.length === 1 && !t.startRows ? [emptyRow(t)] : rows.filter((_, j) => j !== i));

  return (
    <div className="grid-wrap">
      <div className="section-head small">
        <h4>{t.title}</h4>
        <div className="grow" />
        {!readOnly && t.extraActions?.(doc, ctx, set)}
        {!readOnly && t.allowAdd !== false && <button type="button" className="btn btn-primary btn-sm" onClick={add}><Plus size={15} /> {t.addLabel || 'Add'}</button>}
      </div>
      {error && <div className="alert">{error}</div>}
      <div className="grid-scroll">
        <table className="grid-table">
          <thead>
            <tr><th className="sticky-col">Action</th>{cols.map((c) => <th key={c.key} style={{ minWidth: c.w || 120 }}>{labelOf(c, doc)}{c.req && <em>*</em>}</th>)}</tr>
          </thead>
          <tbody>
            {rows.length === 0 && <tr><td colSpan={cols.length + 1} className="muted pad">No rows — click {t.addLabel || 'Add'}</td></tr>}
              {rows.map((r, i) => (
                <motion.tr key={r._id || i} initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }}>
                  <td className="sticky-col">
                    <div className="cell-actions">
                      <span className="row-no">{i + 1}</span>
                      {!readOnly && t.allowAdd !== false && <button type="button" className="icon-btn" title="Duplicate row" onClick={() => dup(i)}><Copy size={14} /></button>}
                      {!readOnly && <button type="button" className="icon-btn bad" title="Remove row" onClick={() => del(i)}><Trash2 size={14} /></button>}
                    </div>
                  </td>
                  {cols.map((c) => <td key={c.key}><Cell c={c} row={r} value={r[c.key]} refs={refs} doc={doc} ctx={ctx} readOnly={readOnly}
                    label={labelOf(c, doc)} onChange={(v) => setCell(i, c.key, v)} /></td>)}
                </motion.tr>
              ))}
          </tbody>
          {t.totals && rows.length > 0 && (
            <tfoot><tr><td className="sticky-col"><b>Total</b></td>{cols.map((c) => <td key={c.key}><b>{t.totals[c.key]?.(rows, doc) ?? ''}</b></td>)}</tr></tfoot>
          )}
        </table>
      </div>
    </div>
  );
}

function Cell({ c, row, value, refs, doc, ctx, onChange, readOnly, label }) {
  const v = c.compute ? c.compute(row, doc, ctx) : value;
  if (c.readOnly || readOnly || c.compute) return <input value={v ?? ''} readOnly className="ro" aria-label={label} tabIndex={-1} />;
  if (c.master || c.ref || c.options) {
    const opts = c.options ? c.options.map((o) => ({ value: o, label: o }))
      : fieldOptions({ ...c, name: c.key }, refs, row).filter((o) => !c.filter || c.filter(refs[c.ref || c.master]?.find((x) => (c.ref ? x.id : x.name) === o.value), doc, row));
    const list = value && !opts.some((o) => o.value === value) ? [...opts, { value, label: value }] : opts;
    return (
      <select value={value ?? ''} onChange={(e) => onChange(e.target.value)} aria-label={label}>
        <option value="">—</option>
        {list.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    );
  }
  return <input type={c.type || 'text'} value={value ?? ''} aria-label={label} min={c.type === 'number' ? 0 : undefined} step={c.type === 'number' ? 'any' : undefined}
    onChange={(e) => onChange(e.target.value)} placeholder={c.placeholder} />;
}
