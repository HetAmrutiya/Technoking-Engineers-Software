/**
 * Company identity for this ERP instance. Everything that shows the company name, and every
 * browser-storage key, comes from here — so this build can never share data with another company's ERP.
 */
export const BRAND = {
  name: 'TECHNOKING ENGINEERS PVT. LTD.',
  displayName: 'Technoking Engineers Pvt. Ltd.',
  shortName: 'TEPL',
  mark: 'TK',
  product: 'Technoking ERP',
  tagline: 'NDT ERP Suite',
  // Unique id stamped into the database on first-run setup. The app refuses to open a database
  // that was set up for a different company (e.g. if the wrong Firebase project is configured).
  companyId: import.meta.env.VITE_COMPANY_ID || 'technoking-engineers',
  storagePrefix: 'tkepl:',
  defaults: { state: 'Gujarat', city: 'Shapar', phone: '7600648888, 7600578888', invoicePrefix: 'TEPL' },
};
export const lsKey = (k) => BRAND.storagePrefix + k;
