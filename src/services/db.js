import { BRAND, lsKey } from '../brand';
/**
 * Unified data layer.
 * - Firebase mode: Cloud Firestore + Firebase Storage
 * - Demo mode: browser localStorage (same API), so the app works before Firebase is configured.
 */
import {
  collection, doc, addDoc, updateDoc, deleteDoc, getDoc, setDoc, getDocs,
  onSnapshot, serverTimestamp, query, orderBy,
} from 'firebase/firestore';
import { ref as sRef, uploadBytes, getDownloadURL } from 'firebase/storage';
import { db, storage, isFirebaseEnabled } from './firebase';
import { callApi } from './serverApi';

const nowISO = () => new Date().toISOString();

/* ---------------------------- Local backend ---------------------------- */
const LS_PREFIX = BRAND.storagePrefix;
const listeners = {};
const safeGet = (k, fallback) => {
  try { const v = localStorage.getItem(LS_PREFIX + k); return v ? JSON.parse(v) : fallback; } catch { return fallback; }
};
const safeSet = (k, v) => { try { localStorage.setItem(LS_PREFIX + k, JSON.stringify(v)); } catch (e) { console.warn(e); } };
const memory = {};
const readCol = (col) => memory[col] ?? (memory[col] = safeGet('col:' + col, []));
const writeCol = (col, rows) => {
  memory[col] = rows;
  safeSet('col:' + col, rows);
  (listeners[col] || []).forEach((cb) => cb(sortRows(rows)));
};
const sortRows = (rows) => [...rows].sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

const local = {
  async list(col) { return sortRows(readCol(col)); },
  subscribe(col, cb) {
    (listeners[col] ||= []).push(cb);
    cb(sortRows(readCol(col)));
    return () => { listeners[col] = listeners[col].filter((x) => x !== cb); };
  },
  async get(col, id) { return readCol(col).find((r) => r.id === id) || null; },
  async create(col, data, user) {
    const row = { ...data, id: uid(), createdAt: nowISO(), updatedAt: nowISO(), createdBy: user?.username || '' };
    writeCol(col, [...readCol(col), row]);
    return row.id;
  },
  async set(col, id, data) {
    const rows = readCol(col).filter((r) => r.id !== id);
    writeCol(col, [...rows, { ...data, id, updatedAt: nowISO(), createdAt: data.createdAt || nowISO() }]);
  },
  async update(col, id, data, user) {
    writeCol(col, readCol(col).map((r) => (r.id === id ? { ...r, ...data, updatedAt: nowISO(), updatedBy: user?.username || '' } : r)));
  },
  async remove(col, id) { writeCol(col, readCol(col).filter((r) => r.id !== id)); },
  async nextNumber(key) {
    const counters = safeGet('counters', {});
    counters[key] = (counters[key] || 0) + 1;
    safeSet('counters', counters);
    return counters[key];
  },
  async upload(path, file) {
    return new Promise((resolve, reject) => {
      if (file.size > 1.5 * 1024 * 1024) return reject(new Error('Demo mode stores files in the browser — keep files under 1.5 MB, or connect Firebase Storage.'));
      const fr = new FileReader();
      fr.onload = () => resolve({ url: fr.result, name: file.name });
      fr.onerror = reject;
      fr.readAsDataURL(file);
    });
  },
  async clearAll() {
    Object.keys(localStorage).filter((k) => k.startsWith(LS_PREFIX + 'col:') || k === LS_PREFIX + 'counters')
      .forEach((k) => localStorage.removeItem(k));
    Object.keys(memory).forEach((k) => delete memory[k]);
  },
};

/* --------------------------- Firebase backend -------------------------- */
const normalize = (snap) => {
  const d = snap.data();
  const out = { id: snap.id, ...d };
  ['createdAt', 'updatedAt'].forEach((k) => {
    if (d?.[k]?.toDate) out[k] = d[k].toDate().toISOString();
  });
  return out;
};

const remote = {
  async list(col) {
    const s = await getDocs(query(collection(db, col), orderBy('createdAt', 'desc')));
    return s.docs.map(normalize);
  },
  subscribe(col, cb, onError) {
    return onSnapshot(
      query(collection(db, col), orderBy('createdAt', 'desc')),
      (s) => cb(s.docs.map(normalize)),
      (err) => { console.error(col, err); onError?.(err); cb([]); },
    );
  },
  async get(col, id) {
    const s = await getDoc(doc(db, col, id));
    return s.exists() ? normalize(s) : null;
  },
  async create(col, data, user) {
    const r = await addDoc(collection(db, col), {
      ...data, createdAt: serverTimestamp(), updatedAt: serverTimestamp(), createdBy: user?.username || '',
    });
    return r.id;
  },
  async set(col, id, data) {
    await setDoc(doc(db, col, id), { ...data, updatedAt: serverTimestamp(), createdAt: data.createdAt || serverTimestamp() }, { merge: true });
  },
  async update(col, id, data, user) {
    const clean = { ...data };
    delete clean.id; delete clean.createdAt;
    await updateDoc(doc(db, col, id), { ...clean, updatedAt: serverTimestamp(), updatedBy: user?.username || '' });
  },
  async remove(col, id) { await deleteDoc(doc(db, col, id)); },
  // Counters are only writable by the server (see api/number.js and firestore.rules).
  async nextNumber(key) { return (await callApi('number', { key })).n; },
  async upload(path, file) {
    const r = sRef(storage, `${path}/${Date.now()}_${file.name}`);
    await uploadBytes(r, file);
    return { url: await getDownloadURL(r), name: file.name };
  },
  async clearAll() { throw new Error('Clearing all data is disabled in Firebase mode.'); },
};

const base = isFirebaseEnabled ? remote : local;
export const MODE = isFirebaseEnabled ? 'firebase' : 'demo';

/* ------------------------------ Audit trail ------------------------------ */
let auditUser = null;
export const setAuditUser = (u) => { auditUser = u; };
const NO_AUDIT = new Set(['auditLogs', 'meta', 'system']);
const LABEL_KEYS = ['inwardNo', 'reportNo', 'dcNo', 'wsNo', 'billNo', 'outwardNo', 'woNo', 'reportNo', 'invoiceNo', 'receiptNo', 'enquiryNo', 'poNo', 'entryNo', 'issueNo',
  'movementNo', 'certificateNo', 'assetCode', 'sourceNo', 'empCode', 'username', 'name'];
const labelOf = (d = {}) => { const k = LABEL_KEYS.find((x) => d[x]); return k ? String(d[k]) : ''; };
function audit(action, col, id, data) {
  if (NO_AUDIT.has(col) || !auditUser) return;
  base.create('auditLogs', {
    action, collection: col, docId: id, label: labelOf(data), user: auditUser.username || '', at: new Date().toISOString(),
  }, auditUser).catch(() => {});
}

/** Every write goes through here so that it is recorded in the audit log. */
// Transaction documents are stamped with the working financial year (Master → Switch Year).
export const FY_COLLECTIONS = new Set(['materialInwards', 'materialOutwards', 'worksheets', 'rtReports', 'utReports', 'mptReports', 'lptReports',
  'filmDCs', 'invoices', 'filmInwards', 'filmIssues', 'workOrders', 'enquiries', 'payments', 'expenses', 'purchases', 'inspectionReports', 'jobLogs']);

export const api = {
  ...base,
  base,
  async create(col, data, user) {
    const doc = FY_COLLECTIONS.has(col) && !data.fy ? { ...data, fy: getWorkingFY() } : data;
    const id = await base.create(col, doc, user); audit('Created', col, id, doc); return id;
  },
  async update(col, id, data, user) { await base.update(col, id, data, user); audit('Updated', col, id, data); },
  async set(col, id, data) { await base.set(col, id, data); audit('Saved', col, id, data); },
  async remove(col, id, data) { await base.remove(col, id); audit('Deleted', col, id, data); },
};

/* ---------------------------- Company settings ---------------------------- */
let settingsCache = null;
export async function getSettings(force = false) {
  if (!settingsCache || force) settingsCache = (await api.get('settings', 'company')) || {};
  return settingsCache;
}
export const clearSettingsCache = () => { settingsCache = null; };

/* ---------------------------- Financial year ---------------------------- */
export function fyOf(date = new Date()) {
  const d = new Date(date);
  const y = d.getMonth() >= 3 ? d.getFullYear() : d.getFullYear() - 1;
  return `${y}-${String(y + 1).slice(2)}`;
}
let workingFY = null;
try { workingFY = localStorage.getItem(lsKey('fy')); } catch {}
export const getWorkingFY = () => workingFY || fyOf();
export const setWorkingFY = (fy) => { workingFY = fy; try { localStorage.setItem(lsKey('fy'), fy); } catch {} };
export const fyRange = (fy = getWorkingFY()) => { const y = Number(fy.slice(0, 4)); return { from: `${y}-04-01`, to: `${y + 1}-03-31` }; };

/**
 * Generates unique, sequential document numbers in the reference format 0001/26-27 (serial / financial year),
 * restarting every financial year. A prefix can be set per document in Admin → System Settings → Number series
 * (e.g. RT → RT/0738/26-27). Returns the formatted number; the serial is also stored by callers that need it.
 */
export async function generateNumber(fallback, key) {
  const s = await getSettings();
  const prefix = (key && s.numberSeries?.[key]) || '';
  const fy = getWorkingFY();
  const n = await api.nextNumber(`${key || fallback}_${fy}`);
  const short = `${fy.slice(2, 4)}-${fy.slice(5)}`;
  return `${prefix ? prefix + '/' : ''}${String(n).padStart(4, '0')}/${short}`;
}
