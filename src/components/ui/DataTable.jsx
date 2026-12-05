import { useMemo, useState, useEffect } from 'react';
import { ArrowUpDown, ArrowUp, ArrowDown, ChevronLeft, ChevronRight, Inbox } from 'lucide-react';

/**
 * columns: [{ key, label, value(row) -> sortable/raw, render(row) -> node, align }]
 * totals: { [key]: node } rendered in the footer row.
 */
export default function DataTable({ columns, rows, actions, loading, totals, onRowClick, pageSizes = [10, 25, 50, 100], emptyText = 'No records yet' }) {
  const [sort, setSort] = useState({ key: null, dir: 'desc' });
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(pageSizes[0]);

  const sorted = useMemo(() => {
    if (!sort.key) return rows;
    const col = columns.find((c) => c.key === sort.key);
    const get = (r) => { const v = col?.value ? col.value(r) : r[sort.key]; return Array.isArray(v) ? v.join(',') : v; };
    return [...rows].sort((a, b) => {
      const x = get(a); const y = get(b);
      const r = typeof x === 'number' && typeof y === 'number' ? x - y : String(x ?? '').localeCompare(String(y ?? ''), undefined, { numeric: true });
      return sort.dir === 'asc' ? r : -r;
    });
  }, [rows, sort, columns]);

  const pages = Math.max(1, Math.ceil(sorted.length / size));
  useEffect(() => { if (page > pages) setPage(1); }, [pages, page]);
  const slice = sorted.slice((page - 1) * size, page * size);

  const toggle = (key) => setSort((s) => (s.key === key ? { key, dir: s.dir === 'asc' ? 'desc' : 'asc' } : { key, dir: 'asc' }));

  return (
    <div className="table-card">
      <div className="table-scroll">
        <table className="table">
          <thead>
            <tr>
              <th className="col-idx">#</th>
              {columns.map((c) => (
                <th key={c.key} className={c.align === 'right' ? 'right' : ''} onClick={() => c.sortable !== false && toggle(c.key)}>
                  <span className="th">{c.label}
                    {c.sortable !== false && (sort.key === c.key ? (sort.dir === 'asc' ? <ArrowUp size={13} /> : <ArrowDown size={13} />) : <ArrowUpDown size={13} className="faint" />)}
                  </span>
                </th>
              ))}
              {actions && <th className="right no-print">Actions</th>}
            </tr>
          </thead>
          <tbody>
            {loading && Array.from({ length: 5 }).map((_, i) => (
              <tr key={'s' + i}><td colSpan={columns.length + 2}><div className="skeleton" /></td></tr>
            ))}
            {!loading && slice.map((r, i) => (
              <tr key={r.id} style={i < 16 ? { animationDelay: `${i * 18}ms` } : undefined}
                onClick={onRowClick ? () => onRowClick(r) : undefined} className={`${i < 16 ? 'row-in' : ''} ${onRowClick ? 'clickable' : ''}`}>
                <td className="col-idx">{(page - 1) * size + i + 1}</td>
                {columns.map((c) => (
                  <td key={c.key} className={c.align === 'right' ? 'right' : ''} data-label={c.label}>
                    {c.render ? c.render(r) : (r[c.key] ?? '—')}
                  </td>
                ))}
                {actions && <td className="right no-print actions-cell" onClick={(e) => e.stopPropagation()}>{actions(r)}</td>}
              </tr>
            ))}
          </tbody>
          {totals && !loading && rows.length > 0 && (
            <tfoot>
              <tr>
                <td className="col-idx" />
                {columns.map((c, i) => <td key={c.key} className={c.align === 'right' ? 'right' : ''}>{totals[c.key] ?? (i === 0 ? <b>Total</b> : '')}</td>)}
                {actions && <td className="no-print" />}
              </tr>
            </tfoot>
          )}
        </table>
        {!loading && rows.length === 0 && (
          <div className="empty"><Inbox size={36} /><p>{emptyText}</p></div>
        )}
      </div>
      {rows.length > 0 && (
        <div className="table-foot no-print">
          <span className="muted">Showing {(page - 1) * size + 1}–{Math.min(page * size, sorted.length)} of {sorted.length}</span>
          <div className="pager">
            <select value={size} onChange={(e) => { setSize(Number(e.target.value)); setPage(1); }}>
              {pageSizes.map((s) => <option key={s} value={s}>{s} / page</option>)}
            </select>
            <button className="icon-btn" disabled={page <= 1} onClick={() => setPage(page - 1)} aria-label="Previous"><ChevronLeft size={16} /></button>
            <span className="page-no">{page} / {pages}</span>
            <button className="icon-btn" disabled={page >= pages} onClick={() => setPage(page + 1)} aria-label="Next"><ChevronRight size={16} /></button>
          </div>
        </div>
      )}
    </div>
  );
}
