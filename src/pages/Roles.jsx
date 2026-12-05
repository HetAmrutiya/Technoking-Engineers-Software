import { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { KeyRound, Plus, Save, Trash2, Lock, Users as UsersIcon } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useCollection } from '../hooks/useCollection';
import { api } from '../services/db';
import { ACTIONS, permissionTree, defaultPerms } from '../modules/permissions';
import PageHeader from '../components/ui/PageHeader';
import Modal from '../components/ui/Modal';
import ConfirmDialog from '../components/ui/ConfirmDialog';

const slug = (s) => s.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');

/** Role management with an editable view / add / edit / delete permission matrix per module. */
export default function Roles() {
  const { roles, can } = useAuth();
  const toast = useToast();
  const [users] = useCollection('users');
  const tree = useMemo(permissionTree, []);
  const [selected, setSelected] = useState('manager');
  const [perms, setPerms] = useState({});
  const [dirty, setDirty] = useState(false);
  const [creating, setCreating] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const role = roles.find((r) => r.id === selected);
  const locked = selected === 'admin';
  const editable = can('roles', 'edit') && !locked;

  useEffect(() => { setPerms(role?.perms || defaultPerms(selected)); setDirty(false); }, [selected, role]);

  const toggle = (key, action) => {
    if (!editable) return;
    setDirty(true);
    setPerms((p) => {
      const cur = { view: false, add: false, edit: false, delete: false, ...(p[key] || {}) };
      cur[action] = !cur[action];
      if (action !== 'view' && cur[action]) cur.view = true; // any write implies view
      if (action === 'view' && !cur.view) { cur.add = false; cur.edit = false; cur.delete = false; }
      return { ...p, [key]: cur };
    });
  };
  const setGroup = (items, action, value) => {
    if (!editable) return;
    setDirty(true);
    setPerms((p) => {
      const n = { ...p };
      items.forEach(({ key }) => {
        const cur = { view: false, add: false, edit: false, delete: false, ...(n[key] || {}) };
        cur[action] = value;
        if (value && action !== 'view') cur.view = true;
        if (!value && action === 'view') Object.assign(cur, { add: false, edit: false, delete: false });
        n[key] = cur;
      });
      return n;
    });
  };

  const save = async () => {
    try {
      await api.set('roles', selected, { name: role?.name || selected, description: role?.description || '', builtIn: !!role?.builtIn, perms });
      setDirty(false); toast('Permissions saved — they apply immediately');
    } catch (e) { toast(e.message, 'error'); }
  };

  const create = async (e) => {
    e.preventDefault();
    const id = slug(creating.name || '');
    if (!id) return toast('Enter a role name', 'error');
    if (roles.some((r) => r.id === id)) return toast('A role with this name already exists', 'error');
    const base = roles.find((r) => r.id === creating.copyFrom);
    await api.set('roles', id, { name: creating.name.trim(), description: creating.description || '', builtIn: false, perms: base?.perms || defaultPerms(creating.copyFrom || 'employee') });
    setCreating(null); setSelected(id); toast(`Role "${creating.name}" created`);
  };

  const userCount = (id) => users.filter((u) => u.role === id).length;

  return (
    <div className="page">
      <PageHeader icon={KeyRound} title="Roles & Permissions" subtitle="Control what each role can view, add, edit and delete in every module"
        actions={can('roles', 'add') && <button className="btn btn-primary" onClick={() => setCreating({ name: '', copyFrom: 'employee' })}><Plus size={17} /> New Role</button>} />
      <div className="roles-layout">
        <div className="role-list">
          {roles.map((r) => (
            <motion.button key={r.id} whileHover={{ x: 3 }} className={`role-item ${r.id === selected ? 'on' : ''}`} onClick={() => {
              if (dirty && !window.confirm('Discard unsaved permission changes?')) return; setSelected(r.id);
            }}>
              <span className="role-name">{r.name} {r.id === 'admin' && <Lock size={13} />}</span>
              <small className="muted">{r.description}</small>
              <span className="role-count"><UsersIcon size={13} /> {userCount(r.id)}</span>
            </motion.button>
          ))}
        </div>
        <div className="card perm-card">
          <div className="card-head">
            <h3>{role?.name || selected}</h3>
            <div className="row-actions">
              {editable && !role?.builtIn && <button className="btn btn-danger-soft btn-sm" onClick={() => setDeleting(true)}><Trash2 size={15} /> Delete role</button>}
              {editable && <button className="btn btn-primary btn-sm" disabled={!dirty} onClick={save}><Save size={15} /> Save</button>}
            </div>
          </div>
          {locked && <p className="alert soft">The Administrator role always has full access and cannot be changed.</p>}
          <div className="table-scroll">
            <table className="perm-table">
              <thead><tr><th>Module</th>{ACTIONS.map((a) => <th key={a}>{a[0].toUpperCase() + a.slice(1)}</th>)}</tr></thead>
              {tree.map((g) => (
                <tbody key={g.group}>
                  <tr className="perm-group"><td>{g.group}</td>
                    {ACTIONS.map((a) => {
                      const all = g.items.every(({ key }) => locked || perms[key]?.[a]);
                      return <td key={a}><input type="checkbox" aria-label={`${g.group} all ${a}`} checked={all} disabled={!editable} onChange={() => setGroup(g.items, a, !all)} /></td>;
                    })}
                  </tr>
                  {g.items.map(({ key, label }) => (
                    <tr key={key}><td>{label}</td>
                      {ACTIONS.map((a) => <td key={a}><input type="checkbox" aria-label={`${label} ${a}`} checked={locked || !!perms[key]?.[a]} disabled={!editable} onChange={() => toggle(key, a)} /></td>)}
                    </tr>
                  ))}
                </tbody>
              ))}
            </table>
          </div>
        </div>
      </div>

      <Modal open={!!creating} onClose={() => setCreating(null)} title="New Role" size="sm"
        footer={<><button className="btn btn-ghost" onClick={() => setCreating(null)}>Cancel</button><button className="btn btn-primary" form="role-form">Create</button></>}>
        {creating && (
          <form id="role-form" className="form-grid" onSubmit={create}>
            <div className="field span-2"><label>Role name<em>*</em></label><input value={creating.name} onChange={(e) => setCreating({ ...creating, name: e.target.value })} placeholder="e.g. Site Supervisor" /></div>
            <div className="field span-2"><label>Description</label><input value={creating.description || ''} onChange={(e) => setCreating({ ...creating, description: e.target.value })} /></div>
            <div className="field span-2"><label>Copy permissions from</label>
              <select value={creating.copyFrom} onChange={(e) => setCreating({ ...creating, copyFrom: e.target.value })}>{roles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</select></div>
          </form>
        )}
      </Modal>
      <ConfirmDialog open={deleting} onClose={() => setDeleting(false)} title="Delete role?"
        message={userCount(selected) ? `${userCount(selected)} user(s) still have this role. Assign them another role first.` : 'This role will be removed.'}
        onConfirm={async () => {
          if (userCount(selected)) { toast('Reassign users before deleting this role', 'error'); return; }
          await api.remove('roles', selected, role); setDeleting(false); setSelected('manager'); toast('Role deleted');
        }} />
    </div>
  );
}
