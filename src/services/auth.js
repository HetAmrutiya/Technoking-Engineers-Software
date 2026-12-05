/**
 * Authentication for TECHNOKING ENGINEERS PVT. LTD.
 *
 * Users sign in with a username and password. Firebase Auth needs an email, so "ravi" becomes
 * ravi@<VITE_LOGIN_DOMAIN> behind the scenes. There is no built-in administrator: the first admin is
 * created once on the setup screen (Firebase mode: through /api/setup, which needs the server's SETUP_KEY).
 * Creating users, changing roles and resetting passwords happens on the server (/api/users).
 */
import {
  signInWithEmailAndPassword, signOut, onAuthStateChanged, updatePassword, EmailAuthProvider, reauthenticateWithCredential,
} from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { auth, db, isFirebaseEnabled, LOGIN_DOMAIN } from './firebase';
import { api } from './db';
import { callApi } from './serverApi';
import { BRAND, lsKey } from '../brand';
import { passwordProblem, usernameProblem } from '../utils/password';

export const ROLES = ['admin', 'manager', 'accounts', 'employee'];

const toEmail = (u) => `${u.trim().toLowerCase()}@${LOGIN_DOMAIN}`;
const strip = (u) => { const { passwordHash, salt, ...rest } = u; return rest; };
const check = (msg) => { if (msg) throw new Error(msg); };

/** Salted PBKDF2 hash for demo mode (passwords never stored in plain text, even in the browser). */
async function hash(text, salt) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', enc.encode(text), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: enc.encode(BRAND.storagePrefix + salt), iterations: 120000, hash: 'SHA-256' }, key, 256);
  return Array.from(new Uint8Array(bits)).map((b) => b.toString(16).padStart(2, '0')).join('');
}
const newSalt = () => Array.from(crypto.getRandomValues(new Uint8Array(12))).map((b) => b.toString(16).padStart(2, '0')).join('');
async function withHash(password) { const salt = newSalt(); return { salt, passwordHash: await hash(password, salt) }; }

/* ------------------------------ Demo mode ------------------------------ */
const SESSION_KEY = lsKey('session');
let localSubs = [];
const emit = (u) => localSubs.forEach((cb) => cb(u));
const admins = (users) => users.filter((u) => u.role === 'admin' && u.active !== false);

const localAuth = {
  async setupState() { return { done: (await api.list('users')).length > 0, mismatch: false }; },
  async runSetup({ username, password, name, companyName }) {
    check(usernameProblem(username)); check(passwordProblem(password));
    if ((await api.list('users')).length) throw new Error('Setup has already been completed.');
    await api.create('users', { username: username.trim().toLowerCase(), name: name || 'Administrator', role: 'admin', active: true, ...(await withHash(password)) });
    await api.set('settings', 'company', { name: companyName || BRAND.name, shortName: BRAND.shortName, ...BRAND.defaults });
    await api.set('system', 'setup', { status: 'done', companyId: BRAND.companyId });
  },
  onChange(cb) {
    localSubs.push(cb);
    (async () => {
      let id = null; try { id = sessionStorage.getItem(SESSION_KEY) || localStorage.getItem(SESSION_KEY); } catch {}
      const u = id ? await api.get('users', id) : null;
      cb(u && u.active !== false ? strip(u) : null);
    })();
    return () => { localSubs = localSubs.filter((x) => x !== cb); };
  },
  async login(username, password, remember) {
    const users = await api.list('users');
    const u = users.find((x) => x.username === username.trim().toLowerCase());
    if (!u || !u.salt || u.passwordHash !== (await hash(password, u.salt))) throw new Error('Invalid username or password.');
    if (u.active === false) throw new Error('This account is disabled. Contact the administrator.');
    try { (remember ? localStorage : sessionStorage).setItem(SESSION_KEY, u.id); } catch {}
    await api.update('users', u.id, { lastLogin: new Date().toISOString() });
    emit(strip(u));
    return strip(u);
  },
  async logout() {
    try { sessionStorage.removeItem(SESSION_KEY); localStorage.removeItem(SESSION_KEY); } catch {}
    emit(null);
  },
  async createUser({ username, password, ...rest }) {
    check(usernameProblem(username)); check(passwordProblem(password));
    const name = username.trim().toLowerCase();
    if ((await api.list('users')).some((u) => u.username === name)) throw new Error('Username already exists.');
    return api.create('users', { ...rest, username: name, active: true, ...(await withHash(password)) });
  },
  async updateUser(id, data, me) {
    const users = await api.list('users');
    const target = users.find((u) => u.id === id);
    if (me && id === me.id && data.active === false) throw new Error('You cannot disable your own account.');
    const losing = target?.role === 'admin' && ((data.role && data.role !== 'admin') || data.active === false);
    if (losing && admins(users).length <= 1) throw new Error('At least one active administrator is required.');
    return api.update('users', id, data);
  },
  async resetPassword(id, password) { check(passwordProblem(password)); return api.update('users', id, await withHash(password)); },
  async deleteUser(id, me) {
    const users = await api.list('users');
    if (me && id === me.id) throw new Error('You cannot delete your own account.');
    const t = users.find((u) => u.id === id);
    if (t?.role === 'admin' && admins(users).length <= 1) throw new Error('At least one active administrator is required.');
    return api.remove('users', id, t);
  },
  async changeOwnPassword(user, current, next) {
    check(passwordProblem(next));
    const u = await api.get('users', user.id);
    if (u.passwordHash !== (await hash(current, u.salt))) throw new Error('Current password is incorrect.');
    await api.update('users', user.id, await withHash(next));
  },
};

/* ---------------------------- Firebase mode ---------------------------- */
async function readSetup() {
  const s = await getDoc(doc(db, 'system', 'setup'));
  return s.exists() ? s.data() : null;
}
/** Refuses to use a database that was set up for another company (wrong Firebase project in .env). */
async function assertOwnDatabase() {
  const s = await readSetup();
  if (s?.companyId && s.companyId !== BRAND.companyId) {
    await signOut(auth);
    throw new Error(`This database belongs to "${s.companyId}", not ${BRAND.displayName}. Check the Firebase settings in .env.`);
  }
}
async function loadProfile(fbUser) {
  const s = await getDoc(doc(db, 'users', fbUser.uid));
  return s.exists() ? { id: fbUser.uid, ...s.data() } : null;
}

const firebaseAuth = {
  async setupState() {
    const s = await readSetup();
    return { done: s?.status === 'done', mismatch: !!(s?.companyId && s.companyId !== BRAND.companyId), companyId: s?.companyId };
  },
  async runSetup(data) {
    check(usernameProblem(data.username)); check(passwordProblem(data.password));
    await callApi('setup', data, { authed: false });
    return this.login(data.username, data.password);
  },
  onChange(cb) {
    return onAuthStateChanged(auth, async (fbUser) => {
      if (!fbUser) return cb(null);
      try {
        await assertOwnDatabase();
        const p = await loadProfile(fbUser);
        if (!p || p.active === false) { await signOut(auth); return cb(null); }
        cb(p);
      } catch (e) { console.error(e); cb(null); }
    });
  },
  async login(username, password) {
    let cred;
    try {
      cred = await signInWithEmailAndPassword(auth, toEmail(username), password);
    } catch (err) {
      if (err.code === 'auth/too-many-requests') throw new Error('Too many attempts. Wait a few minutes and try again.');
      if (err.code === 'auth/user-disabled') throw new Error('This account is disabled. Contact the administrator.');
      if (err.code?.startsWith('auth/')) throw new Error('Invalid username or password.');
      throw err;
    }
    await assertOwnDatabase();
    const p = await loadProfile(cred.user);
    if (!p) { await signOut(auth); throw new Error('No profile found for this account.'); }
    if (p.active === false) { await signOut(auth); throw new Error('This account is disabled.'); }
    await api.base.update('users', cred.user.uid, { lastLogin: new Date().toISOString() }).catch(() => {});
    return p;
  },
  async logout() { await signOut(auth); },
  async createUser(data) {
    check(usernameProblem(data.username)); check(passwordProblem(data.password));
    return (await callApi('users', { action: 'create', ...data })).id;
  },
  async updateUser(id, data) { return callApi('users', { action: 'update', id, ...data }); },
  async resetPassword(id, password) { check(passwordProblem(password)); return callApi('users', { action: 'resetPassword', id, password }); },
  async deleteUser(id) { return callApi('users', { action: 'delete', id }); },
  async changeOwnPassword(user, current, next) {
    check(passwordProblem(next));
    const cred = EmailAuthProvider.credential(toEmail(user.username), current);
    try { await reauthenticateWithCredential(auth.currentUser, cred); } catch { throw new Error('Current password is incorrect.'); }
    await updatePassword(auth.currentUser, next);
  },
};

export const authService = isFirebaseEnabled ? firebaseAuth : localAuth;
