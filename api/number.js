/**
 * Sequential document numbers (Inward No., Report No., Invoice No. …).
 * Counters live in meta/counters and can only be changed here, inside a transaction,
 * so two users saving at the same moment never get the same number.
 */
import { admin, handler, caller, HttpError } from './_lib/admin.js';

export default handler(['POST'], async (req, body) => {
  await caller(req);
  const key = String(body.key || '');
  if (!/^[A-Za-z0-9_-]{1,80}$/.test(key)) throw new HttpError(400, 'Invalid counter key.');
  const { db } = admin();
  const ref = db.doc('meta/counters');
  const n = await db.runTransaction(async (tx) => {
    const s = await tx.get(ref);
    const next = ((s.exists && Number(s.data()[key])) || 0) + 1;
    tx.set(ref, { [key]: next }, { merge: true });
    return next;
  });
  return { n };
});
