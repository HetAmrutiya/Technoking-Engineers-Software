/**
 * MPT and LPT reports. The recording did not open these forms, so they follow the UT report layout
 * (same header, labels, detail table and sign-off) plus the technique fields an MPT / LPT report normally carries.
 */
import { Magnet, Droplets, ClipboardList, Settings2, PenLine, Upload } from 'lucide-react';
import { byId } from './engine/helpers';
import { headerTop, signOff, signatures, reportOnChange, ulrBeforeSave, REPORT_REFS } from './reportCommon';
import { detailTable, mapInwardItem, LABEL_FIELDS, reportList } from './utReport';
import { fmtDate } from '../utils/format';

const common = (key, process) => [
  ...headerTop({ key, process, sources: ['From Inward', 'Manual'] }),
  { name: 'jobType', label: 'Job Type', type: 'text' },
  { name: 'jobDescription', label: 'Job Description', type: 'text', span: 2 },
  { name: 'material', label: 'Material', type: 'lookup', master: 'materials', required: true, quickAdd: true },
  { name: 'conditionOfSample', label: 'Condition Of Sample', type: 'text' },
  { name: 'surfaceCondition', label: 'Sur. Condition', type: 'text' },
  { name: 'stageOfExam', label: 'Stage Of Exa.', type: 'text' },
  { name: 'extentOfExam', label: 'Extent Of Exa.', type: 'text' },
  { name: 'procedureNo', label: 'Procedure No.', type: 'lookup', master: 'procedures', filter: (p) => p.process === process },
  { name: 'referenceStandard', label: 'Reference Std.', type: 'lookup', master: 'referenceStandards' },
  { name: 'acceptanceStandard', label: 'Acceptance Std.', type: 'lookup', master: 'acceptanceStandards', required: true },
  { name: 'tpi', label: 'TPI Agency / Contractor', type: 'labelled', labelName: 'tpiLabel', defaultLabel: 'TPI Agency / Contractor' },
  { name: 'testCarriedOut', label: 'Test Carried Out at', type: 'text' },
  { name: 'surfaceTemp', label: 'Surface Temp.', type: 'text' },
  { name: 'lightIntensity', label: 'Light Intensity (lux)', type: 'text' },
];

const matInfo = (refs, col, id) => { const m = byId(refs[col], id); return m ? `${m.batchNo || ''}${m.manufacturer ? ' · ' + m.manufacturer : ''}${m.mfgDate ? ' · ' + fmtDate(m.mfgDate) : ''}` : ''; };

export const mptReports = {
  key: 'mptReports', title: 'MPT Report', singular: 'MPT Report', printTitle: 'Magnetic Particle Examination Report', icon: Magnet,
  numberField: 'reportNo', numberKey: 'mptReport', numberLabel: 'Report No.', dateField: 'reportDate',
  refs: [...REPORT_REFS, 'mptEquipments', 'mptMaterials'],
  viewSubtitle: (d, { refs }) => `${byId(refs.clients, d.customerId)?.name || ''} · ${d.jobDescription || ''}`,
  sections: [
    { title: 'Report Information', icon: ClipboardList, fields: common('mptReports', 'MPT') },
    { title: 'Technique', icon: Settings2, fields: [
      { name: 'equipmentId', label: 'MPT Equipment', type: 'ref', ref: 'mptEquipments', required: true, quickAdd: true },
      { name: 'equipmentInfo', label: 'Equipment Sr. No. / Cali Due', type: 'computed' },
      { name: 'technique', label: 'Technique', type: 'select', options: ['Yoke', 'Prod', 'Coil', 'Bench (Head shot)', 'Permanent Magnet'] },
      { name: 'current', label: 'Current', type: 'select', options: ['AC', 'DC', 'HWDC'] },
      { name: 'magnetization', label: 'Magnetization', type: 'select', options: ['Continuous', 'Residual'] },
      { name: 'method', label: 'Method', type: 'select', options: ['Wet Visible', 'Wet Fluorescent', 'Dry Powder'] },
      { name: 'poleSpacing', label: 'Pole Spacing', type: 'text' },
      { name: 'liftingPower', label: 'Lifting Power Check', type: 'text' },
      { name: 'consumableId', label: 'MPT Material (Ink / Powder)', type: 'ref', ref: 'mptMaterials', required: true },
      { name: 'consumableInfo', label: 'Batch / Manufacturer / Mfg.', type: 'computed' },
      { name: 'contrastId', label: 'Contrast Paint', type: 'ref', ref: 'mptMaterials' },
      { name: 'fieldIndicator', label: 'Field Indicator', type: 'text', placeholder: 'e.g. Pie gauge' },
      { name: 'demagnetization', label: 'Demagnetization', type: 'select', options: ['Not Required', 'Done'] },
      { name: 'postCleaning', label: 'Post Cleaning', type: 'select', options: ['Done', 'Not Required'] },
      ...LABEL_FIELDS(false),
    ] },
  ],
  tables: [detailTable('mptReports', { findingsProcess: 'MPT' })],
  footer: [
    { title: 'Uploads', icon: Upload, fields: [{ name: 'uploads', label: 'Uploads', type: 'files' }] },
    { title: 'Sign-off', icon: PenLine, fields: [...signOff, { name: 'remark', label: 'Remark', type: 'textarea', span: 2 }] },
  ],
  compute: (d, ctx) => {
    const e = byId(ctx.refs.mptEquipments, d.equipmentId);
    return { equipmentInfo: e ? `${e.serialNo || ''}${e.caliDueDate ? ' · due ' + fmtDate(e.caliDueDate) : ''}` : '', consumableInfo: matInfo(ctx.refs, 'mptMaterials', d.consumableId) };
  },
  onChange: reportOnChange('mptReports', mapInwardItem),
  beforeSave: ulrBeforeSave,
  signatures,
  list: reportList(),
};

export const lptReports = {
  key: 'lptReports', title: 'LPT Report', singular: 'LPT Report', printTitle: 'Liquid Penetrant Examination Report', icon: Droplets,
  numberField: 'reportNo', numberKey: 'lptReport', numberLabel: 'Report No.', dateField: 'reportDate',
  refs: [...REPORT_REFS, 'lptMaterials'],
  viewSubtitle: (d, { refs }) => `${byId(refs.clients, d.customerId)?.name || ''} · ${d.jobDescription || ''}`,
  sections: [
    { title: 'Report Information', icon: ClipboardList, fields: common('lptReports', 'LPT') },
    { title: 'Technique', icon: Settings2, fields: [
      { name: 'penetrantType', label: 'Penetrant Type', type: 'select', options: ['Visible (Type II)', 'Fluorescent (Type I)'] },
      { name: 'removalMethod', label: 'Removal Method', type: 'select', options: ['Solvent Removable (C)', 'Water Washable (A)', 'Post Emulsifiable (B/D)'] },
      { name: 'cleanerId', label: 'Cleaner', type: 'ref', ref: 'lptMaterials', required: true, filter: (m) => m.materialType === 'Cleaner' },
      { name: 'cleanerInfo', label: 'Cleaner Batch', type: 'computed' },
      { name: 'penetrantId', label: 'Penetrant', type: 'ref', ref: 'lptMaterials', required: true, filter: (m) => m.materialType === 'Penetrant' },
      { name: 'penetrantInfo', label: 'Penetrant Batch', type: 'computed' },
      { name: 'developerId', label: 'Developer', type: 'ref', ref: 'lptMaterials', required: true, filter: (m) => m.materialType === 'Developer' },
      { name: 'developerInfo', label: 'Developer Batch', type: 'computed' },
      { name: 'dwellTime', label: 'Penetrant Dwell Time', type: 'text', placeholder: 'e.g. 10 min' },
      { name: 'developingTime', label: 'Developing Time', type: 'text', placeholder: 'e.g. 10 min' },
      { name: 'preCleaning', label: 'Pre Cleaning', type: 'text' },
      { name: 'postCleaning', label: 'Post Cleaning', type: 'select', options: ['Done', 'Not Required'] },
      ...LABEL_FIELDS(false),
    ] },
  ],
  tables: [detailTable('lptReports', { findingsProcess: 'LPT' })],
  footer: [
    { title: 'Uploads', icon: Upload, fields: [{ name: 'uploads', label: 'Uploads', type: 'files' }] },
    { title: 'Sign-off', icon: PenLine, fields: [...signOff, { name: 'remark', label: 'Remark', type: 'textarea', span: 2 }] },
  ],
  compute: (d, ctx) => ({
    cleanerInfo: matInfo(ctx.refs, 'lptMaterials', d.cleanerId), penetrantInfo: matInfo(ctx.refs, 'lptMaterials', d.penetrantId),
    developerInfo: matInfo(ctx.refs, 'lptMaterials', d.developerId),
  }),
  onChange: reportOnChange('lptReports', mapInwardItem),
  beforeSave: ulrBeforeSave,
  signatures,
  list: reportList(),
};
