/**
 * Referential integrity: before a record is deleted, check whether other records still use it
 * (by id for references, by name for master lookups). Deletion is blocked while it is in use.
 */
import { MODULES } from './config';
import { api } from '../services/db';
import { DOCS } from '../docs';
import { allFields } from '../docs/engine/helpers';

// References held by custom (non-generic) screens.
const EXTRA = [
  { col: 'materialInwards', field: 'customerId', ref: 'clients', label: 'Material Inward' },
  { col: 'materialInwards', field: 'process', master: 'processes', label: 'Material Inward' },
  { col: 'materialInwards', field: 'location', master: 'locations', label: 'Material Inward' },
  { col: 'materialInwards', field: 'inspectionAgency', master: 'inspectionAgencies', label: 'Material Inward' },
  { col: 'materialInwards', field: 'sensitivity', master: 'sensitivities', label: 'Material Inward' },
  { col: 'materialInwards', item: 'infoType', master: 'infoTypes', label: 'Material Inward detail' },
  { col: 'materialInwards', item: 'infoType2', master: 'infoTypes', label: 'Material Inward detail' },
  { col: 'materialInwards', item: 'material', master: 'materials', label: 'Material Inward detail' },
  { col: 'materialInwards', item: 'condition', master: 'sampleConditions', label: 'Material Inward detail' },
  { col: 'materialInwards', item: 'scope', master: 'scopes', label: 'Material Inward detail' },
  { col: 'materialInwards', item: 'acceptanceStd', master: 'acceptanceStandards', label: 'Material Inward detail' },
  { col: 'materialInwards', item: 'referenceStd', master: 'referenceStandards', label: 'Material Inward detail' },
  { col: 'materialOutwards', field: 'customerId', ref: 'clients', label: 'Material Outward' },
  { col: 'materialOutwards', field: 'inwardId', ref: 'materialInwards', label: 'Material Outward' },
  { col: 'invoices', item: 'dcId', ref: 'filmDCs', label: 'Invoice' },
  { col: 'invoices', item: 'dcId', ref: 'materialOutwards', label: 'Invoice' },
  { col: 'users', field: 'employeeId', ref: 'employees', label: 'User login' },
  { col: 'users', field: 'role', ref: 'roles', label: 'User login' },
];

function usages(target) {
  const list = [...EXTRA.filter((e) => e.ref === target || e.master === target)];
  Object.entries(MODULES).forEach(([col, m]) => m.fields.forEach((f) => {
    if (f.ref === target || f.master === target) list.push({ col, field: f.name, ref: f.ref, master: f.master, label: m.title, multi: f.type.startsWith('multi') });
  }));
  // Document types: header fields and detail-table columns
  Object.values(DOCS).forEach((d) => {
    allFields(d).forEach((f) => { if ((f.ref === target || f.master === target) && f.ref !== d.key) list.push({ col: d.key, field: f.name, ref: f.ref, master: f.master, label: d.title }); });
    (d.tables || []).forEach((t) => t.columns.forEach((c) => {
      if (c.ref === target || c.master === target) list.push({ col: d.key, item: c.key, itemsKey: t.key, ref: c.ref, master: c.master, label: `${d.title} detail` });
    }));
  });
  return list;
}

/** Returns a human message if the record is in use, otherwise null. */
export async function findUsage(col, record) {
  const checks = usages(col);
  const cache = {};
  for (const u of checks) {
    cache[u.col] ||= await api.list(u.col);
    const key = u.master ? record.name : record.id;
    if (!key) continue;
    const hit = cache[u.col].find((r) => {
      if (u.item) return (r[u.itemsKey || 'items'] || []).some((it) => it[u.item] === key);
      const v = r[u.field];
      return Array.isArray(v) ? v.includes(key) : v === key;
    });
    if (hit) {
      const n = cache[u.col].filter((r) => (u.item ? (r[u.itemsKey || 'items'] || []).some((it) => it[u.item] === key)
        : Array.isArray(r[u.field]) ? r[u.field].includes(key) : r[u.field] === key)).length;
      return `Cannot delete — it is used in ${n} ${u.label} record${n > 1 ? 's' : ''}. Mark it Inactive instead, or remove those references first.`;
    }
  }
  return null;
}
