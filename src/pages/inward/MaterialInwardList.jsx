import { specOf } from '../../utils/exporter';
import ExportMenu from '../../components/ui/ExportMenu';
import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { PackageOpen, Plus, Eye, Pencil, Trash2, Printer, Truck, FileDown } from 'lucide-react';
import { useCollection, useCollections } from '../../hooks/useCollection';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { api } from '../../services/db';
import { findUsage } from '../../modules/relations';
import { fmtDate, num, downloadCSV, daysUntil } from '../../utils/format';
import { INWARD_TYPES, WORK_STATUSES } from '../../utils/inward';
import PageHeader from '../../components/ui/PageHeader';
import FilterBar from '../../components/ui/FilterBar';
import DataTable from '../../components/ui/DataTable';
import Badge from '../../components/ui/Badge';
import ConfirmDialog from '../../components/ui/ConfirmDialog';

export default function MaterialInwardList() {
  const nav = useNavigate();
  const toast = useToast();
  const { can, fy } = useAuth();
  const [params] = useSearchParams();
  const [rows, loading] = useCollection('materialInwards');
  const { clients = [], processes = [] } = useCollections(['clients', 'processes']);
  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState({ customerId: params.get('customerId') || '', process: '', type: '', workStatus: '', dispatchStatus: '' });
  const [range, setRange] = useState({ from: '', to: '' });
  const [deleting, setDeleting] = useState(null);
  const [busy, setBusy] = useState(false);

  const [allYears, setAllYears] = useState(false);
  const filtered = useMemo(() => rows.filter((r) => {
    if (!allYears && r.fy && r.fy !== fy) return false;
    for (const [k, v] of Object.entries(filters)) if (v && r[k] !== v) return false;
    if (range.from && (r.date || '') < range.from) return false;
    if (range.to && (r.date || '') > range.to) return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return [r.inwardNo, r.customerName, r.process, r.challanNo, r.offerNo, r.location, r.type, ...(r.items || []).map((i) => i.jobDescription)]
      .some((x) => String(x || '').toLowerCase().includes(q));
  }), [rows, filters, range, search, allYears, fy]);

  const columns = [
    { key: 'location', label: 'Inward Type', render: (r) => r.location || 'Lab' },
    { key: 'type', label: 'Job Type' },
    { key: 'inwardNo', label: 'Inward No.', render: (r) => <b>{r.inwardNo}</b> },
    { key: 'date', label: 'Date', render: (r) => fmtDate(r.date) },
    { key: 'customerName', label: 'Customer' },
    { key: 'process', label: 'Process', render: (r) => <span className="chip sm">{r.process}</span> },
    { key: 'challanNo', label: 'Ch. No.', render: (r) => r.challanNo || '—' },
    { key: 'challanDate', label: 'Ch. Date', render: (r) => fmtDate(r.challanDate) },
    { key: 'totalQty', label: 'Total Qty', align: 'right', value: (r) => Number(r.totalQty) || 0, render: (r) => num(r.totalQty, 2) },
    { key: 'deliveryDate', label: 'Delivery', render: (r) => {
      const n = daysUntil(r.deliveryDate);
      return <span className="cell-stack">{fmtDate(r.deliveryDate)}{r.dispatchStatus !== 'Dispatched' && n != null && n < 0 && <Badge tone="red">Late {-n}d</Badge>}</span>;
    } },
    { key: 'authStatus', label: 'Status', value: (r) => `${r.authStatus || 'Pending'} / ${r.dispatchStatus || 'Pending'}`, render: (r) => <span className="cell-stack">
      <Badge tone={r.authStatus === 'Authorised' ? 'green' : r.authStatus === 'Rejected' ? 'red' : 'amber'}>{r.authStatus || 'Pending'}</Badge>
      <Badge tone={r.dispatchStatus === 'Dispatched' ? 'green' : r.dispatchStatus === 'Partially Dispatched' ? 'blue' : 'gray'}>{r.dispatchStatus || 'Not dispatched'}</Badge></span> },
  ];

  const remove = async () => {
    setBusy(true);
    try {
      const used = await findUsage('materialInwards', deleting);
      if (used) throw new Error(used);
      await api.remove('materialInwards', deleting.id, deleting);
      toast(`Inward ${deleting.inwardNo} deleted`); setDeleting(null);
    } catch (e) { toast(e.message, 'error'); }
    setBusy(false);
  };

  const exportHeaders = () => specOf('material-inward.csv', filtered, [
    ['Inward No', 'inwardNo'], ['Date', 'date'], ['Type', 'type'], ['Customer', 'customerName'], ['Process', 'process'], ['Challan No', 'challanNo'],
    ['Challan Date', 'challanDate'], ['Offer No', 'offerNo'], ['Offer Date', 'offerDate'], ['Location', 'location'], ['Total Qty', 'totalQty'],
    ['Required Qty', 'requiredQty'], ['Area to be Covered', 'areaToBeCovered'], ['Radiation Energy', 'radiationEnergy'], ['Inspection Agency', 'inspectionAgency'],
    ['Density', 'density'], ['Delivery Date', 'deliveryDate'], ['Sensitivity', 'sensitivity'], ['Procedure Submitted', 'procedureSubmitted'],
    ['Status', 'workStatus'], ['Dispatch', 'dispatchStatus'], ['Special Note', 'specialNote'],
  ].map(([label, k]) => ({ label, value: (r) => r[k] })));

  const exportDetails = () => {
    const lines = filtered.flatMap((r) => (r.items || []).map((it) => ({ ...it, inwardNo: r.inwardNo, date: r.date, customerName: r.customerName, process: r.process })));
    return specOf('material-inward-details.csv', lines, [
      ['Inward No', 'inwardNo'], ['Date', 'date'], ['Customer', 'customerName'], ['Process', 'process'], ['Job Description', 'jobDescription'],
      ['Info Type', 'infoType'], ['Info Type 2', 'infoType2'], ['Thickness (mm)', 'thickness'], ['Material', 'material'], ['Condition', 'condition'],
      ['Total Qty', 'totalQty'], ['Required Qty', 'requiredQty'], ['Scope', 'scope'], ['Charges', 'charges'], ['Process No', 'processNo'],
      ['Acceptance Std', 'acceptanceStd'], ['Reference Std', 'referenceStd'], ['Dispatched Qty', 'dispatchedQty'], ['Remark', 'remark'],
    ].map(([label, k]) => ({ label, value: (r) => r[k] })));
  };

  return (
    <div className="page">
      <PageHeader icon={PackageOpen} title="Material Inward" subtitle={`${filtered.length} of ${rows.length} inwards`}
        actions={can('materialInwards', 'add') && <button className="btn btn-primary" onClick={() => nav('/materialInwards/new')}><Plus size={17} /> Add Material Inward</button>} />
      <div className="print-title">Material Inward Register</div>
      <FilterBar search={search} onSearch={setSearch} values={filters} onFilter={(k, v) => setFilters((f) => ({ ...f, [k]: v }))}
        filters={[
          { name: 'customerId', label: 'Customers', options: clients.map((c) => ({ value: c.id, label: c.name })) },
          { name: 'process', label: 'Processes', options: processes.map((p) => ({ value: p.name, label: p.name })) },
          { name: 'type', label: 'Types', options: INWARD_TYPES.map((t) => ({ value: t, label: t })) },
          { name: 'workStatus', label: 'Status', options: WORK_STATUSES.map((t) => ({ value: t, label: t })) },
          { name: 'dispatchStatus', label: 'Dispatch', options: ['Pending', 'Partially Dispatched', 'Dispatched'].map((t) => ({ value: t, label: t })) },
        ]}
        dateRange={range} onDateRange={setRange}
        onReset={() => { setSearch(''); setFilters({ customerId: '', process: '', type: '', workStatus: '', dispatchStatus: '' }); setRange({ from: '', to: '' }); }}
        exportSpec={exportHeaders} onPrint={() => window.print()}>
        <label className="check small"><input type="checkbox" checked={allYears} onChange={(e) => setAllYears(e.target.checked)} /> All years</label>
        <ExportMenu getSpec={exportDetails} label="Export details" />
      </FilterBar>
      <DataTable columns={columns} rows={filtered} loading={loading} onRowClick={(r) => nav(`/materialInwards/${r.id}`)}
        totals={{ totalQty: <b>{num(filtered.reduce((s, r) => s + (Number(r.totalQty) || 0), 0), 2)}</b>, requiredQty: <b>{num(filtered.reduce((s, r) => s + (Number(r.requiredQty) || 0), 0), 2)}</b> }}
        emptyText={rows.length ? 'No inwards match your filters' : 'No material inward yet — click "Add Material Inward"'}
        actions={(r) => (
          <div className="row-actions">
            <button className="icon-btn" title="View" onClick={() => nav(`/materialInwards/${r.id}`)}><Eye size={16} /></button>
            <button className="icon-btn" title="Print inward slip" onClick={() => nav(`/materialInwards/${r.id}?print=1`)}><Printer size={16} /></button>
            {can('materialOutwards', 'add') && r.dispatchStatus !== 'Dispatched' && <button className="icon-btn ok" title="Create material outward" onClick={() => nav(`/materialOutwards/new?inward=${r.id}`)}><Truck size={16} /></button>}
            {can('materialInwards', 'edit') && <button className="icon-btn" title="Edit" onClick={() => nav(`/materialInwards/${r.id}/edit`)}><Pencil size={16} /></button>}
            {can('materialInwards', 'delete') && <button className="icon-btn bad" title="Delete" onClick={() => setDeleting(r)}><Trash2 size={16} /></button>}
          </div>
        )} />
      <ConfirmDialog open={!!deleting} onClose={() => setDeleting(null)} onConfirm={remove} busy={busy}
        title="Delete material inward?" message={`Inward ${deleting?.inwardNo} and its detail rows will be permanently deleted.`} />
    </div>
  );
}
