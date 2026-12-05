/**
 * Shared server-side helpers for the Vercel API functions.
 * Uses the Firebase Admin SDK with a service account that lives only in server environment variables,
 * so privileged operations (creating users, resetting passwords, document numbering) never run in the browser.
 */
import { initializeApp, cert, getApps } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';

export const COMPANY_ID = process.env.VITE_COMPANY_ID || 'technoking-engineers';
export const LOGIN_DOMAIN = (process.env.VITE_LOGIN_DOMAIN || 'tepl-erp.app').toLowerCase();
export const USERNAME_RE = /^[a-z0-9._-]{3,32}$/;
export const MIN_PASSWORD = 8;

function serviceAccount() {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
  if (!raw) throw new HttpError(500, 'Server is not configured: FIREBASE_SERVICE_ACCOUNT is missing.');
  try {
    const text = raw.trim().startsWith('{') ? raw : Buffer.from(raw, 'base64').toString('utf8');
    const sa = JSON.parse(text);
    if (process.env.VITE_FIREBASE_PROJECT_ID && sa.project_id !== process.env.VITE_FIREBASE_PROJECT_ID) {
      throw new HttpError(500, 'Server is misconfigured: the service account belongs to a different Firebase project.');
    }
    return sa;
  } catch (e) {
    if (e instanceof HttpError) throw e;
    throw new HttpError(500, 'Server is not configured: FIREBASE_SERVICE_ACCOUNT is not valid JSON.');
  }
}

export function admin() {
  if (!getApps().length) initializeApp({ credential: cert(serviceAccount()) });
  return { auth: getAuth(), db: getFirestore() };
}

export class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

export const toEmail = (username) => `${username}@${LOGIN_DOMAIN}`;

export function cleanUsername(u) {
  const name = String(u || '').trim().toLowerCase();
  if (!USERNAME_RE.test(name)) throw new HttpError(400, 'Username must be 3–32 characters: letters, digits, dot, dash or underscore.');
  return name;
}

export function checkPassword(p) {
  const s = String(p || '');
  if (s.length < MIN_PASSWORD) throw new HttpError(400, `Password must be at least ${MIN_PASSWORD} characters.`);
  if (s.length > 128) throw new HttpError(400, 'Password is too long.');
  if (!/[a-z]/i.test(s) || !/\d/.test(s)) throw new HttpError(400, 'Password must contain both letters and numbers.');
  return s;
}

export const cleanText = (v, max = 120) => String(v ?? '').trim().slice(0, max);

/** Verifies the caller's Firebase ID token and loads their active profile. */
export async function caller(req) {
  const h = req.headers.authorization || '';
  const token = h.startsWith('Bearer ') ? h.slice(7) : '';
  if (!token) throw new HttpError(401, 'Sign in to continue.');
  const { auth, db } = admin();
  let decoded;
  try { decoded = await auth.verifyIdToken(token, true); } catch { throw new HttpError(401, 'Your session has expired. Sign in again.'); }
  const snap = await db.doc(`users/${decoded.uid}`).get();
  if (!snap.exists || snap.data().active === false) throw new HttpError(403, 'This account is disabled.');
  return { uid: decoded.uid, ...snap.data() };
}

/** Same rule as firestore.rules: the admin role has every permission, other roles follow roles/{role}.perms. */
export async function requirePerm(user, key, action) {
  if (user.role === 'admin') return;
  const { db } = admin();
  const r = await db.doc(`roles/${user.role}`).get();
  if (r.exists && r.data().perms?.[key]?.[action] === true) return;
  throw new HttpError(403, 'You do not have permission for this action.');
}

export async function audit(user, action, collection, docId, label) {
  const { db } = admin();
  await db.collection('auditLogs').add({
    action, collection, docId, label: label || '', user: user?.username || 'system', at: new Date().toISOString(),
    createdAt: new Date(), createdBy: user?.username || 'system', source: 'server',
  }).catch(() => {});
}

/** Wraps a handler with method check, JSON body parsing and consistent error responses. */
export function handler(methods, fn) {
  return async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    if (!methods.includes(req.method)) { res.setHeader('Allow', methods.join(', ')); return res.status(405).json({ error: 'Method not allowed.' }); }
    try {
      let body = req.body;
      if (typeof body === 'string') { try { body = JSON.parse(body || '{}'); } catch { throw new HttpError(400, 'Invalid JSON body.'); } }
      const out = await fn(req, body || {});
      res.status(200).json(out ?? { ok: true });
    } catch (e) {
      const status = e.status || 500;
      if (status >= 500) console.error(e);
      res.status(status).json({ error: status >= 500 && !e.status ? 'Unexpected server error.' : e.message });
    }
  };
}
