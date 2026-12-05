import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowLeft, Save, Loader2, Plus, Copy, Paperclip, X } from 'lucide-react';
import { useCollections } from '../../hooks/useCollection';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { api, generateNumber, getSettings } from '../../services/db';
import { MODULES } from '../../modules/config';
import { fieldOptions, dependentsOf } from '../../modules/lookups';
import { recordLabel } from '../../modules/labels';
import Field from '../../components/ui/Field';
import PageHeader from '../../components/ui/PageHeader';
import RecordForm, { emptyRecord } from '../../components/crud/RecordForm';
import GridTable from './GridTable';
import { emptyDoc, validateDoc, cleanDoc, allFields } from './helpers';
import { DOCS } from '../index';

export default function DocForm({ docKey }) {
  const cfg = DOCS[docKey];
  const { id } = useParams();
  const nav = useNavigate();
  const toast = useToast();
  const { user, can } = useAuth();
  const refs = useCollections([...new Set([...(cfg.refs || []), cfg.key])]);
  const [company, setCompany] = useState({});
  const ctx = useMemo(() => ({ refs, user, company, id, docs: refs[cfg.key] || [] }), [refs, user, company, id, cfg.key]);
  const [doc, setDoc] = useState(null);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [quick, setQuick] = useState(null); // { field, col }

  useEffect(() => { getSettings(true).then(setCompany); }, []);
  useEffect(() => {
    if (id) api.get(cfg.key, id).then((r) => { if (!r) { toast('Record not found', 'error'); nav('/' + cfg.key); } else setDoc(r); });
    else setDoc(emptyDoc(cfg, ctx));
  }, [id, docKey]); // eslint-disable-line

  const computed = useMemo(() => (doc && cfg.compute ? cfg.compute(doc, ctx) : {}), [doc, ctx]); // eslint-disable-line
  const view = doc ? { ...doc, ...computed } : null;

  const set = (name, value) => setDoc((d) => {
    let next = { ...d, [name]: value };
    dependentsOf(allFields(cfg), name).forEach((k) => { next[k] = Array.isArray(next[k]) ? [] : ''; });
    const patch = cfg.onChange?.(name, value, next, ctx);
    if (patch) next = { ...next, ...patch };
    return next;
  });

  const submit = async (e) => {
    e.preventDefault();
    const full = { ...doc, ...computed };
    const errs = validateDoc(cfg, full, ctx);
    setErrors(errs);
    if (Object.keys(errs).length) { toast('Please complete the highlighted fields.', 'error'); return; }
    setBusy(true);
    try {
      const data = cleanDoc(cfg, full);
      if (cfg.beforeSave) Object.assign(data, await cfg.beforeSave(data, ctx));
      let savedId = id;
      if (id) {
        await api.update(cfg.key, id, data, user);
      } else {
        if (cfg.numberField && !data[cfg.numberField]) { const k = cfg.numberKeyOf?.(data) || cfg.numberKey; data[cfg.numberField] = await generateNumber(k, k); }
        savedId = await api.create(cfg.key, data, user);
      }
      const msg = await cfg.afterSave?.({ ...data, id: savedId }, id ? doc : null, ctx);
      toast(msg || `${cfg.singular} ${data[cfg.numberField] || ''} saved`);
      nav(`/${cfg.key}/${savedId}`);
    } catch (err) { console.error(err); toast(err.message, 'error'); }
    setBusy(false);
  };

  if (!can(cfg.key, id ? 'edit' : 'add')) return <div className="page"><div className="card empty"><h3>Access restricted</h3></div></div>;
  if (!doc) return <div className="page"><div className="card empty"><Loader2 className="spin" /> Loading…</div></div>;

  const renderField = (f) => {
    if (f.show && !f.show(view, ctx)) return null;
    const err = errors[f.name];
    const span = f.span === 2 ? 'span-2' : f.span === 4 ? 'span-4' : '';
    if (f.type === 'radio') {
      return (
        <div key={f.name} className={`field ${span}`}>
          <label>{f.label}{f.required && <em>*</em>}</label>
          <div className="radio-row">
            {(typeof f.options === 'function' ? f.options(view, ctx) : f.options).map((o) => (
              <label key={o} className={`radio-pill ${view[f.name] === o ? 'on' : ''}`}>
                <input type="radio" name={f.name} checked={view[f.name] === o} onChange={() => set(f.name, o)} />{o}
              </label>
            ))}
          </div>
          {err && <small className="err">{err}</small>}
        </div>
      );
    }
    if (f.type === 'labelled') {
      return (
        <div key={f.name} className={`field labelled ${span}`}>
          <input className="label-input" aria-label="Field label" value={view[f.labelName] ?? f.defaultLabel} onChange={(e) => set(f.labelName, e.target.value)} />
          <input id={'f_' + f.name} value={view[f.name] ?? ''} onChange={(e) => set(f.name, e.target.value)} />
        </div>
      );
    }
    if (f.type === 'computed') {
      return (
        <div key={f.name} className={`field ${span}`}>
          <label>{f.label}</label>
          <input id={'f_' + f.name} className="ro" readOnly value={f.format ? f.format(view[f.name]) : view[f.name] ?? ''} />
        </div>
      );
    }
    if (f.type === 'copyFrom') return <CopyFrom key={f.name} f={f} cfg={cfg} doc={view} ctx={ctx} onCopy={(src) => { setDoc((d) => ({ ...d, ...f.copy(src, d, ctx) })); toast(`Details copied from ${src[cfg.numberField]}`); }} />;
    if (f.type === 'files') return <FilesField key={f.name} f={f} value={view[f.name] || []} folder={cfg.key} onChange={(v) => set(f.name, v)} />;
    const opts = fieldOptions(f, refs, view);
    const col = f.ref || f.master;
    return (
      <div key={f.name} className={`field-wrap ${span}`}>
        <Field field={{ ...f, span: undefined }} value={view[f.name]} error={err} folder={cfg.key} refOptions={opts} onChange={(v) => set(f.name, v)} />
        {f.quickAdd && MODULES[col] && can(col, 'add') && (
          <button type="button" className="quick-add" title={`Add new ${MODULES[col].singular}`} onClick={() => setQuick({ field: f, col })}><Plus size={15} /></button>
        )}
      </div>
    );
  };

  const section = (s, i, delay) => (
    <motion.section key={s.title || i} className="card form-section" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay }}>
      {s.title && <div className="section-head">{s.icon && <span className="section-icon"><s.icon size={18} /></span>}<div><h3>{s.title}</h3>{s.hint && <p className="muted">{s.hint}</p>}</div></div>}
      <div className={`form-grid cols-${s.cols || 4}`}>{s.fields.map(renderField)}</div>
    </motion.section>
  );

  return (
    <form className="page doc-form" onSubmit={submit} noValidate>
      <PageHeader icon={cfg.icon} title={id ? `Edit ${cfg.singular} ${doc[cfg.numberField] || ''}` : `Add ${cfg.singular}`} subtitle={cfg.subtitle}
        actions={<button type="button" className="btn btn-ghost" onClick={() => nav('/' + cfg.key)}><ArrowLeft size={16} /> Back</button>} />
      {(cfg.sections || []).map((s, i) => section(s, i, i * 0.04))}
      {(cfg.tables || []).filter((t) => !t.show || t.show(view, ctx)).map((t) => (
        <motion.section key={t.key} className="card form-section" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
          <GridTable table={t} doc={view} refs={refs} ctx={ctx} error={errors[`_t_${t.key}`]} onChange={(rows) => set(t.key, rows)} />
        </motion.section>
      ))}
      {(cfg.footer || []).map((s, i) => section(s, 'f' + i, 0.05))}
      {Object.keys(errors).length > 0 && <div className="alert">{Object.values(errors).slice(0, 4).join(' · ')}</div>}
      <div className="sticky-actions">
        <button type="button" className="btn btn-ghost" onClick={() => nav('/' + cfg.key)}>Cancel</button>
        <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? <><Loader2 size={16} className="spin" /> Saving…</> : <><Save size={16} /> Submit</>}</button>
      </div>

      {quick && (
        <RecordForm open onClose={() => setQuick(null)} title={`New ${MODULES[quick.col].singular}`} fields={MODULES[quick.col].fields}
          initial={emptyRecord(MODULES[quick.col].fields)} refRows={refs} folder={quick.col}
          onSubmit={async (data) => {
            try {
              const newId = await api.create(quick.col, data, user);
              set(quick.field.name, quick.field.type === 'ref' ? newId : data.name);
              toast(`${MODULES[quick.col].singular} added`); setQuick(null);
            } catch (e2) { toast(e2.message, 'error'); }
          }} />
      )}
    </form>
  );
}

/** "Copy Report Detail": pick an earlier document (all, or this customer's) and copy its technical details. */
function CopyFrom({ f, cfg, doc, ctx, onCopy }) {
  const [scope, setScope] = useState('cust');
  const [pick, setPick] = useState('');
  const list = (ctx.docs || []).filter((d) => d.id !== ctx.id && (scope === 'all' || !doc[f.customerField] || d[f.customerField] === doc[f.customerField]));
  return (
    <div className="field span-2">
      <label>{f.label}</label>
      <div className="copy-row">
        <select value={pick} onChange={(e) => setPick(e.target.value)} aria-label="Report to copy">
          <option value="">Select</option>
          {list.map((d) => <option key={d.id} value={d.id}>{d[cfg.numberField]} · {d[f.describe] || recordLabel('clients', ctx.refs.clients?.find((c) => c.id === d[f.customerField]))}</option>)}
        </select>
        <div className="seg mini">
          <button type="button" className={scope === 'all' ? 'on' : ''} onClick={() => setScope('all')}>All Report</button>
          <button type="button" className={scope === 'cust' ? 'on' : ''} onClick={() => setScope('cust')}>Cust Report</button>
        </div>
        <button type="button" className="btn btn-soft btn-sm" disabled={!pick} onClick={() => onCopy(list.find((d) => d.id === pick))}><Copy size={14} /> Copy</button>
      </div>
    </div>
  );
}

/** Multiple file uploads (Firebase Storage). */
function FilesField({ f, value, folder, onChange }) {
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  return (
    <div className="field span-4">
      <label>{f.label}</label>
      <div className="files-box">
        {value.map((file, i) => (
          <span key={i} className="file-chip"><Paperclip size={13} /><a href={file.url} target="_blank" rel="noreferrer">{file.name}</a>
            <button type="button" onClick={() => onChange(value.filter((_, j) => j !== i))} aria-label="Remove"><X size={13} /></button></span>
        ))}
        <label className="file-drop">{busy ? <><Loader2 size={15} className="spin" /> Uploading…</> : <><Paperclip size={15} /> Choose files</>}
          <input type="file" multiple hidden disabled={busy} onChange={async (e) => {
            const files = [...(e.target.files || [])];
            if (!files.length) return;
            setBusy(true);
            const out = [...value];
            for (const file of files) { try { out.push(await api.upload(folder, file)); } catch (err) { toast(err.message, 'error'); } }
            onChange(out); setBusy(false);
          }} />
        </label>
      </div>
    </div>
  );
}
