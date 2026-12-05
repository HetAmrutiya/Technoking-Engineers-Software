/**
 * User management (Admin → Users). Only callers whose role allows users:add / users:edit / users:delete can use it.
 * Actions: create, update, resetPassword, delete.
 */
import {
  admin, handler, caller, requirePerm, HttpError, cleanUsername, checkPassword, cleanText, toEmail, audit, COMPANY_ID,
} from './_lib/admin.js';

async function roleExists(db, role) {
  if (!/^[a-zA-Z0-9_-]{2,40}$/.test(String(role || ''))) return false;
  return (await db.doc(`roles/${role}`).get()).exists;
}

async function activeAdmins(db) {
  const s = await db.collection('users').where('role', '==', 'admin').get();
  return s.docs.filter((d) => d.data().active !== false).map((d) => d.id);
}

export default handler(['POST'], async (req, body) => {
  const me = await caller(req);
  const { auth, db } = admin();
  const { action } = body;

  if (action === 'create') {
    await requirePerm(me, 'users', 'add');
    const username = cleanUsername(body.username);
    const password = checkPassword(body.password);
    const role = String(body.role || 'employee');
    if (!(await roleExists(db, role))) throw new HttpError(400, 'Choose a valid role.');
    if (role === 'admin' && me.role !== 'admin') throw new HttpError(403, 'Only an administrator can create another administrator.');
    let u;
    try {
      u = await auth.createUser({ email: toEmail(username), password, displayName: cleanText(body.name) });
    } catch (e) {
      if (e.code === 'auth/email-already-exists') throw new HttpError(409, 'Username already exists.');
      throw e;
    }
    await auth.setCustomUserClaims(u.uid, { role, companyId: COMPANY_ID });
    await db.doc(`users/${u.uid}`).set({
      username, name: cleanText(body.name), role, employeeId: cleanText(body.employeeId, 64), active: true,
      createdAt: new Date(), updatedAt: new Date(), createdBy: me.username,
    });
    await audit(me, 'Created', 'users', u.uid, username);
    return { ok: true, id: u.uid };
  }

  const id = String(body.id || '');
  if (!/^[A-Za-z0-9_-]{6,128}$/.test(id)) throw new HttpError(400, 'Invalid user id.');
  const ref = db.doc(`users/${id}`);
  const snap = await ref.get();
  if (!snap.exists) throw new HttpError(404, 'User not found.');
  const target = snap.data();

  if (action === 'update') {
    await requirePerm(me, 'users', 'edit');
    const patch = { updatedAt: new Date(), updatedBy: me.username };
    if ('name' in body) patch.name = cleanText(body.name);
    if ('employeeId' in body) patch.employeeId = cleanText(body.employeeId, 64);
    if ('role' in body && body.role !== target.role) {
      if (id === me.uid) throw new HttpError(400, 'You cannot change your own role.');
      if (!(await roleExists(db, body.role))) throw new HttpError(400, 'Choose a valid role.');
      if ((body.role === 'admin' || target.role === 'admin') && me.role !== 'admin') throw new HttpError(403, 'Only an administrator can change administrator roles.');
      patch.role = body.role;
    }
    if ('active' in body) {
      const active = body.active !== false;
      if (!active && id === me.uid) throw new HttpError(400, 'You cannot disable your own account.');
      patch.active = active;
    }
    const losingAdmin = target.role === 'admin' && target.active !== false && (patch.role && patch.role !== 'admin' || patch.active === false);
    if (losingAdmin && (await activeAdmins(db)).length <= 1) throw new HttpError(400, 'At least one active administrator is required.');

    await ref.update(patch);
    if ('active' in patch || 'role' in patch || 'name' in patch) {
      const authPatch = {};
      if ('active' in patch) authPatch.disabled = patch.active === false;
      if (patch.name) authPatch.displayName = patch.name;
      if (Object.keys(authPatch).length) await auth.updateUser(id, authPatch);
      if (patch.role) await auth.setCustomUserClaims(id, { role: patch.role, companyId: COMPANY_ID });
      if (patch.active === false || patch.role) await auth.revokeRefreshTokens(id);
    }
    await audit(me, 'Updated', 'users', id, target.username);
    return { ok: true };
  }

  if (action === 'resetPassword') {
    await requirePerm(me, 'users', 'edit');
    if (target.role === 'admin' && me.role !== 'admin') throw new HttpError(403, 'Only an administrator can reset an administrator\'s password.');
    await auth.updateUser(id, { password: checkPassword(body.password) });
    await auth.revokeRefreshTokens(id);
    await audit(me, 'Password reset', 'users', id, target.username);
    return { ok: true };
  }

  if (action === 'delete') {
    await requirePerm(me, 'users', 'delete');
    if (id === me.uid) throw new HttpError(400, 'You cannot delete your own account.');
    if (target.role === 'admin' && (await activeAdmins(db)).length <= 1) throw new HttpError(400, 'At least one active administrator is required.');
    await auth.deleteUser(id).catch((e) => { if (e.code !== 'auth/user-not-found') throw e; });
    await ref.delete();
    await audit(me, 'Deleted', 'users', id, target.username);
    return { ok: true };
  }

  throw new HttpError(400, 'Unknown action.');
});
