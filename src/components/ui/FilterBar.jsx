import { Search, X, Printer, CalendarRange } from 'lucide-react';
import ExportMenu from './ExportMenu';

/**
 * filters: [{ name, label, options: [{value,label}] }]
 */
export default function FilterBar({ search, onSearch, filters = [], values = {}, onFilter, dateRange, onDateRange, exportSpec, onPrint, onReset, children }) {
  const active = Object.values(values).some(Boolean) || search || dateRange?.from || dateRange?.to;
  return (
    <div className="filterbar no-print">
      {onSearch && (
        <div className="search">
          <Search size={16} />
          <input placeholder="Search…" value={search} onChange={(e) => onSearch(e.target.value)} />
          {search && <button onClick={() => onSearch('')} aria-label="Clear"><X size={14} /></button>}
        </div>
      )}
      {filters.map((f) => (
        <select key={f.name} value={values[f.name] || ''} onChange={(e) => onFilter(f.name, e.target.value)} className={values[f.name] ? 'on' : ''}>
          <option value="">All {f.label}</option>
          {f.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      ))}
      {onDateRange && (
        <div className="daterange">
          <CalendarRange size={15} />
          <input type="date" value={dateRange.from || ''} onChange={(e) => onDateRange({ ...dateRange, from: e.target.value })} aria-label="From date" />
          <span>→</span>
          <input type="date" value={dateRange.to || ''} onChange={(e) => onDateRange({ ...dateRange, to: e.target.value })} aria-label="To date" />
        </div>
      )}
      {active && onReset && <button className="btn btn-ghost btn-sm" onClick={onReset}><X size={14} /> Reset</button>}
      <div className="grow" />
      {children}
      {exportSpec && <ExportMenu getSpec={exportSpec} />}
      {onPrint && <button className="btn btn-soft btn-sm" onClick={onPrint}><Printer size={15} /> Print</button>}
    </div>
  );
}
