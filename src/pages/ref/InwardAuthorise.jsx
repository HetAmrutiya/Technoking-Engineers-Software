import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ClipboardCheck, Check, X, Eye, RotateCcw } from 'lucide-react';
import { useCollection } from '../../hooks/useCollection';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { api } from '../../services/db';
import { fmtDate, num } from '../../utils/format';
import PageHeader from '../../components/ui/PageHeader';
import FilterBar from '../../components/ui/FilterBar';
import DataTable from '../../components/ui/DataTable';
import Badge from '../../components/ui/Badge';
import Modal from '../../components/ui/Modal';

/** Inward Authorise: a supervisor reviews new inwards and authorises (or rejects) them before testing starts. */
export default function InwardAuthorise() {
  const nav = useNavigate();
  const toast = useToast();
  const { user, can } = useAuth();
  const [rows] = useCollection('materialInwards');
  const [tab, setTab] = useState('Pending');
  const [search, setSearch] = useState('');
  const [rejecting, setRejecting] = useState(null);
  const [reason, setReason] = useState('');
  const status = (r) => r.authStatus || 'Pending';
  const list = useMemo(() => rows.filter((r) => status(r) === tab && (!search || `${r.inwardNo} ${r.customerName} ${r.process}`.toLowerCase().includes(search.toLowerCase()))), [rows, tab, search]);
  const counts = ['Pending', 'Authorised', 'Rejected'].map((s) => [s, rows.filter((r) => status(r) === s).length]);
  const act = async (r, authStatus, remark = '') => {
    try {
      await api.update('materialInwards', r.id, { authStatus, authBy: user.username, authOn: new Date().toISOString(), authRemark: remark }, user);
      toast(`Inward ${r.inwardNo} ${authStatus.toLowerCase()}`);
    } catch (e) { toast(e.message, 'error'); }
  };
  const editable = can('inwardAuthorise', 'edit');

  return (
    <div className="page">
      <PageHeader icon={ClipboardCheck} title="Inward Authorise" subtitle="Authorise inwards before worksheets and reports are prepared" />
      <div className="report-tabs no-print">{counts.map(([s, c]) => <button key={s} className={tab === s ? 'on' : ''} onClick={() => setTab(s)}>{s} <span className="tab-count">{c}</span></button>)}</div>
      <FilterBar search={search} onSearch={setSearch}
        exportSpec={() => ({ filename: 'inward-authorise', title: `Inward Authorise — ${tab}`, rows: list, columns: [
          { label: 'Inward No.', value: (r) => r.inwardNo }, { label: 'Date', value: (r) => r.date }, { label: 'Customer', value: (r) => r.customerName },
          { label: 'Process', value: (r) => r.process }, { label: 'Total Qty', value: (r) => r.totalQty }, { label: 'Status', value: status },
          { label: 'By', value: (r) => r.authBy }, { label: 'Remark', value: (r) => r.authRemark }] })} />
      <DataTable rows={list} onRowClick={(r) => nav(`/materialInwards/${r.id}`)} emptyText={`No ${tab.toLowerCase()} inwards`}
        columns={[
          { key: 'inwardNo', label: 'Inward No.', render: (r) => <b>{r.inwardNo}</b> }, { key: 'date', label: 'Date', render: (r) => fmtDate(r.date) },
          { key: 'type', label: 'Job Type' }, { key: 'customerName', label: 'Customer' }, { key: 'process', label: 'Process' },
          { key: 'challanNo', label: 'Ch. No.', render: (r) => r.challanNo || '—' },
          { key: 'totalQty', label: 'Total Qty', align: 'right', render: (r) => num(r.totalQty, 2) },
          { key: 'authStatus', label: 'Status', render: (r) => <span className="cell-stack"><Badge tone={status(r) === 'Authorised' ? 'green' : status(r) === 'Rejected' ? 'red' : 'amber'}>{status(r)}</Badge>{r.authBy && <small className="muted">{r.authBy} · {fmtDate(r.authOn)}</small>}</span> },
        ]}
        actions={(r) => (
          <div className="row-actions">
            <button className="icon-btn" title="View" onClick={() => nav(`/materialInwards/${r.id}`)}><Eye size={16} /></button>
            {editable && status(r) !== 'Authorised' && <button className="icon-btn ok" title="Authorise" onClick={() => act(r, 'Authorised')}><Check size={16} /></button>}
            {editable && status(r) === 'Pending' && <button className="icon-btn bad" title="Reject" onClick={() => { setRejecting(r); setReason(''); }}><X size={16} /></button>}
            {editable && status(r) !== 'Pending' && <button className="icon-btn" title="Move back to pending" onClick={() => act(r, 'Pending')}><RotateCcw size={16} /></button>}
          </div>
        )} />
      <Modal open={!!rejecting} onClose={() => setRejecting(null)} title={`Reject inward ${rejecting?.inwardNo}`} size="sm"
        footer={<><button className="btn btn-ghost" onClick={() => setRejecting(null)}>Cancel</button>
          <button className="btn btn-danger" disabled={!reason.trim()} onClick={async () => { await act(rejecting, 'Rejected', reason.trim()); setRejecting(null); }}>Reject</button></>}>
        <div className="field"><label>Reason<em>*</em></label><textarea rows={3} value={reason} onChange={(e) => setReason(e.target.value)} /></div>
      </Modal>
    </div>
  );
}
