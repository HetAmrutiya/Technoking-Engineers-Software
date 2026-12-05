import { toOptions } from './labels';

/** Collections a list of fields needs loaded (references and master lookups). */
export const refColsOf = (fields) => [...new Set(fields.flatMap((f) => [f.ref, f.master]).filter(Boolean))];

/**
 * Dropdown options for a field.
 * - ref / multiref: [{ value: id, label }] from the referenced collection, filtered by `dependsOn`
 *   (e.g. State options limited to the selected Country) and without inactive master records.
 * - lookup / multilookup: [{ value: name, label: name }] from an active master list.
 */
export function fieldOptions(f, refRows, data = {}) {
  if (f.ref) {
    let rows = refRows[f.ref] || [];
    if (f.dependsOn && data[f.dependsOn.field]) rows = rows.filter((r) => r[f.dependsOn.key] === data[f.dependsOn.field]);
    rows = rows.filter((r) => r.active !== 'Inactive' || r.id === data[f.name] || (data[f.name] || []).includes?.(r.id));
    if (f.filter) rows = rows.filter((r) => r.id === data[f.name] || f.filter(r, data));
    return toOptions(f.ref, rows);
  }
  if (f.master) {
    return (refRows[f.master] || []).filter((r) => r.active !== 'Inactive' && (!f.filter || f.filter(r, data)))
      .map((r) => r.name).filter(Boolean)
      .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
      .map((n) => ({ value: n, label: n }));
  }
  return [];
}

/** Fields whose options depend on `name` (cleared when it changes). */
export const dependentsOf = (fields, name) => fields.filter((f) => f.dependsOn?.field === name).map((f) => f.name);
