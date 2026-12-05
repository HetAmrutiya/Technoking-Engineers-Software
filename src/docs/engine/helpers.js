import { today } from '../../utils/format';

export const rid = () => Math.random().toString(36).slice(2, 10);
export const byName = (rows = [], name) => rows.find((r) => r.name === name);
export const byId = (rows = [], id) => rows.find((r) => r.id === id);
export const n = (v) => Number(v) || 0;

/** All fields of a document config (sections + footer). */
export const allFields = (cfg) => [...(cfg.sections || []), ...(cfg.footer || [])].flatMap((s) => s.fields);

export const emptyRow = (table) => {
  const r = { _id: rid() };
  table.columns.forEach((c) => { if (c.default !== undefined) r[c.key] = c.default; });
  return r;
};

export function emptyDoc(cfg, ctx) {
  const d = {};
  allFields(cfg).forEach((f) => {
    if (f.default === 'today') d[f.name] = today();
    else if (f.default !== undefined) d[f.name] = f.default;
    if (f.type === 'labelled' && f.defaultLabel) d[f.labelName] = f.defaultLabel;
    if (['multiref', 'multilookup', 'multiselect', 'files'].includes(f.type)) d[f.name] = d[f.name] || [];
  });
  (cfg.tables || []).forEach((t) => { d[t.key] = t.startRows === 0 ? [] : [emptyRow(t)]; });
  return { ...d, ...(cfg.defaults?.(ctx) || {}) };
}

const isEmpty = (v) => v === undefined || v === null || v === '' || (Array.isArray(v) && v.length === 0);

/** Required-field and row validation. Returns { field: message, _tables: {key: msg} }. */
export function validateDoc(cfg, doc, ctx) {
  const errs = {};
  allFields(cfg).forEach((f) => {
    if (f.show && !f.show(doc, ctx)) return;
    if (f.required && !f.auto && isEmpty(doc[f.name])) errs[f.name] = `${f.label} is required`;
    if (f.type === 'email' && doc[f.name] && !/^\S+@\S+\.\S+$/.test(doc[f.name])) errs[f.name] = 'Invalid email';
  });
  (cfg.tables || []).forEach((t) => {
    if (t.show && !t.show(doc, ctx)) return;
    const rows = (doc[t.key] || []).filter((r) => !rowIsBlank(t, r));
    if (t.minRows && rows.length < t.minRows) { errs[`_t_${t.key}`] = `Add at least ${t.minRows} row(s) in ${t.title}.`; return; }
    rows.forEach((r, i) => {
      const missing = t.columns.filter((c) => c.req && isEmpty(r[c.key])).map((c) => labelOf(c, doc));
      if (missing.length) errs[`_t_${t.key}`] = `${t.title} row ${i + 1}: ${missing.join(', ')} required.`;
    });
  });
  return { ...errs, ...(cfg.validate?.(doc, ctx) || {}) };
}

export const rowIsBlank = (t, r) => t.columns.filter((c) => !c.readOnly).every((c) => isEmpty(r[c.key]) || r[c.key] === c.default);
export const labelOf = (c, doc) => (c.labelFrom && doc?.[c.labelFrom]) || c.label;

/** Strips blank rows and helper keys before saving. */
export function cleanDoc(cfg, doc) {
  const out = { ...doc };
  delete out.id; delete out.createdAt; delete out.updatedAt;
  (cfg.tables || []).forEach((t) => { out[t.key] = (doc[t.key] || []).filter((r) => !rowIsBlank(t, r)); });
  Object.keys(out).forEach((k) => { if (k.startsWith('__')) delete out[k]; if (typeof out[k] === 'string') out[k] = out[k].trim(); });
  return out;
}
