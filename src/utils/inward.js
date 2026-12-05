import { api } from '../services/db';
import { num } from './format';

export const INWARD_TYPES = ['Casting', 'Fabrication'];
export const WORK_STATUSES = ['Received', 'Under Inspection', 'Inspection Completed', 'On Hold'];
export const RADIATION = ['Gamma Rays', 'X-Rays'];

export const newItem = () => ({
  id: Math.random().toString(36).slice(2, 10), jobDescription: '', infoType: '', infoType2: '', thickness: '', material: '', condition: '',
  totalQty: '', requiredQty: '', reqManual: false, scope: '', charges: '', processNo: '', acceptanceStd: '', referenceStd: '', remark: '', dispatchedQty: 0,
});

/** Required qty suggested from the scope's coverage %, e.g. 40 joints at 10% → 4. */
export function suggestedRequired(item, scopes) {
  const sc = scopes.find((s) => s.name === item.scope);
  const pct = Number(sc?.percent);
  const total = Number(item.totalQty) || 0;
  if (!sc || !pct || !total) return null;
  return Math.max(1, Math.ceil((total * pct) / 100));
}

/**
 * Totals for the detail table.
 * Area to be covered = sum of Required Qty, broken down by the unit of each row's Info. Type (Joint, Nos, Inch-Dia…).
 */
export function inwardTotals(items, infoTypes = []) {
  const totalQty = items.reduce((s, i) => s + (Number(i.totalQty) || 0), 0);
  const requiredQty = items.reduce((s, i) => s + (Number(i.requiredQty) || 0), 0);
  const charges = items.reduce((s, i) => s + (Number(i.requiredQty) || 0) * (Number(i.charges) || 0), 0);
  const byUnit = {};
  items.forEach((i) => {
    const q = Number(i.requiredQty) || 0;
    if (!q) return;
    const unit = infoTypes.find((t) => t.name === i.infoType)?.unit || i.infoType || 'Qty';
    byUnit[unit] = (byUnit[unit] || 0) + q;
  });
  const area = Object.entries(byUnit).map(([u, q]) => `${num(q, 2)} ${u}`).join(' + ') || '0';
  return { totalQty, requiredQty, charges, area, byUnit };
}

export const balanceOf = (item) => Math.max(0, (Number(item.totalQty) || 0) - (Number(item.dispatchedQty) || 0));

/** Recomputes dispatched quantities and dispatch status of an inward from all its outwards. */
export async function syncInwardDispatch(inwardId) {
  const inw = await api.get('materialInwards', inwardId);
  if (!inw) return;
  const outs = (await api.list('materialOutwards')).filter((o) => o.inwardId === inwardId && o.status !== 'Cancelled');
  const sent = {};
  outs.forEach((o) => (o.items || []).forEach((it) => { sent[it.itemId] = (sent[it.itemId] || 0) + (Number(it.dispatchQty) || 0); }));
  const items = (inw.items || []).map((it) => ({ ...it, dispatchedQty: sent[it.id] || 0 }));
  const total = items.reduce((s, i) => s + (Number(i.totalQty) || 0), 0);
  const done = items.reduce((s, i) => s + (Number(i.dispatchedQty) || 0), 0);
  const dispatchStatus = done <= 0 ? 'Pending' : done >= total ? 'Dispatched' : 'Partially Dispatched';
  await api.update('materialInwards', inwardId, { items, dispatchedTotal: done, dispatchStatus });
}
