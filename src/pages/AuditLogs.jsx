import { specOf } from '../utils/exporter';
import { useMemo, useState } from 'react';
import { History } from 'lucide-react';
import { useCollection } from '../hooks/useCollection';
import { MODULES } from '../modules/config';
import { downloadCSV } from '../utils/format';
import PageHeader from '../components/ui/PageHeader';
import FilterBar from '../components/ui/FilterBar';
import DataTable from '../components/ui/DataTable';
import Badge from '../components/ui/Badge';

const NAMES = { materialInwards: 'Material Inward', materialOutwards: 'Material Outward', invoices: 'Invoice', users: 'User', roles: 'Role', settings: 'Settings' };
const nameOf = (c) => NAMES[c] || MODULES[c]?.title || c;

/** Who created, changed or deleted what, and when. */
export default function AuditLogs() {
  const [rows, loading] = useCollection('auditLogs');
  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState({ action: '', collection: '', user: '' });
  const [range, setRange] = useState({ from: '', to: '' });
  const users = [...new Set(rows.map((r) => r.user).filter(Boolean))];
  const cols = [...new Set(rows.map((r) => r.collection))];
  const filtered = useMemo(() => rows.filter((r) => {
    for (const [k, v] of Object.entries(filters)) if (v && r[k] !== v) return false;
    const day = (r.at || '').slice(0, 10);
    if (range.from && day < range.from) return false;
    if (range.to && day > range.to) return false;
    const q = search.toLowerCase();
    return !q || [r.label, r.user, nameOf(r.collection)].some((x) => String(x || '').toLowerCase().includes(q));
  }), [rows, filters, range, search]);

  return (
    <div className="page">
      <PageHeader icon={History} title="Audit Log" subtitle="Every create, update and delete is recorded automatically" />
      <FilterBar search={search} onSearch={setSearch} values={filters} onFilter={(k, v) => setFilters((f) => ({ ...f, [k]: v }))}
        filters={[
          { name: 'action', label: 'Actions', options: ['Created', 'Updated', 'Saved', 'Deleted'].map((a) => ({ value: a, label: a })) },
          { name: 'collection', label: 'Modules', options: cols.map((c) => ({ value: c, label: nameOf(c) })) },
          { name: 'user', label: 'Users', options: users.map((u) => ({ value: u, label: u })) },
        ]}
        dateRange={range} onDateRange={setRange} onReset={() => { setSearch(''); setFilters({ action: '', collection: '', user: '' }); setRange({ from: '', to: '' }); }}
        exportSpec={() => specOf('audit-log.csv', filtered, [['Time', 'at'], ['User', 'user'], ['Action', 'action'], ['Module', 'collection'], ['Record', 'label'], ['Record ID', 'docId']].map(([label, k]) => ({ label, value: (r) => (k === 'collection' ? nameOf(r[k]) : r[k]) })))} />
      <DataTable rows={filtered} loading={loading} pageSizes={[25, 50, 100]} emptyText="No activity recorded yet"
        columns={[
          { key: 'at', label: 'Time', render: (r) => new Date(r.at).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) },
          { key: 'user', label: 'User', render: (r) => <b>{r.user || '—'}</b> },
          { key: 'action', label: 'Action', render: (r) => <Badge tone={r.action === 'Deleted' ? 'red' : r.action === 'Created' ? 'green' : 'blue'}>{r.action}</Badge> },
          { key: 'collection', label: 'Module', value: (r) => nameOf(r.collection), render: (r) => nameOf(r.collection) },
          { key: 'label', label: 'Record', render: (r) => r.label || <span className="faint">{r.docId}</span> },
        ]} />
    </div>
  );
}
