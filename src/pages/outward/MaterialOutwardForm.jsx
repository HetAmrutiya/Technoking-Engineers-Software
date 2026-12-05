import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Truck, ArrowLeft, Save, Loader2, ClipboardList, Boxes } from 'lucide-react';
import { useCollections } from '../../hooks/useCollection';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { api, generateNumber } from '../../services/db';
import { today, num, fmtDate } from '../../utils/format';
import { syncInwardDispatch } from '../../utils/inward';
import { fieldOptions } from '../../modules/lookups';
import { validate } from '../../components/crud/RecordForm';
import Field from '../../components/ui/Field';
import PageHeader from '../../components/ui/PageHeader';

const HEAD = [
  { name: 'outwardNo', label: 'Outward No.', type: 'text', auto: true },
  { name: 'date', label: 'Date', type: 'date', required: true },
  { name: 'customerId', label: 'Customer', type: 'ref', ref: 'clients', required: true, searchable: true, span: 2 },
  { name: 'inwardId', label: 'Against Material Inward', type: 'ref', ref: 'materialInwards', required: true, searchable: true, span: 2, dependsOn: { field: 'customerId', key: 'customerId' } },
  { name: 'dcNo', label: 'Our Delivery Challan No.', type: 'text' },
  { name: 'vehicleNo', label: 'Vehicle No.', type: 'text' },
  { name: 'dispatchedThrough', label: 'Dispatched Through', type: 'select', options: ['Customer vehicle', 'Our vehicle', 'Transporter', 'Courier', 'Hand delivery'] },
  { name: 'receivedBy', label: 'Received By (name)', type: 'text' },
  { name: 'reportIds', label: 'Reports Sent With Material', type: 'multiref', ref: 'inspectionReports', span: 2, dependsOn: { field: 'inwardId', key: 'inwardId' } },
  { name: 'status', label: 'Status', type: 'select', options: ['Dispatched', 'Cancelled'], required: true },
  { name: 'remarks', label: 'Remarks', type: 'textarea', span: 2 },
];

export default function MaterialOutwardForm() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const nav = useNavigate();
  const toast = useToast();
  const { user, can } = useAuth();
  const refs = useCollections(['clients', 'materialInwards', 'materialOutwards', 'inspectionReports']);
  const [form, setForm] = useState({ date: today(), status: 'Dispatched', reportIds: [] });
  const [qty, setQty] = useState({}); // itemId -> dispatch qty
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [loaded, setLoaded] = useState(!id);

  useEffect(() => {
    if (id) {
      api.get('materialOutwards', id).then((o) => {
        if (!o) { nav('/materialOutwards'); return; }
        setForm(o); setQty(Object.fromEntries((o.items || []).map((i) => [i.itemId, i.dispatchQty]))); setLoaded(true);
      });
    } else if (params.get('inward')) {
      api.get('materialInwards', params.get('inward')).then((inw) => inw && setForm((f) => ({ ...f, customerId: inw.customerId, inwardId: inw.id })));
    }
  }, [id]); // eslint-disable-line

  const inward = refs.materialInwards.find((x) => x.id === form.inwardId);
  // quantities already dispatched by OTHER outwards of this inward
  const otherSent = useMemo(() => {
    const m = {};
    refs.materialOutwards.filter((o) => o.inwardId === form.inwardId && o.id !== id && o.status !== 'Cancelled')
      .forEach((o) => (o.items || []).forEach((i) => { m[i.itemId] = (m[i.itemId] || 0) + (Number(i.dispatchQty) || 0); }));
    return m;
  }, [refs.materialOutwards, form.inwardId, id]);

  const lines = (inward?.items || []).map((it) => {
    const prev = otherSent[it.id] || 0;
    return { ...it, prev, balance: Math.max(0, (Number(it.totalQty) || 0) - prev) };
  });
  const set = (k, v) => setForm((f) => {
    const n = { ...f, [k]: v };
    if (k === 'customerId') { n.inwardId = ''; n.reportIds = []; }
    if (k === 'inwardId') n.reportIds = [];
    return n;
  });
  useEffect(() => { if (!id) setQty({}); }, [form.inwardId]); // eslint-disable-line

  const fillAll = () => setQty(Object.fromEntries(lines.map((l) => [l.id, l.balance])));

  const submit = async (e) => {
    e.preventDefault();
    const errs = validate(HEAD, form);
    const items = lines.filter((l) => Number(qty[l.id]) > 0).map((l) => ({
      itemId: l.id, jobDescription: l.jobDescription, totalQty: Number(l.totalQty) || 0, dispatchQty: Number(qty[l.id]) || 0,
    }));
    if (form.inwardId && !items.length) errs._items = 'Enter the dispatch quantity for at least one item.';
    const over = lines.find((l) => Number(qty[l.id]) > l.balance);
    if (over) errs._items = `Dispatch qty for "${over.jobDescription}" exceeds the balance of ${num(over.balance, 2)}.`;
    setErrors(errs);
    if (Object.keys(errs).length) { toast('Please correct the highlighted fields.', 'error'); return; }
    setBusy(true);
    try {
      const customer = refs.clients.find((c) => c.id === form.customerId);
      const data = { ...form, items, customerName: customer?.name || '', inwardNo: inward?.inwardNo || '',
        totalDispatched: items.reduce((s, i) => s + i.dispatchQty, 0) };
      delete data.id; delete data.createdAt; delete data.updatedAt;
      let saved = id;
      if (id) {
        await api.update('materialOutwards', id, data, user);
      } else {
        data.outwardNo = await generateNumber('OUT', 'outward');
        saved = await api.create('materialOutwards', data, user);
      }
      await syncInwardDispatch(form.inwardId);
      if (id && form.inwardId !== undefined) {
        const orig = refs.materialOutwards.find((o) => o.id === id);
        if (orig && orig.inwardId !== form.inwardId) await syncInwardDispatch(orig.inwardId);
      }
      toast(`Material DC ${data.outwardNo || form.outwardNo} saved — inward balance updated`);
      nav(`/materialOutwards?view=${saved}`);
    } catch (err) { toast(err.message, 'error'); }
    setBusy(false);
  };

  if (!can('materialOutwards', id ? 'edit' : 'add')) return <div className="page"><div className="card empty"><h3>Access restricted</h3></div></div>;
  if (!loaded) return <div className="page"><div className="card empty"><Loader2 className="spin" /></div></div>;

  return (
    <form className="page" onSubmit={submit} noValidate>
      <PageHeader icon={Truck} title={id ? `Edit Material DC ${form.outwardNo}` : 'Add Material DC'} subtitle="Dispatch tested material back to the customer against its inward"
        actions={<button type="button" className="btn btn-ghost" onClick={() => nav(-1)}><ArrowLeft size={16} /> Back</button>} />
      <motion.section className="card form-section" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
        <div className="section-head"><span className="section-icon"><ClipboardList size={18} /></span><div><h3>Dispatch Information</h3><p className="muted">Only inwards of the selected customer are listed</p></div></div>
        <div className="form-grid cols-4">
          {HEAD.map((f) => <Field key={f.name} field={f} value={form[f.name]} error={errors[f.name]} refOptions={fieldOptions(f, refs, form)} onChange={(v) => set(f.name, v)} />)}
        </div>
      </motion.section>

      <motion.section className="card form-section" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }}>
        <div className="section-head"><span className="section-icon"><Boxes size={18} /></span>
          <div><h3>Material Being Dispatched</h3><p className="muted">{inward ? `Inward ${inward.inwardNo} dated ${fmtDate(inward.date)} · ${inward.process}` : 'Select an inward to load its items'}</p></div>
          <div className="grow" />{lines.length > 0 && <button type="button" className="btn btn-soft btn-sm" onClick={fillAll}>Dispatch full balance</button>}
        </div>
        {errors._items && <div className="alert">{errors._items}</div>}
        {lines.length > 0 && (
          <div className="grid-scroll">
            <table className="grid-table">
              <thead><tr><th>#</th><th style={{ minWidth: 240 }}>Job Description</th><th>Material</th><th>Total Qty</th><th>Already Dispatched</th><th>Balance</th><th style={{ minWidth: 120 }}>Dispatch Qty</th></tr></thead>
              <tbody>
                {lines.map((l, i) => (
                  <tr key={l.id} className={Number(qty[l.id]) > l.balance ? 'row-err' : ''}>
                    <td>{i + 1}</td><td>{l.jobDescription}</td><td>{l.material || '—'}</td><td>{num(l.totalQty, 2)}</td><td>{num(l.prev, 2)}</td><td><b>{num(l.balance, 2)}</b></td>
                    <td><input type="number" min="0" max={l.balance} step="any" value={qty[l.id] ?? ''} aria-label={`Dispatch qty row ${i + 1}`}
                      onChange={(e) => setQty((q) => ({ ...q, [l.id]: e.target.value }))} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </motion.section>
      <div className="sticky-actions">
        <button type="button" className="btn btn-ghost" onClick={() => nav('/materialOutwards')}>Cancel</button>
        <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? <><Loader2 size={16} className="spin" /> Saving…</> : <><Save size={16} /> Submit</>}</button>
      </div>
    </form>
  );
}
