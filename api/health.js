/** Health check used by the deployment guide: confirms the server can reach this company's database. */
import { admin, handler, COMPANY_ID } from './_lib/admin.js';

export default handler(['GET'], async () => {
  const { db } = admin();
  const s = await db.doc('system/setup').get();
  const dbCompany = s.exists ? s.data().companyId : null;
  return { ok: true, companyId: COMPANY_ID, setupDone: s.exists && s.data().status === 'done', databaseMatches: !dbCompany || dbCompany === COMPANY_ID };
});
