import { useMemo, useState } from 'react';
import { Boxes, Archive, ScrollText, AlertTriangle, PackagePlus, PackageMinus } from 'lucide-react';
import { useCollections } from '../hooks/useCollection';
import { useAuth } from '../context/AuthContext';
import { filmMovements } from '../modules/filmInstrument';
import { fyRange } from '../services/db';
import { fmtDate, num, daysUntil } from '../utils/format';
import PageHeader from '../components/ui/PageHeader';
import DataTable from '../components/ui/DataTable';
import FilterBar from '../components/ui/FilterBar';
import Badge from '../components/ui/Badge';
import StatCard from '../components/ui/StatCard';

const FILM_COLS = ['filmInwards', 'filmIssues', 'rtReports', 'filmBrands', 'films'];

/** Stock by brand + size for a period: opening, in, out, closing. */
function stockRows(d, from, to) {
  const ev = filmMovements(d);
  const keys = new Map();
  ev.forEach((e) => keys.set(`${e.brand}|${e.size}`, { brand: e.brand, size: e.size }));
  return [...keys.values()].map((k) => {
    const mine = ev.filter((e) => e.brand === k.brand && e.size === k.size);
    const before = mine.filter((e) => from && e.date < from);
    const within = mine.filter((e) => (!from || e.date >= from) && (!to || e.date <= to));
    const opening = before.reduce((s, e) => s + e.inQty - e.outQty, 0);
    const inQ = within.reduce((s, e) => s + e.inQty, 0);
    const consumed = within.filter((e) => e.type === 'RT Report').reduce((s, e) => s + e.outQty, 0);
    const other = within.filter((e) => e.type !== 'RT Report').reduce((s, e) => s + e.outQty, 0);
    const expiry = (d.filmInwards || []).filter((r) => r.filmBrand === k.brand && r.filmSize === k.size).map((r) => r.expiryDate).filter(Boolean).sort()[0];
    return { id: `${k.brand}|${k.size}`, ...k, opening, inQ, consumed, other, closing: opening + inQ - consumed - other, expiry };
  }).sort((a, b) => `${a.brand}${a.size}`.localeCompare(`${b.brand}${b.size}`));
}

const stockCols = [
  { key: 'brand', label: 'Film Brand', render: (r) => <b>{r.brand || '—'}</b> }, { key: 'size', label: 'Film Size' },
  { key: 'opening', label: 'Opening', align: 'right', render: (r) => num(r.opening) }, { key: 'inQ', label: 'Inward', align: 'right', render: (r) => num(r.inQ) },
  { key: 'consumed', label: 'Used in RT Reports', align: 'right', render: (r) => num(r.consumed) },
  { key: 'other', label: 'Issued / Damaged', align: 'right', render: (r) => num(r.other) },
  { key: 'closing', label: 'Closing Stock', align: 'right', render: (r) => <span className="cell-stack"><b>{num(r.closing)}</b>{r.closing <= 0 && <Badge tone="red">Nil</Badge>}</span> },
  { key: 'expiry', label: 'Earliest Expiry', render: (r) => { const n2 = daysUntil(r.expiry); return <span className="cell-stack">{fmtDate(r.expiry)}{n2 != null && n2 <= 60 && <Badge tone={n2 < 0 ? 'red' : 'amber'}>{n2 < 0 ? 'Expired' : `${n2}d left`}</Badge>}</span>; } },
];
const specCols = stockCols.map((c) => ({ label: c.label, value: (r) => r[c.key] }));

/** Film → Film Stock (live). */
export default function FilmStock() {
  const d = useCollections(FILM_COLS);
  const rows = useMemo(() => stockRows(d, '', ''), [d]);
  return (
    <div className="page">
      <PageHeader icon={Boxes} title="Film Stock" subtitle="Live balance: film inward + returns − films used in RT reports − issues / damage" />
      <div className="stats">
        <StatCard icon={Boxes} label="Films in stock" value={rows.reduce((s, r) => s + r.closing, 0)} tone="blue" />
        <StatCard icon={PackagePlus} label="Films received" value={rows.reduce((s, r) => s + r.inQ, 0)} tone="green" delay={0.05} />
        <StatCard icon={PackageMinus} label="Used in RT reports" value={rows.reduce((s, r) => s + r.consumed, 0)} tone="violet" delay={0.1} />
        <StatCard icon={AlertTriangle} label="Nil-stock items" value={rows.filter((r) => r.closing <= 0).length} tone="amber" delay={0.15} />
      </div>
      <FilterBar onPrint={() => window.print()} exportSpec={() => ({ filename: 'film-stock', title: 'Film Stock', rows, columns: specCols })} />
      <DataTable rows={rows} columns={stockCols} emptyText="No film movements yet — add a Film Inward" />
    </div>
  );
}

/** Report → Stock Report (period-wise opening / in / out / closing). */
export function StockReport() {
  const { fy } = useAuth();
  const d = useCollections(FILM_COLS);
  const [range, setRange] = useState(fyRange(fy));
  const rows = useMemo(() => stockRows(d, range.from, range.to), [d, range]);
  return (
    <div className="page">
      <PageHeader icon={Archive} title="Stock Report" subtitle={`Film stock from ${fmtDate(range.from)} to ${fmtDate(range.to)}`} />
      <div className="print-title">Film Stock Report — {fmtDate(range.from)} to {fmtDate(range.to)}</div>
      <FilterBar dateRange={range} onDateRange={setRange} onReset={() => setRange(fyRange(fy))} onPrint={() => window.print()}
        exportSpec={() => ({ filename: 'stock-report', title: `Stock Report ${range.from} to ${range.to}`, rows, columns: specCols })} />
      <DataTable rows={rows} columns={stockCols} emptyText="No movements in this period" />
    </div>
  );
}

/** Report → Film Ledger Report (chronological movements with running balance). */
export function FilmLedger() {
  const { fy } = useAuth();
  const d = useCollections(FILM_COLS);
  const [brand, setBrand] = useState('');
  const [size, setSize] = useState('');
  const [range, setRange] = useState(fyRange(fy));
  const rows = useMemo(() => {
    const ev = filmMovements(d).filter((e) => (!brand || e.brand === brand) && (!size || e.size === size));
    let bal = ev.filter((e) => range.from && e.date < range.from).reduce((s, e) => s + e.inQty - e.outQty, 0);
    const opening = { id: 'open', date: range.from, ref: '', type: 'Opening Balance', brand: brand || 'All', size: size || 'All', detail: '', inQty: 0, outQty: 0, balance: bal };
    return [opening, ...ev.filter((e) => (!range.from || e.date >= range.from) && (!range.to || e.date <= range.to)).map((e) => { bal += e.inQty - e.outQty; return { ...e, balance: bal }; })];
  }, [d, brand, size, range]);
  const cols = [
    { key: 'date', label: 'Date', render: (r) => fmtDate(r.date) }, { key: 'ref', label: 'Ref. No.', render: (r) => <b>{r.ref}</b> },
    { key: 'type', label: 'Type', render: (r) => <Badge tone={r.inQty ? 'green' : r.outQty ? 'amber' : 'gray'}>{r.type}</Badge> },
    { key: 'brand', label: 'Brand' }, { key: 'size', label: 'Size' }, { key: 'detail', label: 'Details' },
    { key: 'inQty', label: 'In', align: 'right', render: (r) => (r.inQty ? num(r.inQty) : '') }, { key: 'outQty', label: 'Out', align: 'right', render: (r) => (r.outQty ? num(r.outQty) : '') },
    { key: 'balance', label: 'Balance', align: 'right', render: (r) => <b>{num(r.balance)}</b> },
  ];
  return (
    <div className="page">
      <PageHeader icon={ScrollText} title="Film Ledger Report" subtitle="Every film movement with running balance" />
      <div className="print-title">Film Ledger — {brand || 'All brands'} {size || 'All sizes'} — {fmtDate(range.from)} to {fmtDate(range.to)}</div>
      <FilterBar values={{ brand, size }} onFilter={(k, v) => (k === 'brand' ? setBrand(v) : setSize(v))}
        filters={[{ name: 'brand', label: 'Brands', options: d.filmBrands.map((b) => ({ value: b.name, label: b.name })) }, { name: 'size', label: 'Sizes', options: d.films.map((b) => ({ value: b.name, label: b.name })) }]}
        dateRange={range} onDateRange={setRange} onReset={() => { setBrand(''); setSize(''); setRange(fyRange(fy)); }} onPrint={() => window.print()}
        exportSpec={() => ({ filename: 'film-ledger', title: 'Film Ledger Report', rows, columns: cols.map((c) => ({ label: c.label, value: (r) => r[c.key] })) })} />
      <DataTable rows={rows} columns={cols} pageSizes={[50, 100, 500]} emptyText="No movements" />
    </div>
  );
}
