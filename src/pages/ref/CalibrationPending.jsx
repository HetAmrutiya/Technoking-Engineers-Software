import { useMemo, useState } from 'react';
import { BadgeCheck } from 'lucide-react';
import { useCollections } from '../../hooks/useCollection';
import { fmtDate, daysUntil } from '../../utils/format';
import PageHeader from '../../components/ui/PageHeader';
import FilterBar from '../../components/ui/FilterBar';
import DataTable from '../../components/ui/DataTable';
import Badge from '../../components/ui/Badge';

/** All calibrated items (Instruments, UT and MPT equipment) with their due dates. Also used by the dashboard. */
export function calibrationItems(d) {
  return [
    ...d.equipment.filter((e) => e.status !== 'Retired').map((e) => ({ id: 'i' + e.id, source: 'Instrument', name: e.name, type: e.type, serialNo: e.serialNo, calDate: e.calibrationDate, due: e.calibrationDue })),
    ...d.utEquipments.filter((e) => e.active !== 'Inactive').map((e) => ({ id: 'u' + e.id, source: 'UT Equipment', name: e.name, type: e.type, serialNo: e.serialNo, due: e.caliDueDate })),
    ...d.mptEquipments.filter((e) => e.active !== 'Inactive').map((e) => ({ id: 'm' + e.id, source: 'MPT Equipment', name: e.name, type: e.type, serialNo: e.serialNo, due: e.caliDueDate })),
  ].map((r) => ({ ...r, days: daysUntil(r.due) }));
}
export const CAL_COLLECTIONS = ['equipment', 'utEquipments', 'mptEquipments'];

export default function CalibrationPending() {
  const d = useCollections(CAL_COLLECTIONS);
  const [within, setWithin] = useState('30');
  const [search, setSearch] = useState('');
  const rows = useMemo(() => calibrationItems(d).filter((r) => r.due && (within === 'all' || r.days <= Number(within)))
    .filter((r) => !search || `${r.name} ${r.serialNo} ${r.type}`.toLowerCase().includes(search.toLowerCase()))
    .sort((a, b) => (a.days ?? 9e9) - (b.days ?? 9e9)), [d, within, search]);
  return (
    <div className="page">
      <PageHeader icon={BadgeCheck} title="Instrument Calibration Pending List" subtitle={`${rows.length} item(s)`} />
      <div className="report-tabs no-print">
        {[['0', 'Overdue'], ['15', 'Due ≤ 15 days'], ['30', 'Due ≤ 30 days'], ['60', 'Due ≤ 60 days'], ['all', 'All']].map(([v, l]) => <button key={v} className={within === v ? 'on' : ''} onClick={() => setWithin(v)}>{l}</button>)}
      </div>
      <FilterBar search={search} onSearch={setSearch} onPrint={() => window.print()}
        exportSpec={() => ({ filename: 'calibration-pending', title: 'Instrument Calibration Pending List', rows, columns: [
          { label: 'Equipment', value: (r) => r.name }, { label: 'Category', value: (r) => r.source }, { label: 'Type', value: (r) => r.type },
          { label: 'Serial No.', value: (r) => r.serialNo }, { label: 'Equipment Date', value: (r) => r.calDate }, { label: 'Expire Date', value: (r) => r.due },
          { label: 'Days Left', value: (r) => r.days }] })} />
      <DataTable rows={rows} pageSizes={[25, 50, 100]} emptyText="Nothing due in this period"
        columns={[
          { key: 'name', label: 'Equipment', render: (r) => <b>{r.name}</b> }, { key: 'source', label: 'Category' }, { key: 'type', label: 'Type' },
          { key: 'serialNo', label: 'Serial No.' }, { key: 'calDate', label: 'Equipment Date', render: (r) => fmtDate(r.calDate) },
          { key: 'due', label: 'Expire Date', render: (r) => fmtDate(r.due) },
          { key: 'days', label: 'Status', render: (r) => <Badge tone={r.days < 0 ? 'red' : r.days <= 30 ? 'amber' : 'green'}>{r.days < 0 ? `Overdue ${-r.days}d` : `${r.days} days left`}</Badge> },
        ]} />
    </div>
  );
}
