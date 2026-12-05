/**
 * Declarative module definitions. Each module drives a full CRUD screen
 * (table, search, filters, add/edit form, details view, CSV export, print).
 */
import {
  Users, Building2, Truck, ClipboardList, FileSearch, FileCheck2, CalendarCheck, Clock4, Cpu, Radiation,
  Package, ShoppingCart, Wallet, Receipt, IndianRupee, ScrollText,
} from 'lucide-react';
import { NDT_METHODS, BRANCHES, DESIGNATIONS, DEPARTMENTS, STANDARDS, STATES, PAY_MODES, ISOTOPES } from './options';
import { inr, num, daysUntil, daysBetween } from '../utils/format';
import Badge from '../components/ui/Badge';
import { api } from '../services/db';
import { MASTERS } from './masters';
import { FILM_INSTRUMENT } from './filmInstrument';
import InspectionReportDocument from '../components/InspectionReportDocument';

const ALL = ['admin', 'manager', 'accounts', 'employee'];
const OPS = ['admin', 'manager'];
const FIN = ['admin', 'accounts'];

const dueBadge = (d, label = 'Due') => {
  const n = daysUntil(d);
  if (n == null) return null;
  if (n < 0) return <Badge tone="red">Overdue {Math.abs(n)}d</Badge>;
  if (n <= 30) return <Badge tone="amber">{label} in {n}d</Badge>;
  return null;
};

export function currentActivity(row) {
  const hl = ISOTOPES[row.isotope];
  if (!hl || !row.initialActivity || !row.referenceDate) return null;
  const t = Math.max(0, daysBetween(row.referenceDate));
  return Number(row.initialActivity) * Math.pow(0.5, t / hl);
}

export const MODULES = {
  /* ------------------------------ Operations ------------------------------ */
  enquiries: {
    title: 'Enquiries & Quotations', singular: 'Enquiry', icon: FileSearch, group: 'Transaction', more: true,
    access: { view: ['admin', 'manager', 'accounts'], edit: OPS },
    numberField: 'enquiryNo', numberPrefix: 'ENQ', numberKey: 'enquiry',
    fields: [
      { name: 'enquiryNo', label: 'Enquiry No.', type: 'text', auto: true },
      { name: 'date', label: 'Enquiry Date', type: 'date', required: true, default: 'today' },
      { name: 'clientId', label: 'Client', type: 'ref', ref: 'clients', required: true },
      { name: 'contactPerson', label: 'Contact Person', type: 'text' },
      { name: 'subject', label: 'Subject / Project', type: 'text', required: true, span: 2 },
      { name: 'methods', label: 'NDT Methods Required', type: 'multilookup', master: 'processes', span: 2 },
      { name: 'location', label: 'Work Location', type: 'text' },
      { name: 'source', label: 'Enquiry Source', type: 'select', options: ['Email', 'Phone', 'Walk-in', 'Website', 'Reference', 'Tender'] },
      { name: 'quotationNo', label: 'Quotation No.', type: 'text' },
      { name: 'quotedAmount', label: 'Quoted Amount (₹)', type: 'currency' },
      { name: 'followUpDate', label: 'Next Follow-up', type: 'date' },
      { name: 'status', label: 'Status', type: 'select', options: ['New', 'Quoted', 'Negotiation', 'Won', 'Lost'], default: 'New', required: true },
      { name: 'quotationFile', label: 'Quotation (PDF)', type: 'file', span: 2 },
      { name: 'remarks', label: 'Remarks', type: 'textarea', span: 2 },
    ],
    columns: ['enquiryNo', 'date', 'clientId', 'subject', 'quotedAmount', 'followUpDate', 'status'],
    filters: ['status', 'clientId'],
    dateField: 'date',
  },

  workOrders: {
    title: 'Job Work', singular: 'Job Work', icon: ClipboardList, group: 'Transaction', more: true,
    access: { view: ALL, edit: OPS },
    numberField: 'woNo', numberPrefix: 'JW', numberKey: 'jobWork',
    fields: [
      { name: 'woNo', label: 'W.O. No.', type: 'text', auto: true },
      { name: 'date', label: 'W.O. Date', type: 'date', required: true, default: 'today' },
      { name: 'clientId', label: 'Customer', type: 'ref', ref: 'clients', required: true },
      { name: 'inwardId', label: 'Material Inward', type: 'ref', ref: 'materialInwards', dependsOn: { field: 'clientId', key: 'customerId' } },
      { name: 'poNumber', label: 'Customer PO No.', type: 'text' },
      { name: 'poDate', label: 'PO Date', type: 'date' },
      { name: 'poValue', label: 'PO Value (₹)', type: 'currency' },
      { name: 'project', label: 'Project / Job Description', type: 'text', required: true, span: 2 },
      { name: 'siteLocation', label: 'Site Location', type: 'text' },
      { name: 'branch', label: 'Branch', type: 'select', options: BRANCHES },
      { name: 'methods', label: 'NDT Processes', type: 'multilookup', master: 'processes', required: true, span: 2 },
      { name: 'standard', label: 'Code / Standard', type: 'select', options: STANDARDS },
      { name: 'priority', label: 'Priority', type: 'select', options: ['Low', 'Normal', 'High', 'Urgent'], default: 'Normal' },
      { name: 'startDate', label: 'Start Date', type: 'date' },
      { name: 'targetDate', label: 'Target Completion', type: 'date' },
      { name: 'assignedTo', label: 'Assigned Manpower', type: 'multiref', ref: 'employees', span: 2 },
      { name: 'equipment', label: 'Equipment Allotted', type: 'multiref', ref: 'equipment', span: 2 },
      { name: 'status', label: 'Status', type: 'select', options: ['Pending', 'In Progress', 'On Hold', 'Completed', 'Invoiced', 'Cancelled'], default: 'Pending', required: true },
      { name: 'progress', label: 'Progress (%)', type: 'number', min: 0, max: 100 },
      { name: 'poFile', label: 'PO / W.O. Document', type: 'file', span: 2 },
      { name: 'remarks', label: 'Scope / Remarks', type: 'textarea', span: 2 },
    ],
    columns: ['woNo', 'date', 'clientId', 'inwardId', 'project', 'methods', 'targetDate', 'status'],
    filters: ['status', 'clientId', 'priority', 'branch'],
    dateField: 'date',
    renderers: {
      targetDate: (v, row) => <span className="cell-stack">{v || '—'}{!['Completed', 'Invoiced', 'Cancelled'].includes(row.status) && dueBadge(v, 'Due')}</span>,
    },
  },

  inspectionReports: {
    title: 'Other Inspection Report', singular: 'Report', icon: FileCheck2, group: 'Report', more: true,
    access: { view: ALL, edit: ALL },
    numberField: 'reportNo', numberPrefix: 'RPT', numberKey: 'report',
    fields: [
      { name: 'reportNo', label: 'Report No.', type: 'text', auto: true },
      { name: 'date', label: 'Inspection Date', type: 'date', required: true, default: 'today' },
      { name: 'clientId', label: 'Customer', type: 'ref', ref: 'clients', required: true },
      { name: 'inwardId', label: 'Material Inward', type: 'ref', ref: 'materialInwards', dependsOn: { field: 'clientId', key: 'customerId' } },
      { name: 'workOrderId', label: 'Job Work', type: 'ref', ref: 'workOrders', dependsOn: { field: 'clientId', key: 'clientId' } },
      { name: 'method', label: 'Process', type: 'lookup', master: 'processes', required: true },
      { name: 'standard', label: 'Reference Standard', type: 'lookup', master: 'referenceStandards' },
      { name: 'procedureNo', label: 'Procedure No.', type: 'text' },
      { name: 'acceptance', label: 'Acceptance Standard', type: 'lookup', master: 'acceptanceStandards' },
      { name: 'component', label: 'Component / Item Description', type: 'text', span: 2 },
      { name: 'material', label: 'Material', type: 'lookup', master: 'materials' },
      { name: 'thickness', label: 'Thickness (mm)', type: 'number' },
      { name: 'jointsTested', label: 'Joints / Spots Tested', type: 'number' },
      { name: 'accepted', label: 'Accepted', type: 'number' },
      { name: 'rejected', label: 'Rejected', type: 'number' },
      { name: 'films', label: 'Films / Exposures Used', type: 'number' },
      { name: 'technique', label: 'Technique', type: 'select', options: ['SWSI', 'DWSI', 'DWDI (Elliptical)', 'DWDI (Superimposed)', 'Panoramic', 'Contact', 'Not applicable'] },
      { name: 'radiationEnergy', label: 'Radiation Energy', type: 'select', options: ['Gamma Rays (Ir-192)', 'Gamma Rays (Co-60)', 'Gamma Rays (Se-75)', 'X-Rays', 'Not applicable'] },
      { name: 'sourceStrength', label: 'Source Strength / kV-mA', type: 'text' },
      { name: 'filmTypeId', label: 'Film Used', type: 'ref', ref: 'filmTypes' },
      { name: 'sfd', label: 'SFD (mm)', type: 'number' },
      { name: 'iqi', label: 'IQI Type / Wire', type: 'text' },
      { name: 'sensitivity', label: 'Sensitivity', type: 'lookup', master: 'sensitivities' },
      { name: 'density', label: 'Density Range', type: 'text', placeholder: '2.0 – 4.0' },
      { name: 'surfaceCondition', label: 'Surface Condition', type: 'lookup', master: 'sampleConditions' },
      { name: 'result', label: 'Overall Result', type: 'select', options: ['Accepted', 'Rejected', 'Repair Required', 'Partially Accepted'], required: true },
      { name: 'technicianId', label: 'Tested By', type: 'ref', ref: 'employees' },
      { name: 'reviewerId', label: 'Reviewed By (Level II/III)', type: 'ref', ref: 'employees' },
      { name: 'status', label: 'Report Status', type: 'select', options: ['Draft', 'Under Review', 'Approved', 'Issued to Client'], default: 'Draft', required: true },
      { name: 'reportFile', label: 'Report File (PDF/Image)', type: 'file', span: 2 },
      { name: 'observations', label: 'Observations / Defects', type: 'textarea', span: 2 },
    ],
    columns: ['reportNo', 'date', 'clientId', 'inwardId', 'method', 'jointsTested', 'result', 'status'],
    printDoc: (row, ctx) => <InspectionReportDocument report={row} {...ctx} />,
    filters: ['status', 'result', 'method', 'clientId'],
    dateField: 'date',
  },

  jobLogs: {
    title: 'Daily Job Log', singular: 'Job Log', icon: Clock4, group: 'Transaction', more: true,
    access: { view: ALL, edit: ALL },
    fields: [
      { name: 'date', label: 'Date', type: 'date', required: true, default: 'today' },
      { name: 'employeeId', label: 'Employee', type: 'ref', ref: 'employees', required: true },
      { name: 'workOrderId', label: 'Work Order', type: 'ref', ref: 'workOrders', required: true },
      { name: 'method', label: 'Process', type: 'lookup', master: 'processes' },
      { name: 'site', label: 'Site', type: 'text' },
      { name: 'startTime', label: 'Start Time', type: 'time' },
      { name: 'endTime', label: 'End Time', type: 'time' },
      { name: 'hours', label: 'Hours Worked', type: 'number', step: 0.5 },
      { name: 'overtime', label: 'Overtime (hrs)', type: 'number', step: 0.5 },
      { name: 'quantity', label: 'Joints / Exposures Done', type: 'number' },
      { name: 'filmsUsed', label: 'Films Used', type: 'number' },
      { name: 'workDone', label: 'Work Done', type: 'textarea', span: 2 },
    ],
    columns: ['date', 'employeeId', 'workOrderId', 'method', 'hours', 'overtime', 'quantity'],
    filters: ['employeeId', 'workOrderId', 'method'],
    dateField: 'date',
    totals: ['hours', 'overtime', 'quantity', 'filmsUsed'],
  },

  /* ------------------------------- Manpower ------------------------------- */
  employees: {
    title: 'Employee', singular: 'Employee', icon: Users, group: 'Master', more: true,
    access: { view: ['admin', 'manager', 'accounts'], edit: OPS },
    labelField: 'name',
    fields: [
      { name: 'empCode', label: 'Employee Code', type: 'text', required: true },
      { name: 'name', label: 'Full Name', type: 'text', required: true },
      { name: 'designation', label: 'Designation', type: 'select', options: DESIGNATIONS, required: true },
      { name: 'department', label: 'Department', type: 'select', options: DEPARTMENTS },
      { name: 'branch', label: 'Branch', type: 'select', options: BRANCHES },
      { name: 'phone', label: 'Mobile', type: 'tel', required: true },
      { name: 'email', label: 'Email', type: 'email' },
      { name: 'dob', label: 'Date of Birth', type: 'date' },
      { name: 'joiningDate', label: 'Joining Date', type: 'date' },
      { name: 'certifications', label: 'Certifications (Method & Level)', type: 'multiselect', options: [
        'RT Level I', 'RT Level II', 'RT Level III', 'UT Level I', 'UT Level II', 'UT Level III', 'MT Level II', 'PT Level II',
        'PAUT Level II', 'TOFD Level II', 'ET Level II', 'VT Level II', 'LT Level II', 'RTFI', 'CSWIP 3.1', 'AERB Site-in-Charge', 'AERB Radiographer',
      ], span: 2 },
      { name: 'certExpiry', label: 'Earliest Certificate Expiry', type: 'date' },
      { name: 'eyeTestDue', label: 'Vision Test Due', type: 'date' },
      { name: 'tldBadgeNo', label: 'TLD Badge No.', type: 'text' },
      { name: 'aadhaarLast4', label: 'Aadhaar (last 4 digits)', type: 'text', maxLength: 4 },
      { name: 'emergencyContact', label: 'Emergency Contact', type: 'tel' },
      { name: 'status', label: 'Status', type: 'select', options: ['Active', 'On Leave', 'Resigned'], default: 'Active', required: true },
      { name: 'photo', label: 'Photo', type: 'file', accept: 'image/*' },
      { name: 'certFile', label: 'Certificates (PDF)', type: 'file' },
      { name: 'address', label: 'Address', type: 'textarea', span: 2 },
    ],
    columns: ['empCode', 'name', 'designation', 'branch', 'phone', 'certExpiry', 'status'],
    uniqueField: 'empCode',
    filters: ['status', 'designation', 'branch'],
    renderers: {
      certExpiry: (v) => <span className="cell-stack">{v || '—'}{dueBadge(v, 'Expires')}</span>,
    },
  },

  attendance: {
    title: 'Attendance', singular: 'Attendance', icon: CalendarCheck, group: 'Transaction', more: true,
    access: { view: ALL, edit: ['admin', 'manager'] },
    fields: [
      { name: 'date', label: 'Date', type: 'date', required: true, default: 'today' },
      { name: 'employeeId', label: 'Employee', type: 'ref', ref: 'employees', required: true },
      { name: 'status', label: 'Status', type: 'select', options: ['Present', 'Absent', 'Half Day', 'On Site', 'Leave', 'Holiday', 'Week Off'], required: true, default: 'Present' },
      { name: 'inTime', label: 'In Time', type: 'time' },
      { name: 'outTime', label: 'Out Time', type: 'time' },
      { name: 'location', label: 'Location / Site', type: 'text' },
      { name: 'workOrderId', label: 'Work Order', type: 'ref', ref: 'workOrders' },
      { name: 'remarks', label: 'Remarks', type: 'textarea', span: 2 },
    ],
    columns: ['date', 'employeeId', 'status', 'inTime', 'outTime', 'location'],
    filters: ['status', 'employeeId'],
    dateField: 'date',
  },

  /* ------------------------------- Assets ------------------------------- */
  equipment: {
    title: 'Instrument', singular: 'Instrument', icon: Cpu, group: 'Instrument',
    access: { view: ['admin', 'manager', 'employee'], edit: OPS },
    labelField: 'name', labelExtra: 'assetCode',
    fields: [
      { name: 'assetCode', label: 'Asset Code', type: 'text', required: true },
      { name: 'name', label: 'Equipment Name', type: 'text', required: true },
      { name: 'type', label: 'Instrument Type', type: 'lookup', master: 'instrumentTypes', required: true },
      { name: 'make', label: 'Make', type: 'text' },
      { name: 'model', label: 'Model', type: 'text' },
      { name: 'serialNo', label: 'Serial No.', type: 'text' },
      { name: 'branch', label: 'Location / Branch', type: 'select', options: BRANCHES },
      { name: 'assignedTo', label: 'Issued To', type: 'ref', ref: 'operators' },
      { name: 'purchaseDate', label: 'Purchase Date', type: 'date' },
      { name: 'calibrationDate', label: 'Last Calibration', type: 'date' },
      { name: 'calibrationDue', label: 'Calibration Due', type: 'date' },
      { name: 'calibratedBy', label: 'Calibration Agency', type: 'text' },
      { name: 'status', label: 'Status', type: 'select', options: ['Available', 'In Use', 'Under Repair', 'Calibration Due', 'Retired'], default: 'Available', required: true },
      { name: 'certificate', label: 'Calibration Certificate', type: 'file' },
      { name: 'remarks', label: 'Remarks', type: 'textarea', span: 2 },
    ],
    columns: ['assetCode', 'name', 'type', 'make', 'serialNo', 'calibrationDate', 'calibrationDue', 'status'],
    filters: ['status', 'type'],
    renderers: {
      calibrationDue: (v) => <span className="cell-stack">{v || '—'}{dueBadge(v)}</span>,
    },
  },

  sources: {
    title: 'Radiation Sources', singular: 'Source', icon: Radiation, group: 'Instrument', more: true,
    access: { view: ['admin', 'manager', 'employee'], edit: OPS },
    labelField: 'sourceNo',
    fields: [
      { name: 'sourceNo', label: 'Source Serial No.', type: 'text', required: true },
      { name: 'isotope', label: 'Isotope', type: 'select', options: Object.keys(ISOTOPES), required: true },
      { name: 'initialActivity', label: 'Activity at Reference (Ci)', type: 'number', step: 0.01, required: true },
      { name: 'referenceDate', label: 'Reference Date', type: 'date', required: true },
      { name: 'projectorId', label: 'Projector / Container', type: 'ref', ref: 'equipment' },
      { name: 'supplierId', label: 'Supplier', type: 'ref', ref: 'suppliers' },
      { name: 'aerbPermit', label: 'AERB Permit / eLORA No.', type: 'text' },
      { name: 'storageLocation', label: 'Storage Pit / Location', type: 'text' },
      { name: 'custodianId', label: 'Site-in-Charge / Custodian', type: 'ref', ref: 'employees' },
      { name: 'status', label: 'Status', type: 'select', options: ['In Storage', 'At Site', 'In Transit', 'Returned to Supplier', 'Disposed'], default: 'In Storage', required: true },
      { name: 'remarks', label: 'Remarks', type: 'textarea', span: 2 },
    ],
    columns: ['sourceNo', 'isotope', 'initialActivity', 'referenceDate', 'currentActivity', 'storageLocation', 'status'],
    filters: ['status', 'isotope'],
    virtual: {
      currentActivity: { label: 'Current Activity', value: (r) => currentActivity(r),
        render: (v) => (v == null ? '—' : <span className="cell-stack"><b>{num(v, 2)} Ci</b>{v < 10 && <Badge tone="amber">Low</Badge>}</span>) },
    },
  },

  inventory: {
    title: 'Store & Consumables', singular: 'Item', icon: Package, group: 'Film', more: true,
    access: { view: ['admin', 'manager', 'accounts', 'employee'], edit: ['admin', 'manager'] },
    labelField: 'name', labelExtra: 'itemCode',
    fields: [
      { name: 'itemCode', label: 'Item Code', type: 'text', required: true },
      { name: 'name', label: 'Item Name', type: 'text', required: true },
      { name: 'category', label: 'Category', type: 'select', required: true, options: [
        'X-Ray Film', 'Processing Chemicals', 'Lead Screens & Markers', 'Penetrant', 'Developer', 'Cleaner / Remover', 'Magnetic Ink',
        'Couplant', 'IQI / Penetrameter', 'PPE', 'Batteries', 'Stationery', 'Other',
      ] },
      { name: 'size', label: 'Size / Specification', type: 'text' },
      { name: 'unit', label: 'Unit', type: 'select', options: ['Nos', 'Box', 'Packet', 'Can', 'Litre', 'Kg', 'Set', 'Pair'], default: 'Nos' },
      { name: 'quantity', label: 'Stock Qty', type: 'number', required: true },
      { name: 'reorderLevel', label: 'Re-order Level', type: 'number' },
      { name: 'rate', label: 'Rate (₹)', type: 'currency' },
      { name: 'supplierId', label: 'Preferred Supplier', type: 'ref', ref: 'suppliers' },
      { name: 'branch', label: 'Store Location', type: 'select', options: BRANCHES },
      { name: 'batchNo', label: 'Batch No.', type: 'text' },
      { name: 'expiryDate', label: 'Expiry Date', type: 'date' },
      { name: 'remarks', label: 'Remarks', type: 'textarea', span: 2 },
    ],
    columns: ['itemCode', 'name', 'category', 'quantity', 'reorderLevel', 'stockValue', 'expiryDate'],
    filters: ['category', 'branch'],
    virtual: {
      stockValue: { label: 'Stock Value', value: (r) => (Number(r.quantity) || 0) * (Number(r.rate) || 0), render: (v) => inr(v) },
    },
    renderers: {
      quantity: (v, r) => <span className="cell-stack"><b>{num(v)} {r.unit}</b>{Number(v) <= Number(r.reorderLevel || 0) && <Badge tone="red">Low stock</Badge>}</span>,
      expiryDate: (v) => <span className="cell-stack">{v || '—'}{dueBadge(v, 'Expires')}</span>,
    },
  },

  /* ------------------------------- Masters ------------------------------- */
  clients: {
    title: 'Customer', singular: 'Customer', icon: Building2, group: 'Master',
    access: { view: ['admin', 'manager', 'accounts'], edit: ['admin', 'manager', 'accounts'] },
    labelField: 'name',
    fields: [
      { name: 'code', label: 'Customer Code', type: 'text' },
      { name: 'name', label: 'Customer Name', type: 'text', required: true },
      { name: 'contactPerson', label: 'Contact Person', type: 'text' },
      { name: 'phone', label: 'Phone', type: 'tel' },
      { name: 'email', label: 'Email', type: 'email' },
      { name: 'gstin', label: 'GSTIN', type: 'text', maxLength: 15, pattern: '^[0-9A-Z]{15}$' },
      { name: 'pan', label: 'PAN', type: 'text', maxLength: 10 },
      { name: 'countryId', label: 'Country', type: 'ref', ref: 'countries' },
      { name: 'stateId', label: 'State', type: 'ref', ref: 'states', dependsOn: { field: 'countryId', key: 'countryId' } },
      { name: 'cityId', label: 'City', type: 'ref', ref: 'cities', dependsOn: { field: 'stateId', key: 'stateId' } },
      { name: 'pincode', label: 'PIN Code', type: 'text', maxLength: 6 },
      { name: 'creditDays', label: 'Credit Period (days)', type: 'number', default: 30 },
      { name: 'vendorCode', label: 'Our Vendor Code at Client', type: 'text' },
      { name: 'status', label: 'Status', type: 'select', options: ['Active', 'Inactive'], default: 'Active' },
      { name: 'address', label: 'Billing Address', type: 'textarea', span: 2 },
    ],
    columns: ['code', 'name', 'contactPerson', 'phone', 'cityId', 'gstin', 'status'],
    filters: ['status', 'stateId'],
    uniqueField: 'name',
    beforeSave: geoNames,
  },

  suppliers: {
    title: 'Supplier', singular: 'Supplier', icon: Truck, group: 'Master', more: true,
    access: { view: ['admin', 'manager', 'accounts'], edit: ['admin', 'manager', 'accounts'] },
    labelField: 'name',
    fields: [
      { name: 'name', label: 'Supplier Name', type: 'text', required: true },
      { name: 'category', label: 'Category', type: 'select', options: ['Films & Chemicals', 'NDT Consumables', 'Equipment', 'Radiation Sources', 'Calibration Services', 'Transport', 'Other Services'] },
      { name: 'contactPerson', label: 'Contact Person', type: 'text' },
      { name: 'phone', label: 'Phone', type: 'tel' },
      { name: 'email', label: 'Email', type: 'email' },
      { name: 'gstin', label: 'GSTIN', type: 'text', maxLength: 15 },
      { name: 'countryId', label: 'Country', type: 'ref', ref: 'countries' },
      { name: 'stateId', label: 'State', type: 'ref', ref: 'states', dependsOn: { field: 'countryId', key: 'countryId' } },
      { name: 'cityId', label: 'City', type: 'ref', ref: 'cities', dependsOn: { field: 'stateId', key: 'stateId' } },
      { name: 'bankDetails', label: 'Bank Details', type: 'textarea', span: 2 },
      { name: 'address', label: 'Address', type: 'textarea', span: 2 },
    ],
    columns: ['name', 'category', 'contactPerson', 'phone', 'cityId', 'gstin'],
    filters: ['category'],
    uniqueField: 'name',
    beforeSave: geoNames,
  },

  /* ------------------------------- Finance ------------------------------- */
  purchases: {
    title: 'Purchase Orders', singular: 'Purchase Order', icon: ShoppingCart, group: 'Transaction', more: true,
    access: { view: ['admin', 'manager', 'accounts'], edit: ['admin', 'manager', 'accounts'] },
    numberField: 'poNo', numberPrefix: 'PO', numberKey: 'purchase',
    fields: [
      { name: 'poNo', label: 'PO No.', type: 'text', auto: true },
      { name: 'date', label: 'PO Date', type: 'date', required: true, default: 'today' },
      { name: 'supplierId', label: 'Supplier', type: 'ref', ref: 'suppliers', required: true },
      { name: 'itemId', label: 'Store Item', type: 'ref', ref: 'inventory' },
      { name: 'description', label: 'Description', type: 'text', required: true, span: 2 },
      { name: 'quantity', label: 'Quantity', type: 'number', required: true },
      { name: 'rate', label: 'Rate (₹)', type: 'currency', required: true },
      { name: 'gstRate', label: 'GST %', type: 'select', options: ['0', '5', '12', '18', '28'], default: '18' },
      { name: 'expectedDate', label: 'Expected Delivery', type: 'date' },
      { name: 'status', label: 'Status', type: 'select', options: ['Draft', 'Ordered', 'Received', 'Cancelled'], default: 'Ordered', required: true },
      { name: 'remarks', label: 'Remarks', type: 'textarea', span: 2 },
    ],
    columns: ['poNo', 'date', 'supplierId', 'description', 'quantity', 'total', 'status'],
    filters: ['status', 'supplierId'],
    dateField: 'date',
    virtual: {
      total: { label: 'Total (incl. GST)', value: (r) => (Number(r.quantity) || 0) * (Number(r.rate) || 0) * (1 + (Number(r.gstRate) || 0) / 100), render: (v) => inr(v) },
    },
    totals: ['total'],
    /** Receiving a PO adds its quantity to store stock once. */
    afterSave: async (row, prev) => {
      if (row.status === 'Received' && prev?.status !== 'Received' && row.itemId && !row.stockPosted) {
        const item = await api.get('inventory', row.itemId);
        if (item) {
          await api.update('inventory', item.id, { quantity: (Number(item.quantity) || 0) + (Number(row.quantity) || 0) });
          await api.update('purchases', row.id, { stockPosted: true });
          return `Stock of ${item.name} increased by ${row.quantity}.`;
        }
      }
      return null;
    },
  },

  expenses: {
    title: 'Expenses', singular: 'Expense', icon: Wallet, group: 'Transaction', more: true,
    access: { view: ALL, edit: ALL },
    approvalField: 'status', approvers: FIN.concat('manager'),
    fields: [
      { name: 'date', label: 'Date', type: 'date', required: true, default: 'today' },
      { name: 'category', label: 'Category', type: 'select', required: true, options: [
        'Travel', 'Fuel', 'Food', 'Lodging', 'Local Conveyance', 'Consumables', 'Film Processing', 'Equipment Repair',
        'Courier', 'Salary Advance', 'Office', 'Miscellaneous',
      ] },
      { name: 'employeeId', label: 'Employee', type: 'ref', ref: 'employees' },
      { name: 'workOrderId', label: 'Work Order', type: 'ref', ref: 'workOrders' },
      { name: 'amount', label: 'Amount (₹)', type: 'currency', required: true },
      { name: 'paymentMode', label: 'Payment Mode', type: 'select', options: PAY_MODES },
      { name: 'billNo', label: 'Bill / Voucher No.', type: 'text' },
      { name: 'status', label: 'Approval', type: 'select', options: ['Pending', 'Approved', 'Rejected', 'Reimbursed'], default: 'Pending', required: true },
      { name: 'billFile', label: 'Bill Photo / PDF', type: 'file', span: 2 },
      { name: 'description', label: 'Description', type: 'textarea', span: 2 },
    ],
    columns: ['date', 'category', 'employeeId', 'workOrderId', 'amount', 'paymentMode', 'status'],
    filters: ['status', 'category', 'employeeId'],
    dateField: 'date',
    totals: ['amount'],
  },

  payments: {
    title: 'Payments Received', singular: 'Payment', icon: IndianRupee, group: 'Transaction', more: true,
    access: { view: FIN, edit: FIN },
    numberField: 'receiptNo', numberPrefix: 'RCP', numberKey: 'receipt',
    fields: [
      { name: 'receiptNo', label: 'Receipt No.', type: 'text', auto: true },
      { name: 'date', label: 'Date', type: 'date', required: true, default: 'today' },
      { name: 'clientId', label: 'Client', type: 'ref', ref: 'clients', required: true },
      { name: 'invoiceId', label: 'Against Invoice', type: 'ref', ref: 'invoices' },
      { name: 'amount', label: 'Amount Received (₹)', type: 'currency', required: true },
      { name: 'tds', label: 'TDS Deducted (₹)', type: 'currency' },
      { name: 'mode', label: 'Mode', type: 'select', options: PAY_MODES, required: true },
      { name: 'reference', label: 'UTR / Cheque No.', type: 'text' },
      { name: 'remarks', label: 'Remarks', type: 'textarea', span: 2 },
    ],
    columns: ['receiptNo', 'date', 'clientId', 'invoiceId', 'amount', 'tds', 'mode'],
    filters: ['clientId', 'mode'],
    dateField: 'date',
    totals: ['amount', 'tds'],
    afterSave: async (row, prev) => {
      const ids = new Set([row?.invoiceId, prev?.invoiceId].filter(Boolean));
      for (const id of ids) await syncInvoicePaid(id);
      return null;
    },
    afterDelete: async (row) => { if (row.invoiceId) await syncInvoicePaid(row.invoiceId); },
  },
};

/** Recomputes an invoice's paid amount and status from its payments. */
export async function syncInvoicePaid(invoiceId) {
  const inv = await api.get('invoices', invoiceId);
  if (!inv) return;
  const pays = (await api.list('payments')).filter((p) => p.invoiceId === invoiceId);
  const paid = pays.reduce((s, p) => s + (Number(p.amount) || 0) + (Number(p.tds) || 0), 0);
  const total = Number(inv.grandTotal) || 0;
  const status = inv.status === 'Cancelled' ? 'Cancelled' : paid <= 0 ? 'Unpaid' : paid + 0.5 >= total ? 'Paid' : 'Partially Paid';
  await api.update('invoices', invoiceId, { paidAmount: paid, status });
}

/** Keeps plain-text state / city names on parties (used by invoices for GST place of supply and by reports). */
async function geoNames(data, { refs }) {
  const st = (refs.states || []).find((x) => x.id === data.stateId);
  const ct = (refs.cities || []).find((x) => x.id === data.cityId);
  return { ...data, state: st?.name || data.state || '', city: ct?.name || data.city || '' };
}

Object.assign(MODULES, MASTERS, FILM_INSTRUMENT);

/**
 * Main navigation — the reference system's seven menus, in the same order, each opening its submenu on hover (or tap).
 * A string item is a CRUD module from MODULES; an object item is a custom page or document type.
 * Modules flagged `more: true` (extra ERP features not in the reference) are listed under "More" at the end of a menu.
 */
const doc = (key, label) => ({ key, path: '/' + key, label });
export const NAV = [
  { group: 'Dashboard', items: [{ key: 'dashboard', path: '/', label: 'Dashboard' }] },
  { group: 'Master', items: ['countries', 'states', 'cities', 'clients', 'operators', 'findings', 'sensitivities', 'results', 'films', 'filmBrands',
    'procedures', 'referenceStandards', 'acceptanceStandards', 'materials', 'rtCameras', 'mptMaterials', 'mptEquipments', 'utEquipments', 'utProbes',
    'lptMaterials', 'infoTypes', 'gstConfigs', 'banks', 'iqis', doc('switchYear', 'Switch Year'),
    'processes', 'locations', 'inspectionAgencies', 'sampleConditions', 'scopes', 'sacCodes', 'suppliers', 'employees'] },
  { group: 'Transaction', items: [doc('materialInwards', 'Material Inward'), doc('inwardAuthorise', 'Inward Authorise'), doc('worksheets', 'Worksheet'),
    doc('rtReports', 'RT Report'), doc('utReports', 'UT Report'), doc('mptReports', 'MPT Report'), doc('lptReports', 'LPT Report'),
    doc('filmDCs', 'Film DC'), doc('materialOutwards', 'Material DC'), doc('invoices', 'Invoice'),
    'payments', 'workOrders', 'enquiries', 'jobLogs', 'attendance', 'expenses', 'purchases'] },
  { group: 'Film', items: ['filmInwards', 'filmIssues', doc('filmStock', 'Film Stock'), 'inventory'] },
  { group: 'Instrument', items: ['equipment', 'instrumentTypes', doc('calibrationPending', 'Instrument Calibration Pending List'), 'calibrations', 'instrumentMovements', 'sources'] },
  { group: 'Report', items: [doc('stockReport', 'Stock Report'), doc('masterReport', 'Master Report'), doc('filmLedger', 'Film Ledger Report'),
    doc('printRT', 'Print RT Report'), doc('printUT', 'Print UT Report'), doc('printMPT', 'Print MPT Report'), doc('printLPT', 'Print LPT Report'),
    doc('registers', 'Registers & MIS'), doc('analytics', 'Analytics'), 'inspectionReports'] },
  { group: 'Admin', items: [doc('users', 'User'), doc('roles', 'User Rights'), doc('settings', 'Company Profile'), doc('auditLogs', 'Audit Log'), doc('profile', 'Change Password')] },
];
/** Custom pages that are not part of the reference menu set (shown under "More"). */
export const MORE_PAGES = new Set(['registers', 'analytics']);

const R = { view: ['admin', 'manager', 'accounts'], edit: [] };
/** Default access for custom pages and document types (CRUD modules carry their own `access`). */
export const PAGE_ACCESS = {
  dashboard: { view: ALL, edit: [] },
  materialInwards: { view: ALL, edit: OPS }, inwardAuthorise: { view: OPS, edit: OPS }, worksheets: { view: ALL, edit: OPS },
  rtReports: { view: ALL, edit: ALL }, utReports: { view: ALL, edit: ALL }, mptReports: { view: ALL, edit: ALL }, lptReports: { view: ALL, edit: ALL },
  filmDCs: { view: ALL, edit: OPS }, materialOutwards: { view: ALL, edit: OPS }, invoices: { view: FIN.concat('manager'), edit: FIN },
  switchYear: { view: ALL, edit: ['admin'] }, filmStock: { view: ALL, edit: [] }, calibrationPending: { view: ALL, edit: [] },
  stockReport: R, masterReport: R, filmLedger: R, printRT: { view: ALL, edit: [] }, printUT: { view: ALL, edit: [] }, printMPT: { view: ALL, edit: [] },
  printLPT: { view: ALL, edit: [] }, registers: R, analytics: R,
  users: { view: ['admin'], edit: ['admin'] }, roles: { view: ['admin'], edit: ['admin'] }, settings: { view: ['admin'], edit: ['admin'] },
  auditLogs: { view: ['admin'], edit: [] }, profile: { view: ALL, edit: ALL },
};
