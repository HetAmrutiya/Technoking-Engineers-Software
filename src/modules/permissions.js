/**
 * Role-based permissions. Each role document in the `roles` collection holds
 * perms[key] = { view, add, edit, delete } for every module / page key.
 * The built-in "admin" role always has full access.
 */
import { MODULES, NAV, PAGE_ACCESS } from './config';

export const ACTIONS = ['view', 'add', 'edit', 'delete'];
export const BUILT_IN_ROLES = [
  { id: 'admin', name: 'Administrator', description: 'Full access to every module, users and settings' },
  { id: 'manager', name: 'Manager', description: 'Operations, masters, film, instruments and approvals' },
  { id: 'accounts', name: 'Accounts', description: 'Customers, invoices, payments, expenses and purchases' },
  { id: 'employee', name: 'Employee', description: 'Own job logs and expenses; read-only operations' },
];

/** All permission keys, grouped by menu, with display labels. */
export function permissionTree() {
  return NAV.map((g) => ({
    group: g.group,
    items: g.items.map((it) => (typeof it === 'string' ? { key: it, label: MODULES[it].title } : { key: it.key, label: it.label })),
  }));
}

const accessOf = (key) => MODULES[key]?.access || PAGE_ACCESS[key] || { view: [], edit: [] };
const FINANCE = ['invoices', 'payments', 'expenses', 'purchases'];

/** Default permission matrix for one of the built-in roles (matches the original fixed rules). */
export function defaultPerms(role) {
  const perms = {};
  permissionTree().forEach((g) => g.items.forEach(({ key }) => {
    const a = accessOf(key);
    const edit = a.edit.includes(role);
    perms[key] = {
      view: role === 'admin' || a.view.includes(role),
      add: role === 'admin' || edit,
      edit: role === 'admin' || edit,
      delete: role === 'admin' || (role === 'manager' && edit && !FINANCE.includes(key)),
    };
  }));
  return perms;
}

/** Returns a `can(key, action)` function for a user, given the loaded roles. */
export function makeCan(user, roles) {
  if (!user) return () => false;
  if (user.role === 'admin') return () => true;
  const doc = roles.find((r) => r.id === user.role);
  const perms = doc?.perms || defaultPerms(user.role);
  return (key, action = 'view') => !!perms?.[key]?.[action];
}
