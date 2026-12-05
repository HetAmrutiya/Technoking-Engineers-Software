import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Plus, Pencil, Trash2, Eye, Paperclip, Check, X as XIcon, Printer } from 'lucide-react';
import { MODULES } from '../../modules/config';
import { refColsOf } from '../../modules/lookups';
import { findUsage } from '../../modules/relations';
import { labelMap, toOptions } from '../../modules/labels';
import { useCollection, useCollections } from '../../hooks/useCollection';
import { api, generateNumber, getSettings } from '../../services/db';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { fmtDate, inr, num, downloadCSV } from '../../utils/format';
import PageHeader from '../ui/PageHeader';
import FilterBar from '../ui/FilterBar';
import DataTable from '../ui/DataTable';
import Badge from '../ui/Badge';
import Modal from '../ui/Modal';
import ConfirmDialog from '../ui/ConfirmDialog';
import RecordForm, { emptyRecord } from './RecordForm';

const BADGE_FIELDS = ['status', 'result', 'priority', 'active'];
const AUDIT = { updatedBy: 'Modified By', updatedAt: 'Modified On', createdBy: 'Created By', createdAt: 'Created On' };
const stamp = (v) => (v ? new Date(v).toLocaleString('en-IN', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false }).replace(',', ' |') : '');
const OWN_FIELD_MODULES = ['jobLogs', 'attendance', 'expenses'];

export default function CrudPage({ moduleKey }) {
  const m = MODULES[moduleKey];
  const { user, can } = useAuth();
  const toast = useToast();
  const [params] = useSearchParams();
  const [rows, loading] = useCollection(moduleKey);

  const refCols = useMemo(() => refColsOf(m.fields), [m]);
  const refs = useCollections(refCols);
  const refLabels = useMemo(() => Object.fromEntries(refCols.map((c) => [c, labelMap(c, refs[c] || [])])), [refs, refCols]);
  const refOptions = useMemo(() => Object.fromEntries(refCols.map((c) => [c, toOptions(c, refs[c] || [])])), [refs, refCols]);
  const [printing, setPrinting] = useState(null);
  const [company, setCompany] = useState({});

  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState(() => Object.fromEntries((m.filters || []).map((f) => [f, params.get(f) || ''])));
  const [range, setRange] = useState({ from: '', to: '' });
  const [editing, setEditing] = useState(null); // record or {} for new
  const [viewing, setViewing] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [busy, setBusy] = useState(false);

  const editable = can(moduleKey, 'edit');
  const addable = can(moduleKey, 'add');
  const deletable = can(moduleKey, 'delete');
  const fieldMap = Object.fromEntries(m.fields.map((f) => [f.name, f]));

  // Employees only see their own logs / attendance / expenses when their login is linked to an employee record.
  const ownScope = user.role === 'employee' && user.employeeId && OWN_FIELD_MODULES.includes(moduleKey);
  const canWrite = addable || (ownScope && moduleKey !== 'attendance');

  /* ---------- display helpers ---------- */
  const rawValue = (row, key) => {
    if (m.virtual?.[key]) return m.virtual[key].value(row);
    const f = fieldMap[key]; const v = row[key];
    if (!f) return v;
    if (f.type === 'ref') return refLabels[f.ref]?.[v] || '';
    if (f.type === 'multiref') return (v || []).map((id) => refLabels[f.ref]?.[id] || '').filter(Boolean);
    if (f.type === 'file') return v?.name || '';
    return v;
  };

  const renderValue = (row, key) => {
    if (m.virtual?.[key]) return m.virtual[key].render(m.virtual[key].value(row), row);
    const f = fieldMap[key]; const v = row[key];
    if (m.renderers?.[key]) return m.renderers[key](f?.type === 'date' ? fmtDate(v) === '—' ? null : fmtDate(v) : v, row);
    if (v === undefined || v === null || v === '' || (Array.isArray(v) && !v.length)) return <span className="faint">—</span>;
    if (!f) return String(v);
    if (BADGE_FIELDS.includes(key)) return <Badge>{v}</Badge>;
    switch (f.type) {
      case 'date': return fmtDate(v);
      case 'currency': return inr(v);
      case 'number': return num(v, 2);
      case 'ref': return refLabels[f.ref]?.[v] || <span className="faint">(deleted)</span>;
      case 'multiref':
      case 'multilookup':
      case 'multiselect': {
        const list = f.type === 'multiref' ? v.map((id) => refLabels[f.ref]?.[id]).filter(Boolean) : v;
        return <span className="chips">{list.slice(0, 2).map((x) => <span key={x} className="chip sm">{x.split(' · ')[0].split(' - ')[0]}</span>)}{list.length > 2 && <span className="chip sm more">+{list.length - 2}</span>}</span>;
      }
      case 'file': return <a href={v.url} target="_blank" rel="noreferrer" className="link"><Paperclip size={13} /> {v.name || 'File'}</a>;
      case 'checkbox': return v ? 'Yes' : 'No';
      default: return String(v);
    }
  };

  const columns = m.columns.map((key) => (AUDIT[key] ? {
    key, label: AUDIT[key], value: (r) => (key.endsWith('At') ? r[key] || '' : r[key] || ''),
    render: (r) => (key.endsWith('At') ? (key === 'updatedAt' && r.updatedAt === r.createdAt ? '' : stamp(r[key])) : r[key] || ''),
  } : {
    key,
    label: m.virtual?.[key]?.label || fieldMap[key]?.label || key,
    align: ['currency', 'number'].includes(fieldMap[key]?.type) || (m.virtual?.[key] && key !== 'currentActivity') ? 'right' : undefined,
    value: (r) => { const v = rawValue(r, key); return Array.isArray(v) ? v.join(', ') : v; },
    render: (r) => renderValue(r, key),
  }));
  const exportCols = [...m.fields.filter((f) => f.type !== 'file').map((f) => ({ label: f.label, value: (r) => rawValue(r, f.name) })),
    ...Object.entries(m.virtual || {}).map(([k, v]) => ({ label: v.label, value: (r) => { const x = v.value(r); return typeof x === 'number' ? x.toFixed(2) : x; } })),
    ...(m.columns.some((c) => AUDIT[c]) ? Object.entries(AUDIT).map(([k, label]) => ({ label, value: (r) => (k.endsWith('At') ? stamp(r[k]) : r[k]) })) : [])];

  /* ---------- filtering ---------- */
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (ownScope && r.employeeId !== user.employeeId) return false;
      for (const [k, v] of Object.entries(filters)) {
        if (!v) continue;
        const rv = r[k];
        if (Array.isArray(rv) ? !rv.includes(v) : rv !== v) return false;
      }
      if (m.dateField && (range.from || range.to)) {
        const d = r[m.dateField] || '';
        if (range.from && d < range.from) return false;
        if (range.to && d > range.to) return false;
      }
      if (!q) return true;
      return m.fields.some((f) => {
        const v = rawValue(r, f.name);
        return v != null && String(Array.isArray(v) ? v.join(' ') : v).toLowerCase().includes(q);
      });
    });
  }, [rows, search, filters, range, refLabels, ownScope]); // eslint-disable-line

  const filterDefs = (m.filters || []).map((name) => {
    const f = fieldMap[name];
    const options = f.type === 'ref' ? refOptions[f.ref] || []
      : f.master ? (refs[f.master] || []).map((r) => ({ value: r.name, label: r.name }))
        : (f.options || []).map((o) => ({ value: o, label: o }));
    return { name, label: f.label, options };
  });

  const totals = m.totals && Object.fromEntries(m.totals.filter((k) => m.columns.includes(k)).map((k) => {
    const sum = filtered.reduce((s, r) => s + (Number(m.virtual?.[k] ? m.virtual[k].value(r) : r[k]) || 0), 0);
    const t = fieldMap[k]?.type;
    return [k, <b key={k}>{t === 'currency' || m.virtual?.[k] ? inr(sum) : num(sum, 2)}</b>];
  }));

  /* ---------- actions ---------- */
  const save = async (data, setErrors) => {
    try {
      let clean = { ...data };
      delete clean.id; delete clean.createdAt; delete clean.updatedAt;
      Object.keys(clean).forEach((k) => { if (typeof clean[k] === 'string') clean[k] = clean[k].trim(); });
      if (m.uniqueField && clean[m.uniqueField]) {
        const dup = rows.find((r) => r.id !== editing?.id && String(r[m.uniqueField] || '').toLowerCase() === String(clean[m.uniqueField]).toLowerCase());
        if (dup) { setErrors?.({ [m.uniqueField]: `"${clean[m.uniqueField]}" already exists` }); return; }
      }
      if (m.beforeSave) clean = await m.beforeSave(clean, { refs, prev: editing?.id ? editing : null, user });
      if (editing?.id) {
        await api.update(moduleKey, editing.id, clean, user);
        const msg = await m.afterSave?.({ ...editing, ...clean, id: editing.id }, editing);
        toast(msg || `${m.singular} updated`);
      } else {
        if (m.numberField && !clean[m.numberField]) clean[m.numberField] = await generateNumber(m.numberPrefix, m.numberKey);
        const id = await api.create(moduleKey, clean, user);
        const msg = await m.afterSave?.({ ...clean, id }, null);
        toast(msg || `${m.singular} added${m.numberField ? ' — ' + clean[m.numberField] : ''}`);
      }
      setEditing(null);
    } catch (e) { toast(e.message, 'error'); }
  };

  const remove = async () => {
    setBusy(true);
    try {
      const used = await findUsage(moduleKey, deleting);
      if (used) throw new Error(used);
      await api.remove(moduleKey, deleting.id, deleting);
      await m.afterDelete?.(deleting);
      toast(`${m.singular} deleted`);
      setDeleting(null);
    } catch (e) { toast(e.message, 'error'); }
    setBusy(false);
  };

  const quickStatus = async (row, status) => {
    try { await api.update(moduleKey, row.id, { status, approvedBy: user.username }, user); toast(`Marked ${status}`); } catch (e) { toast(e.message, 'error'); }
  };

  const exportSpec = () => ({ filename: moduleKey, title: m.title, rows: filtered, columns: exportCols });

  const printDocument = () => { document.body.classList.add('printing-doc'); window.print(); setTimeout(() => document.body.classList.remove('printing-doc'), 500); };

  const ownDefaults = ownScope ? { employeeId: user.employeeId } : {};
  const isApprover = !!m.approvalField && editable;

  return (
    <div className="page">
      <PageHeader icon={m.icon} title={m.title} subtitle={`${filtered.length} of ${rows.length} records`}
        actions={canWrite && <button className="btn btn-primary" onClick={() => setEditing(emptyRecord(m.fields, ownDefaults))}><Plus size={17} /> Add {m.singular}</button>} />
      <div className="print-title">{m.title}</div>

      <FilterBar search={search} onSearch={setSearch} filters={filterDefs} values={filters}
        onFilter={(k, v) => setFilters((f) => ({ ...f, [k]: v }))}
        dateRange={m.dateField ? range : null} onDateRange={m.dateField ? setRange : null}
        onReset={() => { setSearch(''); setFilters(Object.fromEntries(Object.keys(filters).map((k) => [k, '']))); setRange({ from: '', to: '' }); }}
        exportSpec={exportSpec} onPrint={() => window.print()} />

      <DataTable columns={columns} rows={filtered} loading={loading} totals={totals} onRowClick={setViewing}
        emptyText={rows.length ? 'No records match your filters' : `No ${m.title.toLowerCase()} yet — click "Add ${m.singular}" to create one`}
        actions={(r) => (
          <div className="row-actions">
            {isApprover && r.status === 'Pending' && <>
              <button className="icon-btn ok" title="Approve" onClick={() => quickStatus(r, 'Approved')}><Check size={16} /></button>
              <button className="icon-btn bad" title="Reject" onClick={() => quickStatus(r, 'Rejected')}><XIcon size={16} /></button>
            </>}
            <button className="icon-btn" title="View" onClick={() => setViewing(r)}><Eye size={16} /></button>
            {m.printDoc && <button className="icon-btn" title="Print / PDF" onClick={async () => { setCompany(await getSettings(true)); setPrinting(r); }}><Printer size={16} /></button>}
            {(editable || (ownScope && r.status !== 'Approved')) && <button className="icon-btn" title="Edit" onClick={() => setEditing(r)}><Pencil size={16} /></button>}
            {deletable && <button className="icon-btn bad" title="Delete" onClick={() => setDeleting(r)}><Trash2 size={16} /></button>}
          </div>
        )} />

      <RecordForm open={!!editing} onClose={() => setEditing(null)} title={editing?.id ? `Edit ${m.singular}` : `New ${m.singular}`}
        fields={m.fields} initial={editing} refRows={refs} onSubmit={save} folder={moduleKey}
        lockedFields={[...(ownScope ? ['employeeId'] : []), ...(ownScope && !isApprover && m.approvalField ? [m.approvalField] : [])]} />

      <Modal open={!!viewing} onClose={() => setViewing(null)} size="lg"
        title={viewing ? (m.numberField ? viewing[m.numberField] : viewing[m.labelField] || m.singular) : ''}
        subtitle={m.singular + ' details'}
        footer={viewing && <>
          {(editable || ownScope) && <button className="btn btn-soft" onClick={() => { setEditing(viewing); setViewing(null); }}><Pencil size={15} /> Edit</button>}
          <button className="btn btn-primary" onClick={() => setViewing(null)}>Close</button>
        </>}>
        {viewing && (
          <dl className="details">
            {m.fields.map((f) => (
              <div key={f.name} className={f.span === 2 ? 'span-2' : ''}><dt>{f.label}</dt><dd>{f.type === 'multiref' || f.type === 'multiselect'
                ? (rawValue(viewing, f.name) || []).join(', ') || '—' : renderValue(viewing, f.name)}</dd></div>
            ))}
            {Object.entries(m.virtual || {}).map(([k, v]) => <div key={k}><dt>{v.label}</dt><dd>{v.render(v.value(viewing), viewing)}</dd></div>)}
            <div><dt>Created</dt><dd>{fmtDate(viewing.createdAt)} {viewing.createdBy && `by ${viewing.createdBy}`}</dd></div>
            <div><dt>Last updated</dt><dd>{fmtDate(viewing.updatedAt)} {viewing.updatedBy && `by ${viewing.updatedBy}`}</dd></div>
          </dl>
        )}
      </Modal>

      {m.printDoc && (
        <Modal open={!!printing} onClose={() => setPrinting(null)} size="xl" title={printing?.[m.numberField] || m.singular} subtitle="Print preview"
          footer={<><button className="btn btn-ghost" onClick={() => setPrinting(null)}>Close</button>
            <button className="btn btn-primary" onClick={printDocument}><Printer size={16} /> Print / Save PDF</button></>}>
          {printing && m.printDoc(printing, { refLabels, refs, company })}
        </Modal>
      )}

      <ConfirmDialog open={!!deleting} onClose={() => setDeleting(null)} onConfirm={remove} busy={busy}
        title={`Delete ${m.singular}?`} message="This record will be permanently removed. This cannot be undone." />
    </div>
  );
}
