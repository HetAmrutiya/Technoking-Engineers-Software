import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Eye, Pencil, Trash2, Printer } from 'lucide-react';
import { useCollections } from '../../hooks/useCollection';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { api, fyRange } from '../../services/db';
import { findUsage } from '../../modules/relations';
import { fmtDate } from '../../utils/format';
import { recordLabel } from '../../modules/labels';
import PageHeader from '../../components/ui/PageHeader';
import FilterBar from '../../components/ui/FilterBar';
import DataTable from '../../components/ui/DataTable';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import { DOCS } from '../index';

/** Generic list page for a document type: search, filters, financial-year scope, Excel/CSV/PDF export, actions. */
export default function DocList({ docKey }) {
  const cfg = DOCS[docKey];
  const nav = useNavigate();
  const toast = useToast();
  const { can, fy } = useAuth();
  const refs = useCollections([...new Set([...(cfg.refs || []), cfg.key])]);
  const rows = refs[cfg.key] || [];
  const ctx = { refs };
  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState({});
  const [allYears, setAllYears] = useState(false);
  const [range, setRange] = useState({ from: '', to: '' });
  const [deleting, setDeleting] = useState(null);
  const [busy, setBusy] = useState(false);

  const cols = cfg.list.columns.map((c) => ({
    key: c.key, label: c.label, align: c.align,
    value: (r) => (c.value ? c.value(r, ctx) : c.ref ? recordLabel(c.ref, (refs[c.ref] || []).find((x) => x.id === r[c.key])) : r[c.key]),
    render: c.render ? (r) => c.render(r, ctx) : c.date ? (r) => fmtDate(r[c.key]) : c.ref ? (r) => recordLabel(c.ref, (refs[c.ref] || []).find((x) => x.id === r[c.key])) || '—' : undefined,
  }));
  const filterDefs = (cfg.list.filters || []).map((f) => ({ name: f.name, label: f.label, options: typeof f.options === 'function' ? f.options(ctx) : f.options.map((o) => ({ value: o, label: o })) }));

  const filtered = useMemo(() => {
    const fr = fyRange(fy);
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (!allYears && r.fy && r.fy !== fy) return false;
      if (!allYears && !r.fy && cfg.dateField && r[cfg.dateField] && (r[cfg.dateField] < fr.from || r[cfg.dateField] > fr.to)) return false;
      for (const [k, v] of Object.entries(filters)) if (v && !k.startsWith('__') && String(r[k] ?? '') !== v) return false;
      if (filters.__ident && !(cfg.list.searchExtra?.(r) || '').toLowerCase().includes(filters.__ident.toLowerCase())) return false;
      const d = r[cfg.dateField] || '';
      if (range.from && d < range.from) return false;
      if (range.to && d > range.to) return false;
      if (!q) return true;
      return cols.some((c) => String(c.value(r) ?? '').toLowerCase().includes(q)) || (cfg.list.searchExtra?.(r) || '').toLowerCase().includes(q);
    });
  }, [rows, search, filters, allYears, range, fy, refs]); // eslint-disable-line

  const remove = async () => {
    setBusy(true);
    try {
      const used = await findUsage(cfg.key, deleting);
      if (used) throw new Error(used);
      await api.remove(cfg.key, deleting.id, deleting);
      await cfg.afterDelete?.(deleting, { refs });
      toast(`${cfg.singular} ${deleting[cfg.numberField] || ''} deleted`); setDeleting(null);
    } catch (e) { toast(e.message, 'error'); }
    setBusy(false);
  };

  return (
    <div className="page">
      <PageHeader icon={cfg.icon} title={cfg.title} subtitle={`${filtered.length} of ${rows.length} records · ${allYears ? 'all years' : 'FY ' + fy}`}
        actions={can(cfg.key, 'add') && <button className="btn btn-primary" onClick={() => nav(`/${cfg.key}/new`)}><Plus size={17} /> Add</button>} />
      <div className="print-title">{cfg.title}</div>
      {cfg.list.topFilter && cfg.list.topFilter({ filters, setFilters })}
      <FilterBar search={search} onSearch={setSearch} filters={filterDefs} values={filters} onFilter={(k, v) => setFilters((f) => ({ ...f, [k]: v }))}
        dateRange={range} onDateRange={setRange} onPrint={() => window.print()}
        onReset={() => { setSearch(''); setFilters({}); setRange({ from: '', to: '' }); }}
        exportSpec={() => ({ filename: cfg.key, title: cfg.title, rows: filtered, columns: cols.map((c) => ({ label: c.label, value: c.value })) })}>
        <label className="check small"><input type="checkbox" checked={allYears} onChange={(e) => setAllYears(e.target.checked)} /> All years</label>
      </FilterBar>
      <DataTable columns={cols} rows={filtered} loading={!refs[cfg.key]} onRowClick={(r) => nav(`/${cfg.key}/${r.id}`)}
        emptyText={rows.length ? 'No records match your filters' : `No ${cfg.title.toLowerCase()} yet — click "Add"`}
        actions={(r) => (
          <div className="row-actions">
            {cfg.rowActions?.(r, { refs, nav, can, toast })}
            <button className="icon-btn" title="View" onClick={() => nav(`/${cfg.key}/${r.id}`)}><Eye size={16} /></button>
            <button className="icon-btn" title="Print / PDF" onClick={() => nav(`/${cfg.key}/${r.id}?print=1`)}><Printer size={16} /></button>
            {can(cfg.key, 'edit') && <button className="icon-btn" title="Edit" onClick={() => nav(`/${cfg.key}/${r.id}/edit`)}><Pencil size={16} /></button>}
            {can(cfg.key, 'delete') && <button className="icon-btn bad" title="Delete" onClick={() => setDeleting(r)}><Trash2 size={16} /></button>}
          </div>
        )} />
      <ConfirmDialog open={!!deleting} onClose={() => setDeleting(null)} onConfirm={remove} busy={busy}
        title={`Delete ${cfg.singular}?`} message={`${cfg.singular} ${deleting?.[cfg.numberField] || ''} will be permanently deleted.`} />
    </div>
  );
}
