/**
 * First-run setup: creates the first administrator for this company's database.
 * Works exactly once. It needs SETUP_KEY (set only in the server environment), so nobody who merely
 * finds the site can claim the admin account. Afterwards system/setup is locked and this endpoint refuses.
 */
import { timingSafeEqual } from 'node:crypto';
import { admin, handler, HttpError, cleanUsername, checkPassword, cleanText, toEmail, COMPANY_ID, audit } from './_lib/admin.js';

const sameKey = (a, b) => {
  const x = Buffer.from(String(a || '')); const y = Buffer.from(String(b || ''));
  return x.length === y.length && timingSafeEqual(x, y);
};

export default handler(['GET', 'POST'], async (req, body) => {
  const { auth, db } = admin();
  const ref = db.doc('system/setup');

  if (req.method === 'GET') {
    const s = await ref.get();
    return { setupDone: s.exists, companyId: s.exists ? s.data().companyId : COMPANY_ID };
  }

  const expected = process.env.SETUP_KEY;
  if (!expected || expected.length < 12) throw new HttpError(500, 'Server is not configured: set a SETUP_KEY of at least 12 characters.');
  if (!sameKey(body.setupKey, expected)) throw new HttpError(403, 'The setup key is incorrect.');

  const username = cleanUsername(body.username);
  const password = checkPassword(body.password);
  const name = cleanText(body.name) || 'Administrator';
  const companyName = cleanText(body.companyName, 160) || 'TECHNOKING ENGINEERS PVT. LTD.';

  // Claim the setup lock first so two simultaneous requests cannot both create an admin.
  try {
    await ref.create({ status: 'in-progress', companyId: COMPANY_ID, startedAt: new Date() });
  } catch {
    throw new HttpError(409, 'Setup has already been completed. Sign in with your administrator account.');
  }

  let uid;
  try {
    const u = await auth.createUser({ email: toEmail(username), password, displayName: name });
    uid = u.uid;
    await auth.setCustomUserClaims(uid, { role: 'admin', companyId: COMPANY_ID });
    const batch = db.batch();
    batch.set(db.doc(`users/${uid}`), { username, name, role: 'admin', active: true, employeeId: '', createdAt: new Date(), updatedAt: new Date(), createdBy: 'setup' });
    batch.set(db.doc('settings/company'), {
      name: companyName, shortName: cleanText(body.shortName, 20) || 'TEPL', state: 'Gujarat', city: 'Shapar',
      phone: '7600648888, 7600578888', invoicePrefix: 'TEPL', createdAt: new Date(), updatedAt: new Date(),
    }, { merge: true });
    batch.set(ref, { status: 'done', companyId: COMPANY_ID, adminUid: uid, completedAt: new Date() });
    await batch.commit();
  } catch (e) {
    // Roll back so setup can be retried.
    if (uid) await auth.deleteUser(uid).catch(() => {});
    await ref.delete().catch(() => {});
    if (e.code === 'auth/email-already-exists') throw new HttpError(409, 'That username already exists in this Firebase project.');
    throw e;
  }
  await audit({ username }, 'Setup', 'system', 'setup', 'First administrator created');
  return { ok: true, username };
});
