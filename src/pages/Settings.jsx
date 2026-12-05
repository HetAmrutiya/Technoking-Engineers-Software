import { BRAND } from '../brand';
import { useEffect, useState } from 'react';
import { Settings as Cog, Save, DatabaseZap, Trash2 } from 'lucide-react';
import { useCollection } from '../hooks/useCollection';
import { useToast } from '../context/ToastContext';
import { useAuth } from '../context/AuthContext';
import { api, MODE, clearSettingsCache } from '../services/db';
import { STATES } from '../modules/options';
import PageHeader from '../components/ui/PageHeader';
import Field from '../components/ui/Field';
import ConfirmDialog from '../components/ui/ConfirmDialog';

const SERIES = [
  ['inward', 'Material Inward', 'IN'], ['worksheet', 'Worksheet', 'WS'], ['rtReport', 'RT Report', 'RT'], ['utReport', 'UT Report', 'UT'],
  ['mptReport', 'MPT Report', 'MPT'], ['lptReport', 'LPT Report', 'LPT'], ['filmDc', 'Film DC', 'FDC'], ['outward', 'Material DC', 'MDC'],
  ['invoice', 'Invoice', 'INV'], ['proforma', 'Proforma Invoice', 'PI'], ['receipt', 'Payment Receipt', 'RCP'], ['filmInward', 'Film Inward', 'FIN'],
  ['filmIssue', 'Film Adjustment', 'FA'], ['jobWork', 'Job Work', 'JW'], ['enquiry', 'Enquiry', 'ENQ'], ['purchase', 'Purchase Order', 'PO'],
  ['report', 'Other Inspection Report', 'RPT'], ['instrumentIssue', 'Instrument Gate Pass', 'IIR'],
];

const FIELDS = [
  { name: 'name', label: 'Company Name', type: 'text', required: true, span: 2 },
  { name: 'shortName', label: 'Short Name (sidebar)', type: 'text' },
  { name: 'logo', label: 'Logo', type: 'file', accept: 'image/*' },
  { name: 'address', label: 'Registered Address', type: 'textarea', span: 2 },
  { name: 'state', label: 'State', type: 'select', options: STATES },
  { name: 'phone', label: 'Phone', type: 'text' },
  { name: 'email', label: 'Email', type: 'email' },
  { name: 'website', label: 'Website', type: 'text' },
  { name: 'gstin', label: 'GSTIN', type: 'text' },
  { name: 'pan', label: 'PAN', type: 'text' },
  { name: 'aerbLicense', label: 'AERB Licence No.', type: 'text' },
  { name: 'bankName', label: 'Bank Name', type: 'text' },
  { name: 'branchName', label: 'Bank Branch', type: 'text' },
  { name: 'accountNo', label: 'Account No.', type: 'text' },
  { name: 'ifsc', label: 'IFSC', type: 'text' },
  { name: 'signatory', label: 'Authorised Signatory', type: 'text' },
  { name: 'nablTc', label: 'NABL Certificate No. (for ULR)', type: 'text', placeholder: 'e.g. TC1234' },
  { name: 'ulrLocation', label: 'ULR Location Digit', type: 'text', maxLength: 1, placeholder: '0' },
  { name: 'terms', label: 'Default Invoice Terms', type: 'textarea', span: 2 },
];

export default function Settings() {
  const toast = useToast();
  const { user } = useAuth();
  const [settings] = useCollection('settings');
  const [data, setData] = useState({});
  const [busy, setBusy] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);

  useEffect(() => {
    const c = settings.find((s) => s.id === 'company');
    setData(c || { name: BRAND.name, shortName: BRAND.shortName, ...BRAND.defaults });
  }, [settings]);

  const save = async (e) => {
    e.preventDefault(); setBusy(true);
    try { const { id, ...rest } = data; await api.set('settings', 'company', rest); clearSettingsCache(); toast('Settings saved'); } catch (err) { toast(err.message, 'error'); }
    setBusy(false);
  };

  return (
    <div className="page">
      <PageHeader icon={Cog} title="Company Profile" subtitle="Company details for printed documents and document number series" />
      <form className="card" onSubmit={save}>
        <div className="form-grid">
          {FIELDS.map((f) => <Field key={f.name} field={f} value={data[f.name]} folder="company" onChange={(v) => setData((d) => ({ ...d, [f.name]: v }))} />)}
        </div>
        <div className="card-head sep"><h3>Document number series</h3><span className="muted">Default format 0001/26-27 (serial / financial year). An optional prefix gives e.g. RT/0001/26-27. Numbering restarts every financial year.</span></div>
        <div className="form-grid cols-4">
          {SERIES.map(([key, label, def]) => (
            <div className="field" key={key}><label>{label}</label>
              <input value={data.numberSeries?.[key] ?? ''} placeholder={`none (e.g. ${def})`} maxLength={12}
                onChange={(e) => setData((d) => ({ ...d, numberSeries: { ...(d.numberSeries || {}), [key]: e.target.value.toUpperCase().replace(/\s/g, '') } }))} /></div>
          ))}
        </div>
        <div className="form-actions"><button className="btn btn-primary" disabled={busy}><Save size={16} /> {busy ? 'Saving…' : 'Save Settings'}</button></div>
      </form>

      {MODE === 'demo' && (
        <section className="card">
          <div className="card-head"><h3>Demo data</h3></div>
          <p className="muted">Demo mode keeps data in this browser only. Connect Firebase (see README) to store data permanently and share it across devices.</p>
          <div className="form-actions left"><button className="btn btn-danger-soft" onClick={() => setConfirmClear(true)}><Trash2 size={16} /> Clear all demo data</button></div>
        </section>
      )}

      <ConfirmDialog open={confirmClear} onClose={() => setConfirmClear(false)} title="Clear all demo data?" confirmText="Clear everything"
        message="Every record stored in this browser will be removed, including users. You'll be signed out and the first-run setup screen will appear again."
        onConfirm={async () => { await api.clearAll(); window.location.reload(); }} />
    </div>
  );
}
