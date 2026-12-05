/**
 * Master records, in the same order as the reference system's Master menu.
 * Every dropdown in transactions and reports reads from these collections.
 * `seed` values are inserted once (first administrator login) when a collection is empty.
 */
import {
  Globe2, Map, MapPin, UserCheck, Search, Gauge, BadgeCheck, Film, Aperture, ListOrdered, BookOpen, BookCheck, Layers, Camera,
  Magnet, Cpu, Radio, Waves, Droplets, Tags, Percent, Landmark, Ruler, Workflow, Warehouse, ShieldCheck, ScanSearch, Hash, Wrench,
} from 'lucide-react';

const ALL = ['admin', 'manager', 'accounts', 'employee'];
const OPS = ['admin', 'manager'];
const FIN = ['admin', 'accounts'];

export const PROCESSES = ['RT', 'UT', 'MPT', 'LPT'];
const STATUS = { name: 'active', label: 'Status', type: 'select', options: ['Active', 'Inactive'], default: 'Active', required: true };
const AUDIT = ['updatedBy', 'updatedAt', 'createdBy', 'createdAt'];

function master({ title, singular, icon, nameLabel, extra = [], seed = [], columns, access, more = false, unique = true }) {
  return {
    title, singular, icon, group: 'Master', more, labelField: 'name', uniqueField: unique ? 'name' : undefined, lookup: true,
    access: access || { view: ALL, edit: OPS },
    fields: [{ name: 'name', label: nameLabel || singular, type: 'text', required: true }, ...extra, STATUS],
    columns: ['name', ...(columns || extra.filter((f) => f.type !== 'textarea' && f.type !== 'file').map((f) => f.name)), 'active', ...AUDIT],
    filters: ['active'],
    seed: seed.map((s) => (typeof s === 'string' ? { name: s, active: 'Active' } : { active: 'Active', ...s })),
  };
}

const INDIAN_STATES = [
  ['Jammu and Kashmir', '01'], ['Himachal Pradesh', '02'], ['Punjab', '03'], ['Chandigarh', '04'], ['Uttarakhand', '05'], ['Haryana', '06'],
  ['Delhi', '07'], ['Rajasthan', '08'], ['Uttar Pradesh', '09'], ['Bihar', '10'], ['Sikkim', '11'], ['Arunachal Pradesh', '12'], ['Nagaland', '13'],
  ['Manipur', '14'], ['Mizoram', '15'], ['Tripura', '16'], ['Meghalaya', '17'], ['Assam', '18'], ['West Bengal', '19'], ['Jharkhand', '20'],
  ['Odisha', '21'], ['Chhattisgarh', '22'], ['Madhya Pradesh', '23'], ['Gujarat', '24'], ['Dadra and Nagar Haveli and Daman and Diu', '26'],
  ['Maharashtra', '27'], ['Karnataka', '29'], ['Goa', '30'], ['Lakshadweep', '31'], ['Kerala', '32'], ['Tamil Nadu', '33'], ['Puducherry', '34'],
  ['Andaman and Nicobar Islands', '35'], ['Telangana', '36'], ['Andhra Pradesh', '37'], ['Ladakh', '38'],
];
const CITIES = {
  Gujarat: ['Rajkot', 'Ahmedabad', 'Vadodara', 'Surat', 'Bharuch', 'Ankleshwar', 'Dahej', 'Hazira', 'Jamnagar', 'Bhavnagar', 'Gandhinagar',
    'Mehsana', 'Morbi', 'Vapi', 'Valsad', 'Halol', 'Kalol', 'Sanand', 'Anand', 'Nadiad', 'Mundra', 'Gandhidham', 'Shapar', 'Metoda'],
  Maharashtra: ['Mumbai', 'Pune', 'Nashik', 'Aurangabad', 'Nagpur', 'Thane', 'Navi Mumbai', 'Tarapur'],
  Rajasthan: ['Jaipur', 'Udaipur', 'Jodhpur', 'Kota', 'Bhilwara'], 'Madhya Pradesh': ['Indore', 'Bhopal', 'Pithampur'],
  Karnataka: ['Bengaluru', 'Mangaluru'], 'Tamil Nadu': ['Chennai', 'Coimbatore', 'Hosur'], Telangana: ['Hyderabad'], Delhi: ['New Delhi'],
};

export const MASTERS = {
  countries: master({ title: 'Country', singular: 'Country', icon: Globe2, seed: ['India'] }),
  states: master({
    title: 'State', singular: 'State', icon: Map, unique: false,
    extra: [{ name: 'gstCode', label: 'GST Code', type: 'text', maxLength: 2 }, { name: 'countryId', label: 'Country', type: 'ref', ref: 'countries', required: true }],
  }),
  cities: master({
    title: 'City', singular: 'City', icon: MapPin, unique: false,
    extra: [
      { name: 'countryId', label: 'Country', type: 'ref', ref: 'countries', required: true },
      { name: 'stateId', label: 'State', type: 'ref', ref: 'states', required: true, dependsOn: { field: 'countryId', key: 'countryId' } },
    ],
    columns: ['stateId', 'countryId'],
  }),
  // clients (Customer) is defined in config.jsx
  operators: master({
    title: 'Operator', singular: 'Operator', icon: UserCheck, nameLabel: 'Operator Name',
    extra: [
      { name: 'designation', label: 'Designation', type: 'text' },
      { name: 'qualification', label: 'Qualification / Level', type: 'text', placeholder: 'e.g. ASNT Level II RT, UT' },
      { name: 'certificateNo', label: 'Certificate No.', type: 'text' },
      { name: 'certificateExpiry', label: 'Certificate Expiry', type: 'date' },
      { name: 'mobile', label: 'Mobile', type: 'tel' },
      { name: 'email', label: 'Email', type: 'email' },
      { name: 'signature', label: 'Signature (image)', type: 'file', accept: 'image/*', help: 'Printed on reports when this operator signs' },
    ],
    columns: ['designation', 'qualification', 'certificateExpiry', 'mobile'],
  }),
  findings: master({
    title: 'Findings', singular: 'Finding', icon: Search, nameLabel: 'Findings',
    extra: [{ name: 'process', label: 'Process', type: 'select', options: ['All', ...PROCESSES], default: 'All' }],
    seed: ['No Recordable Indication', 'No Relevant Indication', 'Linear Indication', 'Rounded Indication', 'Porosity', 'Slag Inclusion',
      'Lack of Fusion', 'Incomplete Penetration', 'Crack', 'Undercut', 'Shrinkage', 'Sand / Slag', 'Gas Hole', 'Tungsten Inclusion', 'Burn Through'],
  }),
  sensitivities: master({ title: 'Sensitivity', singular: 'Sensitivity', icon: Gauge, seed: ['1', '11', '12', '2%', '4', '5', '6', '7', '8'] }),
  results: master({ title: 'Result', singular: 'Result', icon: BadgeCheck, seed: ['Ok', 'Accepted', 'Rejected', 'Repair', 'Re-shoot', 'Not Ok'] }),
  films: master({
    title: 'Film', singular: 'Film Size', icon: Film, nameLabel: 'Film Size',
    extra: [{ name: 'sqInch', label: 'Area per Film (sq. inch)', type: 'number', step: 0.01, required: true, help: 'Used to calculate Total Sq. Inches on RT reports' }],
    seed: [{ name: '10 X 40 cm', sqInch: 62 }, { name: '10 X 24 cm', sqInch: 37.2 }, { name: '10 X 48 cm', sqInch: 74.4 },
      { name: '6 X 24 cm', sqInch: 22.32 }, { name: '8 X 10 inch', sqInch: 80 }, { name: '14 X 17 inch', sqInch: 238 }, { name: '4 X 10 inch', sqInch: 40 }],
  }),
  filmBrands: master({
    title: 'Film Brand', singular: 'Film Brand', icon: Aperture,
    extra: [{ name: 'manufacturer', label: 'Manufacturer', type: 'text' }, { name: 'filmClass', label: 'Film Class', type: 'text', placeholder: 'e.g. ASTM Class I / ISO C3' }],
    seed: [{ name: 'Agfa D7', manufacturer: 'Agfa' }, { name: 'Agfa D4', manufacturer: 'Agfa' }, { name: 'Fuji IX100', manufacturer: 'Fujifilm' },
      { name: 'Fuji IX80', manufacturer: 'Fujifilm' }, { name: 'Carestream MX125', manufacturer: 'Carestream' }],
  }),
  procedures: master({
    title: 'Procedure Number', singular: 'Procedure', icon: ListOrdered, nameLabel: 'Procedure No.',
    extra: [{ name: 'process', label: 'Process', type: 'select', options: PROCESSES, required: true }, { name: 'revision', label: 'Revision', type: 'text' },
      { name: 'title', label: 'Title', type: 'text', span: 2 }],
  }),
  referenceStandards: master({
    title: 'Reference Standard', singular: 'Reference Standard', icon: BookOpen, nameLabel: 'Reference Std.',
    seed: ['ASME Sec V Art. 2', 'ASME Sec V Art. 4', 'ASME Sec V Art. 6', 'ASME Sec V Art. 7', 'ASTM E94', 'ASTM E1030', 'ASTM E165', 'ASTM E709',
      'ASTM A388', 'ASTM A609', 'ISO 17636-1', 'ISO 17640', 'ISO 3452-1', 'ISO 17638'],
  }),
  acceptanceStandards: master({
    title: 'Acceptance Standard', singular: 'Acceptance Standard', icon: BookCheck, nameLabel: 'Acc. Standard',
    seed: ['ASME Sec VIII Div 1 UW-51', 'ASME Sec VIII Div 1 App. 4', 'ASME B31.3', 'ASME B31.1', 'API 1104', 'AWS D1.1', 'ASTM E446', 'ASTM E186',
      'ASTM E280', 'ASTM A609', 'MSS SP-54', 'MSS SP-53', 'MSS SP-55', 'ASME B16.34', 'ISO 10675-1', 'ISO 5817', 'Customer Specification'],
  }),
  materials: master({
    title: 'Material', singular: 'Material', icon: Layers,
    seed: ['Carbon Steel', 'Stainless Steel', 'Alloy Steel', 'WCB', 'CF8 / CF8M', 'WC6 / WC9', 'SA 516 Gr. 70', 'SA 106 Gr. B', 'Duplex SS', 'Cast Iron', 'Aluminium'],
  }),
  rtCameras: master({
    title: 'RT Camera', singular: 'RT Camera', icon: Camera, nameLabel: 'Camera', unique: false,
    extra: [
      { name: 'serialNo', label: 'Serial No.', type: 'text', required: true },
      { name: 'radiationSource', label: 'Radiation Source', type: 'select', options: ['Ir-192', 'Co-60', 'Se-75', 'X-Ray'], default: 'Ir-192', required: true },
      { name: 'sourceSize', label: 'Source Size', type: 'text', placeholder: 'e.g. 1.35 × 2.7 mm' },
      { name: 'sourceStrength', label: 'Source Strength (Ci)', type: 'number', step: 0.01 },
      { name: 'xrayKv', label: 'X-Ray kV (for X-ray units)', type: 'text' },
      { name: 'aerbNo', label: 'AERB / eLORA No.', type: 'text' },
    ],
    columns: ['serialNo', 'radiationSource', 'sourceSize', 'sourceStrength'],
  }),
  mptMaterials: master({
    title: 'MPT Material', singular: 'MPT Material', icon: Magnet, unique: false,
    extra: [{ name: 'batchNo', label: 'Batch No.', type: 'text', required: true }, { name: 'manufacturer', label: 'Manufacturer', type: 'text', required: true },
      { name: 'mfgDate', label: 'Mfg. Date', type: 'date', required: true }, { name: 'expiryDate', label: 'Expiry Date', type: 'date' }],
    columns: ['batchNo', 'manufacturer', 'mfgDate'],
  }),
  mptEquipments: master({
    title: 'MPT Equipment', singular: 'MPT Equipment', icon: Cpu, nameLabel: 'Equipment', unique: false,
    extra: [{ name: 'make', label: 'Make', type: 'text' }, { name: 'type', label: 'Type', type: 'select', options: ['AC Yoke', 'AC/DC Yoke', 'Prod', 'Bench', 'Coil', 'Permanent Magnet'] },
      { name: 'serialNo', label: 'Serial No.', type: 'text', required: true }, { name: 'caliDueDate', label: 'Cali Due Date', type: 'date' }],
  }),
  utEquipments: master({
    title: 'UT Equipment', singular: 'UT Equipment', icon: Radio, nameLabel: 'Equipment', unique: false,
    extra: [{ name: 'make', label: 'Make', type: 'text' }, { name: 'type', label: 'Type', type: 'text', placeholder: 'e.g. DGS / Flaw Detector' },
      { name: 'serialNo', label: 'Serial No.', type: 'text', required: true }, { name: 'caliDueDate', label: 'Cali Due Date', type: 'date' }],
  }),
  utProbes: master({
    title: 'UT Probe', singular: 'UT Probe', icon: Waves, nameLabel: 'Probe Name', unique: false,
    extra: [{ name: 'probeType', label: 'Type of Probe', type: 'select', options: ['NORMAL', 'ANGLE', 'TR / DUAL', 'PAUT', 'TOFD'], required: true },
      { name: 'size', label: 'Size of Probe', type: 'text' }, { name: 'refractionAngle', label: 'Refraction Angle', type: 'text' },
      { name: 'frequency', label: 'Frequency (MHz)', type: 'text' }, { name: 'make', label: 'Make', type: 'text' }, { name: 'serialNo', label: 'Probe Sr. No.', type: 'text' }],
    columns: ['probeType', 'size', 'refractionAngle', 'frequency', 'serialNo'],
  }),
  lptMaterials: master({
    title: 'LPT Material', singular: 'LPT Material', icon: Droplets, unique: false,
    extra: [{ name: 'materialType', label: 'Type', type: 'select', options: ['Cleaner', 'Penetrant', 'Developer'], required: true },
      { name: 'batchNo', label: 'Batch No.', type: 'text', required: true }, { name: 'manufacturer', label: 'Manufacturer', type: 'text', required: true },
      { name: 'mfgDate', label: 'Mfg. Date', type: 'date', required: true }, { name: 'expiryDate', label: 'Expiry Date', type: 'date' }],
    columns: ['materialType', 'batchNo', 'manufacturer', 'mfgDate'],
  }),
  infoTypes: master({
    title: 'Information Type', singular: 'Information Type', icon: Tags,
    extra: [{ name: 'unit', label: 'Unit', type: 'select', options: ['Nos', 'Joint', 'Spot', 'Film', 'Inch-Dia', 'Meter', 'Sq. Inch', 'Kg', 'Lot'] }],
    seed: [{ name: 'Weld Joint', unit: 'Joint' }, { name: 'Casting', unit: 'Nos' }, { name: 'Forging', unit: 'Nos' }, { name: 'Pipe', unit: 'Inch-Dia' },
      { name: 'Plate', unit: 'Meter' }, { name: 'Spot', unit: 'Spot' }, { name: 'Butt Weld', unit: 'Joint' }, { name: 'Fillet Weld', unit: 'Joint' }],
  }),
  gstConfigs: master({
    title: 'GST Configuration', singular: 'Tax Type', icon: Percent, nameLabel: 'Tax Type', access: { view: ALL, edit: FIN },
    extra: [{ name: 'sgst', label: 'SGST %', type: 'number', step: 0.01, default: 0 }, { name: 'cgst', label: 'CGST %', type: 'number', step: 0.01, default: 0 },
      { name: 'igst', label: 'IGST %', type: 'number', step: 0.01, default: 0 }],
    seed: [{ name: 'GST 18% (CGST + SGST)', sgst: 9, cgst: 9, igst: 0 }, { name: 'IGST 18%', sgst: 0, cgst: 0, igst: 18 }, { name: 'Exempt', sgst: 0, cgst: 0, igst: 0 }],
  }),
  banks: master({
    title: 'Bank', singular: 'Bank', icon: Landmark, nameLabel: 'Bank Name', access: { view: ALL, edit: FIN }, unique: false,
    extra: [{ name: 'accountName', label: 'Account Name', type: 'text' }, { name: 'accountNo', label: 'Account No.', type: 'text', required: true },
      { name: 'ifsc', label: 'IFSC', type: 'text' }, { name: 'branch', label: 'Branch', type: 'text' }],
  }),
  iqis: master({
    title: 'IQI', singular: 'IQI', icon: Ruler, nameLabel: 'IQI Designation',
    extra: [{ name: 'iqiType', label: 'Type', type: 'select', options: ['Wire', 'Hole (Plaque)', 'Step Hole'] }, { name: 'standard', label: 'Standard', type: 'text' },
      { name: 'material', label: 'Material', type: 'text' }],
    seed: [{ name: '10 FE EN', iqiType: 'Wire', standard: 'EN ISO 19232-1' }, { name: '6 FE EN', iqiType: 'Wire', standard: 'EN ISO 19232-1' },
      { name: 'ASTM 1A', iqiType: 'Wire', standard: 'ASTM E747' }, { name: 'ASTM 1B', iqiType: 'Wire', standard: 'ASTM E747' }],
  }),
  // ---- Additional masters used by the forms (shown under "More") ----
  processes: master({
    title: 'Process', singular: 'Process', icon: Workflow, more: true,
    extra: [{ name: 'fullName', label: 'Full Name', type: 'text' }],
    seed: [{ name: 'RT', fullName: 'Radiographic Testing' }, { name: 'UT', fullName: 'Ultrasonic Testing' }, { name: 'MPT', fullName: 'Magnetic Particle Testing' },
      { name: 'LPT', fullName: 'Liquid Penetrant Testing' }],
  }),
  locations: master({ title: 'Location', singular: 'Location', icon: Warehouse, more: true, seed: ['Lab', 'Site', 'Customer Works'] }),
  inspectionAgencies: master({ title: 'Inspection Agency', singular: 'Inspection Agency', icon: ShieldCheck, more: true, seed: ['Self', 'Customer QA', 'TPI'] }),
  sampleConditions: master({ title: 'Condition of Sample', singular: 'Condition', icon: ScanSearch, more: true, seed: ['As Welded', 'Ground Flush', 'Machined', 'As Cast', 'Shot Blasted', 'Painted'] }),
  scopes: master({
    title: 'Scope', singular: 'Scope', icon: Percent, more: true,
    extra: [{ name: 'percent', label: 'Coverage (%)', type: 'number', min: 0, max: 100, help: 'Used to suggest Req. Qty from Total Qty' }],
    seed: [{ name: '100%', percent: 100 }, { name: '50%', percent: 50 }, { name: '25%', percent: 25 }, { name: '10%', percent: 10 }, { name: '5%', percent: 5 }, { name: 'Spot' }],
  }),
  sacCodes: master({
    title: 'SAC Code', singular: 'SAC', icon: Hash, nameLabel: 'SAC Code', more: true, access: { view: ALL, edit: FIN },
    extra: [{ name: 'description', label: 'Description', type: 'text', span: 2 }],
    seed: [{ name: '998346', description: 'Technical testing and analysis services' }],
  }),
  instrumentTypes: { ...master({
    title: 'Instrument Type', singular: 'Instrument Type', icon: Wrench,
    extra: [{ name: 'calibrationFrequency', label: 'Calibration Frequency (months)', type: 'number', default: 12 }],
    seed: ['UT Flaw Detector', 'Thickness Gauge', 'MPI Yoke', 'Survey Meter', 'Pocket Dosimeter', 'Densitometer', 'Film Viewer', 'Calibration Block',
      'Gamma Ray Projector', 'X-Ray Machine', 'Lux Meter', 'Thermometer', 'Hardness Tester', 'PMI Analyzer'],
  }), group: 'Instrument' },
};

/** Inserts Indian states (with GST codes) and common cities once. */
export async function seedGeo(api, user) {
  const india = (await api.list('countries')).find((c) => c.name === 'India');
  if (!india) return;
  let states = await api.list('states');
  if (!states.length) {
    for (const [name, gstCode] of INDIAN_STATES) await api.create('states', { name, gstCode, countryId: india.id, active: 'Active' }, user);
    states = await api.list('states');
  }
  if (!(await api.list('cities')).length) {
    for (const [stateName, list] of Object.entries(CITIES)) {
      const st = states.find((s) => s.name === stateName);
      if (st) for (const name of list) await api.create('cities', { name, stateId: st.id, countryId: india.id, active: 'Active' }, user);
    }
  }
}

