import { useState } from 'react';
import { Paperclip, Loader2, X } from 'lucide-react';
import MultiSelect from './MultiSelect';
import SearchSelect from './SearchSelect';
import { api } from '../../services/db';
import { useToast } from '../../context/ToastContext';

/**
 * Renders one form control from a field definition.
 * refOptions: [{ value, label }] for ref / multiref fields.
 */
export default function Field({ field: f, value, onChange, refOptions = [], error, folder = 'uploads' }) {
  const toast = useToast();
  const [uploading, setUploading] = useState(false);
  const id = 'f_' + f.name;
  const common = { id, name: f.name, required: f.required, disabled: f.auto || f.readOnly };

  let control;
  switch (f.type) {
    case 'textarea':
      control = <textarea {...common} rows={3} value={value ?? ''} onChange={(e) => onChange(e.target.value)} />;
      break;
    case 'select':
      control = (
        <select {...common} value={value ?? ''} onChange={(e) => onChange(e.target.value)}>
          <option value="">— Select —</option>
          {f.options.map((o) => <option key={o} value={o}>{o}</option>)}
        </select>
      );
      break;
    case 'ref':
    case 'lookup': {
      // lookup = value is the master record's name; ref = value is the record id
      const opts = f.type === 'lookup' && value && !refOptions.some((o) => o.value === value) ? [...refOptions, { value, label: value }] : refOptions;
      control = opts.length > 8 || f.searchable
        ? <SearchSelect id={id} value={value ?? ''} onChange={onChange} options={opts} disabled={common.disabled} invalid={!!error} />
        : (
          <select {...common} value={value ?? ''} onChange={(e) => onChange(e.target.value)}>
            <option value="">— Select —</option>
            {opts.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        );
      break;
    }
    case 'multiselect':
      control = <MultiSelect value={value || []} onChange={onChange} options={f.options.map((o) => ({ value: o, label: o }))} />;
      break;
    case 'multiref':
    case 'multilookup':
      control = <MultiSelect value={value || []} onChange={onChange} options={refOptions} />;
      break;
    case 'checkbox':
      control = (
        <label className="switch">
          <input type="checkbox" checked={!!value} onChange={(e) => onChange(e.target.checked)} />
          <span />
        </label>
      );
      break;
    case 'file':
      control = (
        <div className="file-field">
          {value?.url ? (
            <div className="file-chip">
              <Paperclip size={14} />
              <a href={value.url} target="_blank" rel="noreferrer">{value.name || 'Attachment'}</a>
              <button type="button" onClick={() => onChange(null)} aria-label="Remove file"><X size={14} /></button>
            </div>
          ) : (
            <label className="file-drop">
              {uploading ? <><Loader2 size={16} className="spin" /> Uploading…</> : <><Paperclip size={16} /> Choose file</>}
              <input type="file" accept={f.accept} hidden disabled={uploading} onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                setUploading(true);
                try { onChange(await api.upload(folder, file)); } catch (err) { toast(err.message, 'error'); }
                setUploading(false);
              }} />
            </label>
          )}
        </div>
      );
      break;
    default: {
      const type = f.type === 'currency' ? 'number' : f.type || 'text';
      control = (
        <div className={f.type === 'currency' ? 'input-prefix' : ''}>
          {f.type === 'currency' && <span>₹</span>}
          <input {...common} type={type} value={value ?? ''} placeholder={f.auto ? 'Auto-generated' : f.placeholder}
            step={f.step || (f.type === 'currency' ? '0.01' : undefined)} min={f.min} max={f.max} maxLength={f.maxLength}
            onChange={(e) => onChange(type === 'number' ? (e.target.value === '' ? '' : Number(e.target.value)) : e.target.value)} />
        </div>
      );
    }
  }

  return (
    <div className={`field ${f.span === 2 ? 'span-2' : ''} ${error ? 'has-error' : ''}`}>
      <label htmlFor={id}>{f.label}{f.required && <em>*</em>}</label>
      {control}
      {error && <small className="err">{error}</small>}
      {f.help && !error && <small className="muted">{f.help}</small>}
    </div>
  );
}
