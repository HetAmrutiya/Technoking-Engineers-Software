/** RT Report — fields follow the reference "Add RT Report" screen. */
import { Radiation, ClipboardList, Settings2, ListChecks, PenLine } from 'lucide-react';
import { byId, byName, n } from './engine/helpers';
import { headerTop, signOff, signatures, reportOnChange, ulrBeforeSave, REPORT_REFS } from './reportCommon';
import Badge from '../components/ui/Badge';

const sqInchOf = (row, doc, ctx) => n(byName(ctx.refs.films, row.filmSize || doc.filmSize)?.sqInch);

export const rtReports = {
  key: 'rtReports', title: 'RT Report', singular: 'RT Report', printTitle: 'Radiographic Examination Report', icon: Radiation,
  numberField: 'reportNo', numberKey: 'rtReport', numberLabel: 'Report No.', dateField: 'reportDate',
  refs: [...REPORT_REFS, 'rtCameras', 'filmBrands', 'films', 'iqis'],
  subtitle: 'Radiographic examination report — header, technique, report detail and sign-off',
  viewSubtitle: (d, { refs }) => `${byId(refs.clients, d.customerId)?.name || ''} · ${d.jobDescription || ''}`,
  sections: [
    { title: 'Report Information', icon: ClipboardList, fields: [
      ...headerTop({ key: 'rtReports', process: 'RT', sources: ['Casting', 'Fabrication', 'From Inward'] }),
      { name: 'camera', label: 'Camera', type: 'ref', ref: 'rtCameras', required: true, quickAdd: true },
      { name: 'jobDescription', label: 'Job Description', type: 'text', span: 2 },
      { name: 'procedureNo', label: 'Procedure No.', type: 'lookup', master: 'procedures', filter: (p) => p.process === 'RT' },
      { name: 'project', label: 'Project', type: 'text' },
    ] },
    { title: 'Technique', icon: Settings2, fields: [
      { name: 'sourceStrength', label: 'Source Strength', type: 'text', placeholder: '0.00 Ci' },
      { name: 'conditionOfSample', label: 'Condition Of Sample', type: 'text' },
      { name: 'referenceStandard', label: 'Reference Standard', type: 'lookup', master: 'referenceStandards' },
      { name: 'xrayKv', label: 'X-Ray KV', type: 'text' },
      { name: 'acceptanceStandard', label: 'Acceptance Standard', type: 'lookup', master: 'acceptanceStandards', required: true },
      { name: 'sourceSize', label: 'Source Size', type: 'text' },
      { name: 'tpi', label: 'TPI Agency / Contractor', type: 'labelled', labelName: 'tpiLabel', defaultLabel: 'TPI Agency / Contractor' },
      { name: 'rtCoverage', label: 'RT Coverage', type: 'text', placeholder: 'e.g. 100%' },
      { name: 'radiationSource', label: 'Radiation Source', type: 'text' },
      { name: 'size', label: 'Size', type: 'text' },
      { name: 'technique', label: 'Technique', type: 'select', options: ['SWSI', 'DWSI', 'DWDI', 'Panoramic', 'Contact'] },
      { name: 'leadFront', label: 'Lead Thickness (Front)', type: 'text', default: '0.1' },
      { name: 'exposureTime', label: 'Exposure Time', type: 'text' },
      { name: 'density', label: 'Density', type: 'text', placeholder: '2.0 – 4.0' },
      { name: 'leadBack', label: 'Lead Thickness (Back)', type: 'text', default: '0.1' },
      { name: 'filmBrand', label: 'Film Brand', type: 'lookup', master: 'filmBrands', required: true, quickAdd: true },
      { name: 'iqi', label: 'IQI', type: 'lookup', master: 'iqis' },
      { name: 'viewing', label: 'Viewing', type: 'select', options: ['Single', 'Composite'] },
      { name: 'material', label: 'Material', type: 'lookup', master: 'materials' },
      { name: 'filmSize', label: 'Film Size (default)', type: 'lookup', master: 'films', help: 'Used for rows without their own film size' },
    ] },
  ],
  tables: [{
    key: 'details', title: 'Report Detail', addLabel: 'Add',
    columns: [
      { key: 'srNo', label: 'Sr No.', w: 70 },
      { key: 'identification', label: 'Identification', w: 200, req: true },
      { key: 'thickness', label: 'Thickness (mm)', w: 100 },
      { key: 'sfd', label: 'SFD (mm)', w: 90 },
      { key: 'filmSize', label: 'Film Size', master: 'films', w: 130 },
      { key: 'films', label: 'No. of Films', type: 'number', w: 90, req: true },
      { key: 'sensitivity', label: 'Sensitivity', master: 'sensitivities', w: 110 },
      { key: 'density', label: 'Density', w: 90 },
      { key: 'observation', label: 'Observation', master: 'findings', w: 190, filter: (f) => !f?.process || ['All', 'RT'].includes(f.process) },
      { key: 'result', label: 'Result', master: 'results', w: 110, default: 'Ok' },
      { key: 'remark', label: 'Remark', w: 160 },
    ],
    totals: { films: (rows) => rows.reduce((s, r) => s + n(r.films), 0) },
  }],
  footer: [
    { title: 'Summary & Sign-off', icon: PenLine, fields: [
      { name: 'totalFilms', label: 'Total No. Of Films', type: 'computed' },
      { name: 'totalSqInch', label: 'Total Sq. Inches', type: 'computed' },
      { name: 'reportResult', label: 'Report Result', type: 'lookup', master: 'results', default: 'Ok' },
      { name: 'site', label: 'Site', type: 'lookup', master: 'cities', required: true, default: 'Rajkot' },
      ...signOff,
      { name: 'spNote', label: 'Sp. Note', type: 'textarea', span: 2 },
    ] },
  ],
  compute: (d, ctx) => {
    const rows = d.details || [];
    return {
      totalFilms: rows.reduce((s, r) => s + n(r.films), 0),
      totalSqInch: Math.round(rows.reduce((s, r) => s + n(r.films) * sqInchOf(r, d, ctx), 0) * 100) / 100,
      jobType: d.source === 'From Inward' ? d.jobType : d.source,
    };
  },
  onChange: (name, value, doc, ctx) => {
    if (name === 'camera' && value) {
      const c = byId(ctx.refs.rtCameras, value);
      return c ? { sourceStrength: c.sourceStrength ? `${c.sourceStrength} Ci` : doc.sourceStrength, sourceSize: c.sourceSize || doc.sourceSize,
        radiationSource: c.radiationSource || doc.radiationSource, xrayKv: c.xrayKv || doc.xrayKv } : null;
    }
    return reportOnChange('rtReports', (it) => ({ identification: it.jobDescription, thickness: it.thickness, films: '' }))(name, value, doc, ctx);
  },
  beforeSave: ulrBeforeSave,
  signatures,
  list: {
    columns: [
      { key: 'reportNo', label: 'Report No.', render: (r) => <b>{r.reportNo}</b> },
      { key: 'revNo', label: 'Rev No.', render: (r) => r.revNo || '—' },
      { key: 'reportDate', label: 'Report Date', date: true },
      { key: 'testingDate', label: 'Testing Date', date: true },
      { key: 'source', label: 'Inward Type', value: (r) => (r.source === 'From Inward' ? 'From Inward' : 'Direct') },
      { key: 'jobType', label: 'Job Type' },
      { key: 'customerId', label: 'Customer', ref: 'clients' },
      { key: 'jobDescription', label: 'Job Description' },
      { key: 'totalFilms', label: 'Films', align: 'right' },
      { key: 'reportResult', label: 'Result', render: (r) => <Badge>{r.reportResult || 'Ok'}</Badge> },
    ],
    filters: [{ name: 'customerId', label: 'Customers', options: ({ refs }) => (refs.clients || []).map((c) => ({ value: c.id, label: c.name })) },
      { name: 'jobType', label: 'Job Types', options: ['Casting', 'Fabrication'] }],
    topFilter: ({ filters, setFilters }) => (
      <div className="filterbar no-print ident-bar"><label className="muted">Identification</label>
        <input value={filters.__ident || ''} onChange={(e) => setFilters((f) => ({ ...f, __ident: e.target.value }))} placeholder="Search report detail identification…" /></div>
    ),
    searchExtra: (r) => (r.details || []).map((x) => x.identification).join(' '),
  },
};
