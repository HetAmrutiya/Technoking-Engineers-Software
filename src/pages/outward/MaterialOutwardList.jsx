import { specOf } from '../../utils/exporter';
import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Truck, Plus, Eye, Pencil, Trash2, Printer } from 'lucide-react';
import { useCollection, useCollections } from '../../hooks/useCollection';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { api } from '../../services/db';
import { syncInwardDispatch } from '../../utils/inward';
import { fmtDate, num, downloadCSV } from '../../utils/format';
import { labelMap } from '../../modules/labels';
import PageHeader from '../../components/ui/PageHeader';
import FilterBar from '../../components/ui/FilterBar';
import DataTable from '../../components/ui/DataTable';
import Badge from '../../components/ui/Badge';
import Modal from '../../components/ui/Modal';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import DocHeader from '../../components/DocHeader';

export default function MaterialOutwardList() {
  const nav = useNavigate();
  const toast = useToast();
  const { can } = useAuth();
  const [params, setParams] = useSearchParams();
  const [rows, loading] = useCollection('materialOutwards');
  const { clients = [], inspectionReports = [], settings = [] } = useCollections(['clients', 'inspectionReports', 'settings']);
  const reportLabels = labelMap('inspectionReports', inspectionReports);
  const company = settings.find((s) => s.id === 'company') || {};
  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState({ customerId: '', status: '' });
  const [range, setRange] = useState({ from: '', to: '' });
  const [viewing, setViewing] = useState(null);
  const [deleting, setDeleting] = useState(null);

  useEffect(() => { const v = params.get('view'); if (v && rows.length) { setViewing(rows.find((r) => r.id === v) || null); setParams({}, { replace: true }); } }, [rows]); // eslint-disable-line

  const filtered = useMemo(() => rows.filter((r) => {
    for (const [k, v] of Object.entries(filters)) if (v && r[k] !== v) return false;
    if (range.from && (r.date || '') < range.from) return false;
    if (range.to && (r.date || '') > range.to) return false;
    const q = search.toLowerCase();
    return !q || [r.outwardNo, r.inwardNo, r.customerName, r.dcNo, r.vehicleNo, r.receivedBy].some((x) => String(x || '').toLowerCase().includes(q));
  }), [rows, filters, range, search]);

  const columns = [
    { key: 'outwardNo', label: 'Outward No.', render: (r) => <b>{r.outwardNo}</b> },
    { key: 'date', label: 'Date', render: (r) => fmtDate(r.date) },
    { key: 'customerName', label: 'Customer' },
    { key: 'inwardNo', label: 'Inward No.' },
    { key: 'dcNo', label: 'DC No.', render: (r) => r.dcNo || '—' },
    { key: 'vehicleNo', label: 'Vehicle', render: (r) => r.vehicleNo || '—' },
    { key: 'totalDispatched', label: 'Qty', align: 'right', value: (r) => Number(r.totalDispatched) || 0, render: (r) => num(r.totalDispatched, 2) },
    { key: 'status', label: 'Status', render: (r) => <Badge tone={r.status === 'Cancelled' ? 'red' : 'green'}>{r.status}</Badge> },
  ];

  const remove = async () => {
    try {
      await api.remove('materialOutwards', deleting.id, deleting);
      await syncInwardDispatch(deleting.inwardId);
      toast(`Outward ${deleting.outwardNo} deleted — inward balance restored`); setDeleting(null);
    } catch (e) { toast(e.message, 'error'); }
  };
  const print = () => { document.body.classList.add('printing-doc'); window.print(); setTimeout(() => document.body.classList.remove('printing-doc'), 500); };

  return (
    <div className="page">
      <PageHeader icon={Truck} title="Material DC" subtitle={`${filtered.length} of ${rows.length} dispatches`}
        actions={can('materialOutwards', 'add') && <button className="btn btn-primary" onClick={() => nav('/materialOutwards/new')}><Plus size={17} /> Add Material DC</button>} />
      <div className="print-title">Material DC Register</div>
      <FilterBar search={search} onSearch={setSearch} values={filters} onFilter={(k, v) => setFilters((f) => ({ ...f, [k]: v }))}
        filters={[{ name: 'customerId', label: 'Customers', options: clients.map((c) => ({ value: c.id, label: c.name })) },
          { name: 'status', label: 'Status', options: ['Dispatched', 'Cancelled'].map((s) => ({ value: s, label: s })) }]}
        dateRange={range} onDateRange={setRange} onReset={() => { setSearch(''); setFilters({ customerId: '', status: '' }); setRange({ from: '', to: '' }); }}
        onPrint={() => window.print()}
        exportSpec={() => specOf('material-outward.csv', filtered.flatMap((r) => (r.items || []).map((i) => ({ ...r, ...i }))), [
          ['Outward No', 'outwardNo'], ['Date', 'date'], ['Customer', 'customerName'], ['Inward No', 'inwardNo'], ['DC No', 'dcNo'], ['Vehicle', 'vehicleNo'],
          ['Job Description', 'jobDescription'], ['Dispatch Qty', 'dispatchQty'], ['Received By', 'receivedBy'], ['Status', 'status'],
        ].map(([label, k]) => ({ label, value: (r) => r[k] })))} />
      <DataTable columns={columns} rows={filtered} loading={loading} onRowClick={setViewing}
        emptyText={rows.length ? 'No outwards match your filters' : 'No material outward yet'}
        actions={(r) => (
          <div className="row-actions">
            <button className="icon-btn" title="View / print challan" onClick={() => setViewing(r)}><Eye size={16} /></button>
            {can('materialOutwards', 'edit') && <button className="icon-btn" title="Edit" onClick={() => nav(`/materialOutwards/${r.id}/edit`)}><Pencil size={16} /></button>}
            {can('materialOutwards', 'delete') && <button className="icon-btn bad" title="Delete" onClick={() => setDeleting(r)}><Trash2 size={16} /></button>}
          </div>
        )} />

      <Modal open={!!viewing} onClose={() => setViewing(null)} size="xl" title={viewing?.outwardNo} subtitle="Delivery challan"
        footer={<><button className="btn btn-ghost" onClick={() => setViewing(null)}>Close</button><button className="btn btn-primary" onClick={print}><Printer size={16} /> Print / Save PDF</button></>}>
        {viewing && (
          <div className="print-doc doc">
            <DocHeader company={company} title="DELIVERY CHALLAN" meta={[['Outward No.', viewing.outwardNo], ['Date', fmtDate(viewing.date)], ['Our DC No.', viewing.dcNo]]} />
            <div className="doc-grid">
              <table className="doc-kv"><tbody>
                <tr><th>Customer</th><td>{viewing.customerName}</td></tr><tr><th>Against Inward</th><td>{viewing.inwardNo}</td></tr>
                <tr><th>Reports enclosed</th><td>{(viewing.reportIds || []).map((x) => reportLabels[x]).filter(Boolean).join(', ') || '—'}</td></tr>
              </tbody></table>
              <table className="doc-kv"><tbody>
                <tr><th>Vehicle No.</th><td>{viewing.vehicleNo || '—'}</td></tr><tr><th>Dispatched through</th><td>{viewing.dispatchedThrough || '—'}</td></tr>
                <tr><th>Status</th><td>{viewing.status}</td></tr>
              </tbody></table>
            </div>
            <table className="doc-table">
              <thead><tr><th>#</th><th>Job Description</th><th>Inward Qty</th><th>Dispatched Now</th></tr></thead>
              <tbody>{(viewing.items || []).map((i, k) => <tr key={i.itemId}><td>{k + 1}</td><td>{i.jobDescription}</td><td>{num(i.totalQty, 2)}</td><td><b>{num(i.dispatchQty, 2)}</b></td></tr>)}</tbody>
            </table>
            {viewing.remarks && <p className="doc-note">{viewing.remarks}</p>}
            <div className="doc-sign"><div><span>Prepared by</span><b>{viewing.createdBy}</b></div><div><span>Received by</span><b>{viewing.receivedBy || ' '}</b></div><div><span>Authorised signatory</span><b>&nbsp;</b></div></div>
          </div>
        )}
      </Modal>
      <ConfirmDialog open={!!deleting} onClose={() => setDeleting(null)} onConfirm={remove}
        title="Delete material outward?" message={`Outward ${deleting?.outwardNo} will be deleted and its quantities returned to the inward balance.`} />
    </div>
  );
}
