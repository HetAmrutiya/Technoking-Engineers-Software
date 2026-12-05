import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BookMarked, Printer, Eye, Mail, Search, RotateCcw, Download } from 'lucide-react';
import { useCollection, useCollections } from '../../hooks/useCollection';
import { useAuth } from '../../context/AuthContext';
import { MODULES } from '../../modules/config';
import { refColsOf } from '../../modules/lookups';
import { labelMap } from '../../modules/labels';
import { fyRange } from '../../services/db';
import { fmtDate } from '../../utils/format';
import { runExport } from '../../utils/exporter';
import PageHeader from '../../components/ui/PageHeader';
import DataTable from '../../components/ui/DataTable';
import FilterBar from '../../components/ui/FilterBar';
import Badge from '../../components/ui/Badge';
import { DOCS } from '../../docs';

const MASTER_KEYS = ['countries', 'states', 'cities', 'clients', 'operators', 'findings', 'sensitivities', 'results', 'films', 'filmBrands', 'procedures',
  'referenceStandards', 'acceptanceStandards', 'materials', 'rtCameras', 'mptMaterials', 'mptEquipments', 'utEquipments', 'utProbes', 'lptMaterials',
  'infoTypes', 'gstConfigs', 'banks', 'iqis', 'instrumentTypes', 'equipment', 'suppliers', 'employees', 'processes', 'locations', 'scopes', 'sacCodes'];

/** Report → Master Report: view and export any master list with every field. */
export function MasterReport() {
  const [key, setKey] = useState('clients');
  const m = MODULES[key];
  const [rows] = useCollection(key);
  const refs = useCollections(refColsOf(m.fields));
  const labels = Object.fromEntries(Object.entries(refs).map(([c, r]) => [c, labelMap(c, r)]));
  const [search, setSearch] = useState('');
  const fields = m.fields.filter((f) => !['file', 'textarea'].includes(f.type));
  const val = (r, f) => {
    const v = r[f.name];
    if (f.type === 'ref') return labels[f.ref]?.[v] || '';
    if (f.type === 'multiref') return (v || []).map((x) => labels[f.ref]?.[x]).join(', ');
    if (Array.isArray(v)) return v.join(', ');
    if (f.type === 'date') return fmtDate(v) === '—' ? '' : fmtDate(v);
    return v ?? '';
  };
  const list = rows.filter((r) => !search || fields.some((f) => String(val(r, f)).toLowerCase().includes(search.toLowerCase())));
  const cols = fields.map((f) => ({ key: f.name, label: f.label, value: (r) => val(r, f), render: (r) => (f.name === 'active' || f.name === 'status' ? <Badge>{r[f.name]}</Badge> : String(val(r, f)) || '—') }));
  return (
    <div className="page">
      <PageHeader icon={BookMarked} title="Master Report" subtitle={`${m.title} · ${list.length} records`} />
      <div className="print-title">Master Report — {m.title}</div>
      <FilterBar search={search} onSearch={setSearch} onPrint={() => window.print()}
        exportSpec={() => ({ filename: `master-${key}`, title: `Master Report — ${m.title}`, rows: list, columns: cols.map((c) => ({ label: c.label, value: c.value })) })}>
        <select value={key} onChange={(e) => { setKey(e.target.value); setSearch(''); }} className="on" aria-label="Master">
          {MASTER_KEYS.filter((k) => MODULES[k]).map((k) => <option key={k} value={k}>{MODULES[k].title}</option>)}
        </select>
      </FilterBar>
      <DataTable key={key} rows={list} columns={cols} pageSizes={[25, 50, 100, 500]} emptyText="No records" />
    </div>
  );
}

/** Report → Print RT / UT / MPT / LPT Report: date-range search, list print, Excel download and per-report print or e-mail. */
export function PrintReports({ docKey }) {
  const cfg = DOCS[docKey];
  const nav = useNavigate();
  const { fy } = useAuth();
  const refs = useCollections([cfg.key, 'clients']);
  const [draft, setDraft] = useState(fyRange(fy));
  const [range, setRange] = useState(fyRange(fy));
  const clients = refs.clients || [];
  const rows = useMemo(() => (refs[cfg.key] || []).filter((r) => (!range.from || r.reportDate >= range.from) && (!range.to || r.reportDate <= range.to))
    .map((r) => ({ ...r, customer: clients.find((c) => c.id === r.customerId) })), [refs, range, cfg.key, clients]);
  const cols = [
    { key: 'reportNo', label: 'Report No.', render: (r) => <b>{r.reportNo}{r.revNo ? ` (Rev ${r.revNo})` : ''}</b>, value: (r) => r.reportNo },
    { key: 'reportDate', label: 'Date', render: (r) => fmtDate(r.reportDate), value: (r) => r.reportDate },
    { key: 'customer', label: 'Customer', value: (r) => r.customer?.name || '', render: (r) => r.customer?.name || '—' },
    { key: 'jobType', label: 'Type', value: (r) => r.jobType || r.source || '' },
    { key: 'email', label: 'E-Mail', value: (r) => r.customer?.email || '', render: (r) => (r.customer?.email
      ? <a className="link" href={`mailto:${r.customer.email}?subject=${encodeURIComponent(`${cfg.singular} ${r.reportNo}`)}&body=${encodeURIComponent(`Dear Sir/Madam,\n\nPlease find ${cfg.singular} ${r.reportNo} dated ${fmtDate(r.reportDate)}.\n\nRegards`)}`}><Mail size={13} /> {r.customer.email}</a> : '—') },
    { key: 'material', label: 'Material', value: (r) => r.material || '' },
    { key: 'jobDescription', label: 'Job Description', value: (r) => r.jobDescription || '' },
  ];
  const spec = () => ({ filename: `print-${docKey}`, title: `${cfg.title} — ${range.from} to ${range.to}`, rows, columns: cols.map((c) => ({ label: c.label, value: c.value })) });
  return (
    <div className="page">
      <PageHeader icon={Printer} title={`Print ${cfg.title}`} subtitle={`${rows.length} report(s)`} />
      <div className="print-title">{cfg.title} — {fmtDate(range.from)} to {fmtDate(range.to)}</div>
      <div className="card no-print print-filter">
        <div className="field"><label>From Date</label><input type="date" value={draft.from} onChange={(e) => setDraft({ ...draft, from: e.target.value })} /></div>
        <div className="field"><label>To Date</label><input type="date" value={draft.to} onChange={(e) => setDraft({ ...draft, to: e.target.value })} /></div>
        <div className="print-btns">
          <button className="btn btn-primary btn-sm" onClick={() => setRange(draft)}><Search size={15} /> Search</button>
          <button className="btn btn-soft btn-sm" onClick={() => { setDraft(fyRange(fy)); setRange(fyRange(fy)); }}><RotateCcw size={15} /> Reset</button>
          <button className="btn btn-soft btn-sm" onClick={() => window.print()}><Printer size={15} /> Print</button>
          <button className="btn btn-soft btn-sm" onClick={() => runExport('excel', spec())}><Download size={15} /> Download</button>
          <button className="btn btn-soft btn-sm" onClick={() => runExport('pdf', spec())}><Download size={15} /> PDF</button>
        </div>
      </div>
      <DataTable rows={rows} columns={cols} pageSizes={[25, 50, 100]} emptyText="No reports in this period"
        actions={(r) => (
          <div className="row-actions">
            <button className="icon-btn" title="View" onClick={() => nav(`/${cfg.key}/${r.id}`)}><Eye size={16} /></button>
            <button className="icon-btn" title="Print / PDF" onClick={() => nav(`/${cfg.key}/${r.id}?print=1`)}><Printer size={16} /></button>
          </div>
        )} />
    </div>
  );
}
