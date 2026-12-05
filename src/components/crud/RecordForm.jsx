import { useEffect, useState } from 'react';
import Modal from '../ui/Modal';
import Field from '../ui/Field';
import { today } from '../../utils/format';
import { fieldOptions, dependentsOf } from '../../modules/lookups';

export function emptyRecord(fields, extras = {}) {
  const r = {};
  fields.forEach((f) => {
    if (f.default === 'today') r[f.name] = today();
    else if (f.default !== undefined) r[f.name] = f.default;
    else if (['multiselect', 'multiref', 'multilookup'].includes(f.type)) r[f.name] = [];
  });
  return { ...r, ...extras };
}

export function validate(fields, data) {
  const errors = {};
  fields.forEach((f) => {
    if (f.auto) return;
    const v = data[f.name];
    const empty = v === undefined || v === null || v === '' || (Array.isArray(v) && v.length === 0);
    if (f.required && empty) errors[f.name] = `${f.label} is required`;
    else if (!empty && f.pattern && !new RegExp(f.pattern).test(String(v))) errors[f.name] = `Invalid ${f.label}`;
    else if (!empty && f.type === 'email' && !/^\S+@\S+\.\S+$/.test(v)) errors[f.name] = 'Invalid email';
    else if (!empty && f.type === 'tel' && !/^[+\d][\d\s-]{6,}$/.test(v)) errors[f.name] = 'Invalid phone number';
  });
  return errors;
}

export default function RecordForm({ open, onClose, title, fields, initial, refRows = {}, onSubmit, folder, lockedFields = [] }) {
  const [data, setData] = useState(initial || {});
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);

  useEffect(() => { if (open) { setData(initial || {}); setErrors({}); } }, [open, initial]);

  const submit = async (e) => {
    e.preventDefault();
    const errs = validate(fields, data);
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setBusy(true);
    try { await onSubmit(data, setErrors); } finally { setBusy(false); }
  };

  return (
    <Modal open={open} onClose={onClose} title={title} size="lg"
      footer={<>
        <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
        <button type="submit" form="record-form" className="btn btn-primary" disabled={busy}>{busy ? 'Saving…' : 'Save'}</button>
      </>}>
      <form id="record-form" className="form-grid" onSubmit={submit} noValidate>
        {fields.map((f) => (
          <Field key={f.name} field={lockedFields.includes(f.name) ? { ...f, readOnly: true } : f}
            value={data[f.name]} error={errors[f.name]} folder={folder}
            refOptions={fieldOptions(f, refRows, data)}
            onChange={(v) => setData((d) => {
              const next = { ...d, [f.name]: v };
              dependentsOf(fields, f.name).forEach((k) => { next[k] = ''; });
              return next;
            })} />
        ))}
      </form>
    </Modal>
  );
}
