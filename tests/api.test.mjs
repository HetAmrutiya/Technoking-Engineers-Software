/**
 * Server API tests with an in-memory stand-in for Firebase Admin (no network, no real project).
 * Run: npm run test:api
 */
import { test, mock } from 'node:test';
import assert from 'node:assert/strict';

/* ------------------------- in-memory Firebase Admin ------------------------- */
const store = new Map();          // 'col/id' -> data
const authUsers = new Map();      // uid -> { email, password, disabled, claims }
let seq = 0;
const tokenToUid = new Map();

function docRef(path) {
  return {
    path,
    async get() { const d = store.get(path); return { exists: !!d, id: path.split('/')[1], data: () => d && { ...d } }; },
    async set(data, opt) { store.set(path, opt?.merge ? { ...(store.get(path) || {}), ...data } : { ...data }); },
    async update(data) { if (!store.has(path)) throw new Error('not found'); store.set(path, { ...store.get(path), ...data }); },
    async delete() { store.delete(path); },
    async create(data) { if (store.has(path)) throw Object.assign(new Error('exists'), { code: 6 }); store.set(path, { ...data }); },
  };
}
const db = {
  doc: docRef,
  collection(col) {
    return {
      async add(data) { const id = 'a' + ++seq; store.set(`${col}/${id}`, data); return { id }; },
      where(field, _op, value) {
        return { async get() {
          const docs = [...store.entries()].filter(([k, v]) => k.startsWith(col + '/') && v[field] === value)
            .map(([k, v]) => ({ id: k.split('/')[1], data: () => v }));
          return { docs };
        } };
      },
    };
  },
  batch() {
    const ops = [];
    return { set: (ref, data, opt) => ops.push(() => ref.set(data, opt)), async commit() { for (const o of ops) await o(); } };
  },
  async runTransaction(fn) {
    const tx = { get: (ref) => ref.get(), set: (ref, data, opt) => ref.set(data, opt) };
    return fn(tx);
  },
};
const auth = {
  async verifyIdToken(t) { const uid = tokenToUid.get(t); if (!uid) throw new Error('bad token'); return { uid }; },
  async createUser({ email, password }) {
    if ([...authUsers.values()].some((u) => u.email === email)) throw Object.assign(new Error('exists'), { code: 'auth/email-already-exists' });
    const uid = 'uid' + String(++seq).padStart(6, '0'); authUsers.set(uid, { email, password, disabled: false }); return { uid };
  },
  async setCustomUserClaims(uid, claims) { authUsers.get(uid).claims = claims; },
  async updateUser(uid, p) { Object.assign(authUsers.get(uid), p); },
  async deleteUser(uid) { authUsers.delete(uid); },
  async revokeRefreshTokens() {},
};

mock.module('firebase-admin/app', { namedExports: { initializeApp() {}, cert: (x) => x, getApps: () => [1] } });
mock.module('firebase-admin/auth', { namedExports: { getAuth: () => auth } });
mock.module('firebase-admin/firestore', { namedExports: { getFirestore: () => db } });

process.env.SETUP_KEY = 'correct-horse-battery';
process.env.FIREBASE_SERVICE_ACCOUNT = '{"project_id":"x"}';
const setup = (await import('../api/setup.js')).default;
const users = (await import('../api/users.js')).default;
const number = (await import('../api/number.js')).default;

async function call(fn, { method = 'POST', body = {}, token } = {}) {
  const req = { method, body, headers: token ? { authorization: `Bearer ${token}` } : {} };
  let status = 0; let json;
  const res = { setHeader() {}, status(s) { status = s; return this; }, json(j) { json = j; return this; } };
  await fn(req, res);
  return { status, json };
}
const login = (username) => {
  const uid = [...authUsers.entries()].find(([, u]) => u.email.startsWith(username + '@'))[0];
  const t = 'tok-' + uid; tokenToUid.set(t, uid); return t;
};

/* --------------------------------- tests --------------------------------- */
test('setup refuses a wrong key and a weak password', async () => {
  let r = await call(setup, { body: { setupKey: 'nope', username: 'het.admin', password: 'Tk2026secure' } });
  assert.equal(r.status, 403);
  r = await call(setup, { body: { setupKey: 'correct-horse-battery', username: 'het.admin', password: 'short' } });
  assert.equal(r.status, 400);
  assert.equal(store.has('system/setup'), false, 'failed setup leaves no lock behind');
});

test('setup creates the first admin once, stamped with the company id', async () => {
  const r = await call(setup, { body: { setupKey: 'correct-horse-battery', username: 'Het.Admin', name: 'Het', password: 'Tk2026secure' } });
  assert.equal(r.status, 200);
  assert.equal(store.get('system/setup').companyId, 'technoking-engineers');
  assert.equal(store.get('system/setup').status, 'done');
  const again = await call(setup, { body: { setupKey: 'correct-horse-battery', username: 'other', password: 'Tk2026secure' } });
  assert.equal(again.status, 409);
  const g = await call(setup, { method: 'GET' });
  assert.equal(g.json.setupDone, true);
});

test('user API needs a valid session', async () => {
  const r = await call(users, { body: { action: 'create', username: 'x1', password: 'Abcdefg12' } });
  assert.equal(r.status, 401);
});

test('admin creates users; weak passwords and duplicates are refused', async () => {
  store.set('roles/admin', { perms: {} }); store.set('roles/employee', { perms: { users: { view: true } } });
  store.set('roles/manager', { perms: { users: { view: true, add: true, edit: true } } });
  const t = login('het.admin');
  assert.equal((await call(users, { token: t, body: { action: 'create', username: 'ravi', password: 'abc', role: 'employee' } })).status, 400);
  const ok = await call(users, { token: t, body: { action: 'create', username: 'ravi', name: 'Ravi', password: 'Ravi2026pass', role: 'employee' } });
  assert.equal(ok.status, 200);
  assert.equal(store.get(`users/${ok.json.id}`).role, 'employee');
  assert.equal((await call(users, { token: t, body: { action: 'create', username: 'ravi', password: 'Ravi2026pass', role: 'employee' } })).status, 409);
  assert.equal((await call(users, { token: t, body: { action: 'create', username: 'bad role', password: 'Ravi2026pass', role: 'employee' } })).status, 400);
});

test('an employee cannot create users or promote themselves', async () => {
  const t = login('ravi');
  const raviId = tokenToUid.get(t);
  assert.equal((await call(users, { token: t, body: { action: 'create', username: 'sneaky', password: 'Sneaky2026x', role: 'admin' } })).status, 403);
  assert.equal((await call(users, { token: t, body: { action: 'update', id: raviId, role: 'admin' } })).status, 403);
  assert.equal(store.get(`users/${raviId}`).role, 'employee');
});

test('a manager cannot create or reset administrators', async () => {
  const admin = login('het.admin');
  const m = await call(users, { token: admin, body: { action: 'create', username: 'meera', name: 'Meera', password: 'Meera2026pass', role: 'manager' } });
  const mt = login('meera');
  assert.equal((await call(users, { token: mt, body: { action: 'create', username: 'boss2', password: 'Boss2026pass', role: 'admin' } })).status, 403);
  const adminId = tokenToUid.get(admin);
  assert.equal((await call(users, { token: mt, body: { action: 'resetPassword', id: adminId, password: 'Hacked2026x' } })).status, 403);
  assert.ok(m.json.id);
});

test('the last administrator cannot be disabled, demoted or deleted', async () => {
  const t = login('het.admin'); const me = tokenToUid.get(t);
  assert.equal((await call(users, { token: t, body: { action: 'update', id: me, active: false } })).status, 400);
  assert.equal((await call(users, { token: t, body: { action: 'update', id: me, role: 'employee' } })).status, 400);
  assert.equal((await call(users, { token: t, body: { action: 'delete', id: me } })).status, 400);
});

test('disabling a user blocks their next API call', async () => {
  const t = login('het.admin'); const rt = login('ravi'); const raviId = tokenToUid.get(rt);
  assert.equal((await call(users, { token: t, body: { action: 'update', id: raviId, active: false } })).status, 200);
  assert.equal(authUsers.get(raviId).disabled, true);
  assert.equal((await call(number, { token: rt, body: { key: 'rt_2026-27' } })).status, 403);
});

test('password reset and delete', async () => {
  const t = login('het.admin'); const raviId = tokenToUid.get(login('ravi'));
  assert.equal((await call(users, { token: t, body: { action: 'resetPassword', id: raviId, password: 'New2026pass' } })).status, 200);
  assert.equal(authUsers.get(raviId).password, 'New2026pass');
  assert.equal((await call(users, { token: t, body: { action: 'delete', id: raviId } })).status, 200);
  assert.equal(store.has(`users/${raviId}`), false);
  assert.equal(authUsers.has(raviId), false);
});

test('document numbers are sequential per key and validated', async () => {
  const t = login('het.admin');
  const a = await call(number, { token: t, body: { key: 'materialInwards_2026-27' } });
  const b = await call(number, { token: t, body: { key: 'materialInwards_2026-27' } });
  const c = await call(number, { token: t, body: { key: 'rtReports_2026-27' } });
  assert.deepEqual([a.json.n, b.json.n, c.json.n], [1, 2, 1]);
  assert.equal((await call(number, { token: t, body: { key: '../users' } })).status, 400);
  assert.equal((await call(number, { method: 'GET', token: t })).status, 405);
});
