import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  PackageOpen, ClipboardList, Microscope, Plus, Trash2, Copy, Save, ArrowLeft, Loader2, Factory, Flame, Calculator,
} from 'lucide-react';
import { useCollections } from '../../hooks/useCollection';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { api, generateNumber } from '../../services/db';
import { today, inr, num } from '../../utils/format';
import { fieldOptions } from '../../modules/lookups';
import Field from '../../components/ui/Field';
import PageHeader from '../../components/ui/PageHeader';
import Modal from '../../components/ui/Modal';
import RecordForm, { emptyRecord } from '../../components/crud/RecordForm';
import { MODULES } from '../../modules/config';
import { validate } from '../../components/crud/RecordForm';
import { INWARD_TYPES, WORK_STATUSES, RADIATION, newItem, suggestedRequired, inwardTotals } from '../../utils/inward';

const OTHER = [
  { name: 'procedureNo', label: 'Procedure No.', type: 'lookup', master: 'procedures' },
  { name: 'poNo', label: 'Customer PO No.', type: 'text' },
  { name: 'poDate', label: 'PO Date', type: 'date' },
  { name: 'contactPerson', label: 'Contact Person', type: 'text' },
  { name: 'contactNo', label: 'Contact No.', type: 'tel' },
  { name: 'drawingNo', label: 'Drawing No.', type: 'text' },
  { name: 'remark', label: 'Remark', type: 'textarea', span: 2 },
];

const MASTERS = ['clients', 'processes', 'locations', 'infoTypes', 'materials', 'sampleConditions', 'scopes',
  'acceptanceStandards', 'referenceStandards', 'inspectionAgencies', 'sensitivities', 'procedures', 'countries', 'states', 'cities'];

const BASIC = [
  { name: 'inwardNo', label: 'Inward No.', type: 'text', auto: true },
  { name: 'date', label: 'Date', type: 'date', required: true },
  { name: 'customerId', label: 'Customer', type: 'ref', ref: 'clients', required: true, searchable: true, span: 2, quickAdd: true },
  { name: 'process', label: 'Process', type: 'lookup', master: 'processes', required: true },
  { name: 'location', label: 'Location', type: 'lookup', master: 'locations' },
  { name: 'challanNo', label: 'Challan No.', type: 'text' },
  { name: 'challanDate', label: 'Challan Date', type: 'date' },
  { name: 'offerNo', label: 'Offer No.', type: 'text' },
  { name: 'offerDate', label: 'Offer Date', type: 'date' },
  { name: 'offerFile', label: 'Upload Offer', type: 'file', span: 2, accept: '.pdf,image/*,.doc,.docx,.xls,.xlsx' },
];
const EXTRA = [
  { name: 'inspectionAgency', label: 'Inspection Agency', type: 'text' },
  { name: 'density', label: 'Density', type: 'text', placeholder: 'e.g. 2.0 – 4.0' },
  { name: 'deliveryDate', label: 'Delivery Date', type: 'date' },
  { name: 'sensitivity', label: 'Sensitivity', type: 'lookup', master: 'sensitivities', quickAdd: true },
  { name: 'workStatus', label: 'Inspection Status', type: 'select', options: WORK_STATUSES },
  { name: 'specialNote', label: 'Special Note', type: 'textarea', span: 2 },
];

// Columns of the Material Inward Detail table
const COLS = [
  { key: 'jobDescription', label: 'Job Description', w: 220, type: 'text', req: true },
  { key: 'infoType', label: 'Info. Type', w: 140, master: 'infoTypes' },
  { key: 'infoType2', label: 'Info. Type 2', w: 140, master: 'infoTypes' },
  { key: 'thickness', label: 'Thickness (mm)', w: 100, type: 'number' },
  { key: 'material', label: 'Material', w: 160, master: 'materials' },
  { key: 'condition', label: 'Condition of Sample', w: 150, master: 'sampleConditions' },
  { key: 'totalQty', label: 'Total Qty.', w: 90, type: 'number', req: true },
  { key: 'scope', label: 'Scope', w: 110, master: 'scopes' },
  { key: 'requiredQty', label: 'Required Qty.', w: 100, type: 'number' },
  { key: 'charges', label: 'Charges (₹/unit)', w: 110, type: 'number' },
  { key: 'processNo', label: 'Process No.', w: 120, type: 'text' },
  { key: 'acceptanceStd', label: 'Acceptance Standard', w: 190, master: 'acceptanceStandards' },
  { key: 'referenceStd', label: 'Reference Standard', w: 170, master: 'referenceStandards' },
  { key: 'remark', label: 'Remark', w: 180, type: 'text' },
];

export default function MaterialInwardForm() {
  const { id } = useParams();
  const nav = useNavigate();
  const toast = useToast();
  const { user, can } = useAuth();
  const refs = useCollections(MASTERS);
  const [form, setForm] = useState({ type: 'Casting', date: today(), procedureSubmitted: 'No', workStatus: 'Received' });
  const [quick, setQuick] = useState(null);
  const [otherOpen, setOtherOpen] = useState(false);
  const [items, setItems] = useState([newItem()]);
  const [errors, setErrors] = useState({});
  const [rowErrors, setRowErrors] = useState({});
  const [loading, setLoading] = useState(!!id);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!id) return;
    api.get('materialInwards', id).then((r) => {
      if (!r) { toast('Inward not found', 'error'); nav('/materialInwards'); return; }
      const { items: its, ...rest } = r;
      setForm(rest); setItems(its?.length ? its : [newItem()]); setLoading(false);
    });
  }, [id]); // eslint-disable-line

  const totals = useMemo(() => inwardTotals(items, refs.infoTypes || []), [items, refs.infoTypes]);
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const setItem = (idx, key, value) => setItems((list) => list.map((it, i) => {
    if (i !== idx) return it;
    const next = { ...it, [key]: value };
    if (key === 'requiredQty') next.reqManual = value !== '';
    if ((key === 'totalQty' || key === 'scope') && !next.reqManual) {
      const s = suggestedRequired(next, refs.scopes || []);
      if (s != null) next.requiredQty = s;
    }
    return next;
  }));
  const addRow = () => setItems((l) => [...l, newItem()]);
  const dupRow = (i) => setItems((l) => [...l.slice(0, i + 1), { ...l[i], id: newItem().id, dispatchedQty: 0 }, ...l.slice(i + 1)]);
  const delRow = (i) => setItems((l) => (l.length === 1 ? [newItem()] : l.filter((_, j) => j !== i)));

  const optionsFor = (master) => fieldOptions({ master }, refs);

  const submit = async (e) => {
    e?.preventDefault();
    const errs = validate([...BASIC, ...EXTRA], form);
    const rErr = {};
    const filled = items.filter((it) => it.jobDescription || it.totalQty);
    if (!filled.length) errs._items = 'Add at least one material detail row.';
    filled.forEach((it) => {
      const e2 = [];
      if (!it.jobDescription?.trim()) e2.push('job description');
      if (!(Number(it.totalQty) > 0)) e2.push('total qty');
      if (Number(it.requiredQty) > Number(it.totalQty)) e2.push('required qty exceeds total');
      if (Number(it.totalQty) < Number(it.dispatchedQty || 0)) e2.push(`total qty below already dispatched (${it.dispatchedQty})`);
      if (e2.length) rErr[it.id] = e2.join(', ');
    });
    setErrors(errs); setRowErrors(rErr);
    if (Object.keys(errs).length || Object.keys(rErr).length) { toast('Please correct the highlighted fields.', 'error'); return; }

    setBusy(true);
    try {
      const customer = (refs.clients || []).find((c) => c.id === form.customerId);
      const data = {
        ...form,
        customerName: customer?.name || '',
        items: filled.map((it) => ({ ...it, jobDescription: it.jobDescription.trim(), totalQty: Number(it.totalQty) || 0,
          requiredQty: Number(it.requiredQty) || 0, thickness: it.thickness === '' ? '' : Number(it.thickness), charges: Number(it.charges) || 0 })),
        totalQty: totals.totalQty, requiredQty: totals.requiredQty, areaToBeCovered: form.areaManual ? form.areaToBeCovered : totals.area, estimatedCharges: totals.charges,
        radiationEnergy: form.process === 'RT' || form.radiationEnergy ? form.radiationEnergy || '' : '',
      };
      delete data.id; delete data.createdAt; delete data.updatedAt;
      let savedId = id;
      if (id) {
        const done = data.items.reduce((s, i) => s + (Number(i.dispatchedQty) || 0), 0);
        data.dispatchStatus = done <= 0 ? 'Pending' : done >= data.totalQty ? 'Dispatched' : 'Partially Dispatched';
        await api.update('materialInwards', id, data, user);
        toast(`Inward ${data.inwardNo} updated`);
      } else {
        data.inwardNo = await generateNumber('IN', 'inward');
        data.dispatchStatus = 'Pending'; data.dispatchedTotal = 0; data.authStatus = 'Pending';
        savedId = await api.create('materialInwards', data, user);
        toast(`Material Inward ${data.inwardNo} saved`);
      }
      nav(e?.nativeEvent?.submitter?.dataset?.next === 'new' ? '/materialInwards/new?fresh=' + Date.now() : `/materialInwards/${savedId}`);
      if (e?.nativeEvent?.submitter?.dataset?.next === 'new') { setForm({ type: form.type, date: today(), procedureSubmitted: 'No', workStatus: 'Received' }); setItems([newItem()]); }
    } catch (err) { toast(err.message, 'error'); }
    setBusy(false);
  };

  if (!can('materialInwards', id ? 'edit' : 'add')) return <div className="page"><div className="card empty"><h3>Access restricted</h3></div></div>;
  if (loading) return <div className="page"><div className="card empty"><Loader2 className="spin" /> Loading…</div></div>;

  return (
    <form className="page inward-form" onSubmit={submit} noValidate>
      <PageHeader icon={PackageOpen} title={id ? `Edit Material Inward ${form.inwardNo || ''}` : 'Add Material Inward'}
        subtitle="Basic information, material detail and inspection requirements"
        actions={<button type="button" className="btn btn-ghost" onClick={() => nav(-1)}><ArrowLeft size={16} /> Back</button>} />

      {/* ---------------- Basic information ---------------- */}
      <motion.section className="card form-section" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
        <div className="section-head"><span className="section-icon"><ClipboardList size={18} /></span><div><h3>Basic Information</h3><p className="muted">Customer, process and documents received with the material</p></div></div>
        <div className="seg" role="radiogroup" aria-label="Casting or Fabrication">
          {INWARD_TYPES.map((t) => (
            <button type="button" key={t} role="radio" aria-checked={form.type === t} className={form.type === t ? 'on' : ''} onClick={() => set('type', t)}>
              {t === 'Casting' ? <Flame size={16} /> : <Factory size={16} />} {t}
              {form.type === t && <motion.span layoutId="seg-pill" className="seg-pill" />}
            </button>
          ))}
        </div>
        <div className="form-grid cols-4">
          {BASIC.map((f) => (
            <div key={f.name} className={`field-wrap ${f.span === 2 ? 'span-2' : ''}`}>
              <Field field={{ ...f, span: undefined }} value={form[f.name]} error={errors[f.name]} folder="inwardOffers"
                refOptions={fieldOptions(f, refs, form)} onChange={(v) => set(f.name, v)} />
              {f.quickAdd && <button type="button" className="quick-add" title="Add new" onClick={() => setQuick({ field: f, col: f.ref || f.master })}><Plus size={15} /></button>}
            </div>
          ))}
        </div>
      </motion.section>

      {/* ---------------- Detail table ---------------- */}
      <motion.section className="card form-section" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }}>
        <div className="section-head">
          <span className="section-icon"><Calculator size={18} /></span>
          <div><h3>Material Inward Detail</h3><p className="muted">Add one row per job / item. Required Qty is calculated from the Scope % and can be overwritten.</p></div>
          <div className="grow" />
          <button type="button" className="btn btn-primary btn-sm" onClick={addRow}><Plus size={15} /> Add</button>
        </div>
        {errors._items && <div className="alert">{errors._items}</div>}
        <div className="grid-scroll">
          <table className="grid-table">
            <thead>
              <tr><th className="sticky-col">Action</th>{COLS.map((c) => <th key={c.key} style={{ minWidth: c.w }}>{c.label}{c.req && <em>*</em>}</th>)}</tr>
            </thead>
            <tbody>
              <AnimatePresence initial={false}>
                {items.map((it, i) => (
                  <motion.tr key={it.id} layout initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: 30 }}
                    className={rowErrors[it.id] ? 'row-err' : ''} title={rowErrors[it.id] ? 'Check: ' + rowErrors[it.id] : undefined}>
                    <td className="sticky-col">
                      <div className="cell-actions">
                        <span className="row-no">{i + 1}</span>
                        <button type="button" className="icon-btn" title="Duplicate row" onClick={() => dupRow(i)}><Copy size={14} /></button>
                        <button type="button" className="icon-btn bad" title="Remove row" disabled={Number(it.dispatchedQty) > 0} onClick={() => delRow(i)}><Trash2 size={14} /></button>
                      </div>
                    </td>
                    {COLS.map((c) => (
                      <td key={c.key}>
                        {c.master ? (
                          <select value={it[c.key] || ''} onChange={(e) => setItem(i, c.key, e.target.value)} aria-label={c.label}>
                            <option value="">—</option>
                            {optionsFor(c.master).concat(it[c.key] && !optionsFor(c.master).some((o) => o.value === it[c.key]) ? [{ value: it[c.key], label: it[c.key] }] : [])
                              .map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                          </select>
                        ) : (
                          <input type={c.type} value={it[c.key] ?? ''} min={c.type === 'number' ? 0 : undefined} step={c.type === 'number' ? 'any' : undefined}
                            aria-label={c.label} onChange={(e) => setItem(i, c.key, e.target.value)}
                            className={c.key === 'requiredQty' && !it.reqManual && it.requiredQty !== '' ? 'auto' : ''} />
                        )}
                      </td>
                    ))}
                  </motion.tr>
                ))}
              </AnimatePresence>
            </tbody>
          </table>
        </div>
        {Object.keys(rowErrors).length > 0 && <div className="alert">Some rows need attention: {Object.entries(rowErrors).map(([k, v]) => `row ${items.findIndex((x) => x.id === k) + 1} (${v})`).join('; ')}</div>}
        <div className="calc-bar">
          <div><span>Total Qty.</span><b>{num(totals.totalQty, 2)}</b></div>
          <div><span>Required Qty.</span><b>{num(totals.requiredQty, 2)}</b></div>
          <div className="wide"><span>Area to be Covered</span>
            <input className="area-input" aria-label="Area to be Covered" value={form.areaManual ? form.areaToBeCovered || '' : totals.area}
              onChange={(e) => setForm((f) => ({ ...f, areaToBeCovered: e.target.value, areaManual: e.target.value !== '' }))} />
            <small className="muted">{form.areaManual ? <button type="button" className="link small" onClick={() => setForm((f) => ({ ...f, areaManual: false }))}>use calculated: {totals.area}</button> : 'calculated — type to override'}</small>
          </div>
          <div><span>Estimated Charges</span><b>{inr(totals.charges)}</b></div>
        </div>
      </motion.section>

      {/* ---------------- Additional inspection details ---------------- */}
      <motion.section className="card form-section" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}>
        <div className="section-head"><span className="section-icon"><Microscope size={18} /></span><div><h3>Additional Inspection Details</h3><p className="muted">Requirements for testing and reporting</p></div></div>
        <div className="form-grid cols-4">
          <div className="field">
            <label>Radiation Energy</label>
            <div className="radio-row">
              {RADIATION.map((r) => (
                <label key={r} className={`radio-pill ${form.radiationEnergy === r ? 'on' : ''}`}>
                  <input type="radio" name="radiationEnergy" checked={form.radiationEnergy === r} onChange={() => set('radiationEnergy', r)} />{r}
                </label>
              ))}
              {form.radiationEnergy && <button type="button" className="link small" onClick={() => set('radiationEnergy', '')}>clear</button>}
            </div>
          </div>
          {EXTRA.slice(0, 4).map((f) => (
            <div key={f.name} className="field-wrap">
              <Field field={f} value={form[f.name]} error={errors[f.name]} refOptions={fieldOptions(f, refs, form)} onChange={(v) => set(f.name, v)} />
              {f.quickAdd && <button type="button" className="quick-add" title="Add new" onClick={() => setQuick({ field: f, col: f.master })}><Plus size={15} /></button>}
            </div>
          ))}
          <div className="field">
            <label>Pro. Submitted</label>
            <div className="copy-row">
              <select value={form.procedureSubmitted || ''} onChange={(e) => set('procedureSubmitted', e.target.value)} aria-label="Procedure submitted">
                <option value="">Select</option><option>Yes</option><option>No</option>
              </select>
              <button type="button" className="btn btn-primary btn-sm" onClick={() => setOtherOpen(true)}>Other Detail</button>
            </div>
            {form.other && Object.values(form.other).some(Boolean) && <small className="muted">Other details added</small>}
          </div>
          {EXTRA.slice(4).map((f) => (
            <Field key={f.name} field={f} value={form[f.name]} error={errors[f.name]} refOptions={fieldOptions(f, refs, form)} onChange={(v) => set(f.name, v)} />
          ))}
        </div>
      </motion.section>

      <div className="sticky-actions">
        <button type="button" className="btn btn-ghost" onClick={() => nav('/materialInwards')}>Cancel</button>
        {!id && <button type="submit" data-next="new" className="btn btn-soft" disabled={busy}>Submit &amp; Add New</button>}
        <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? <><Loader2 size={16} className="spin" /> Saving…</> : <><Save size={16} /> Submit</>}</button>
      </div>
      <Modal open={otherOpen} onClose={() => setOtherOpen(false)} title="Other Detail" size="md"
        footer={<button type="button" className="btn btn-primary" onClick={() => setOtherOpen(false)}>Done</button>}>
        <div className="form-grid">
          {OTHER.map((f) => <Field key={f.name} field={f} value={form.other?.[f.name]} refOptions={fieldOptions(f, refs, form.other || {})}
            onChange={(v) => setForm((x) => ({ ...x, other: { ...(x.other || {}), [f.name]: v } }))} />)}
        </div>
      </Modal>
      {quick && (
        <RecordForm open onClose={() => setQuick(null)} title={`New ${MODULES[quick.col].singular}`} fields={MODULES[quick.col].fields}
          initial={emptyRecord(MODULES[quick.col].fields)} refRows={refs} folder={quick.col}
          onSubmit={async (d) => {
            try { const nid = await api.create(quick.col, d, user); set(quick.field.name, quick.field.type === 'ref' ? nid : d.name); toast(`${MODULES[quick.col].singular} added`); setQuick(null); } catch (e2) { toast(e2.message, 'error'); }
          }} />
      )}
    </form>
  );
}
