/**
 * Calls the server API (Vercel functions in /api). The caller's Firebase ID token is sent with every
 * request, and the server checks it plus the caller's role before doing anything.
 */
import { auth } from './firebase';

const BASE = (import.meta.env.VITE_API_BASE || '').replace(/\/$/, '');

export async function callApi(path, body, { method = 'POST', authed = true } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (authed) {
    const token = await auth?.currentUser?.getIdToken();
    if (!token) throw new Error('Sign in to continue.');
    headers.Authorization = `Bearer ${token}`;
  }
  let res;
  try {
    res = await fetch(`${BASE}/api/${path}`, { method, headers, body: method === 'GET' ? undefined : JSON.stringify(body || {}) });
  } catch {
    throw new Error('Cannot reach the server. Check your internet connection and try again.');
  }
  const data = await res.json().catch(() => null);
  if (!data) {
    throw new Error(res.status === 404
      ? 'The server API is not running. In development use "npx vercel dev" instead of "npm run dev" (see README).'
      : `Server error (${res.status}).`);
  }
  if (!res.ok) throw new Error(data.error || `Server error (${res.status}).`);
  return data;
}
