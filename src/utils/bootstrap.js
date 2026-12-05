/**
 * First-run setup, executed once per collection when an administrator signs in:
 * built-in roles, default master lists (processes, standards, scopes, sensitivity…), Indian states / cities
 * Nothing here is sample/dummy transaction data, and existing records are never touched.
 */
import { api } from '../services/db';
import { MODULES } from '../modules/config';
import { seedGeo } from '../modules/masters';
import { BRAND } from '../brand';
import { BUILT_IN_ROLES, defaultPerms } from '../modules/permissions';

let running = false;

export async function bootstrap(user) {
  if (running || user?.role !== 'admin') return;
  running = true;
  try {
    const flags = (await api.get('meta', 'seeded')) || {};
    const mark = {};

    if (!flags.roles) {
      const existing = await api.list('roles');
      for (const r of BUILT_IN_ROLES) {
        if (!existing.some((x) => x.id === r.id)) await api.set('roles', r.id, { name: r.name, description: r.description, builtIn: true, perms: defaultPerms(r.id) });
      }
      mark.roles = true;
    }

    for (const [col, m] of Object.entries(MODULES)) {
      if (!m.seed?.length || flags[col]) continue;
      const rows = await api.list(col);
      if (!rows.length) for (const rec of m.seed) await api.create(col, rec, user);
      mark[col] = true;
    }

    if (!flags.geo) { await seedGeo(api, user); mark.geo = true; }

    if (!flags.company) {
      const c = await api.get('settings', 'company');
      if (!c) await api.set('settings', 'company', { name: BRAND.name, shortName: BRAND.shortName, ...BRAND.defaults });
      mark.company = true;
    }

    if (Object.keys(mark).length) await api.set('meta', 'seeded', { ...flags, ...mark });
  } catch (e) {
    console.error('Bootstrap failed', e);
  } finally {
    running = false;
  }
}
