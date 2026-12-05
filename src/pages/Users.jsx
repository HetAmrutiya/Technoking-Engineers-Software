import { useState } from 'react';
import { ShieldCheck, Plus, Pencil, KeyRound, Power, Trash2 } from 'lucide-react';
import { useCollection } from '../hooks/useCollection';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { authService } from '../services/auth';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import { passwordProblem, usernameProblem } from '../utils/password';
import { fmtDate, initials } from '../utils/format';
import { labelMap } from '../modules/labels';
import PageHeader from '../components/ui/PageHeader';
import DataTable from '../components/ui/DataTable';
import Badge from '../components/ui/Badge';
import Modal from '../components/ui/Modal';


export default function Users() {
  const { user: me, roles, can } = useAuth();
  const roleName = (id) => roles.find((r) => r.id === id)?.name || id;
  const roleInfo = (id) => roles.find((r) => r.id === id)?.description || '';
  const toast = useToast();
  const [users, loading] = useCollection('users');
  const [employees] = useCollection('employees');
  const emp = labelMap('employees', employees);
  const [form, setForm] = useState(null);
  const [pw, setPw] = useState(null);
  const [busy, setBusy] = useState(false);
  const [del, setDel] = useState(null);

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      if (form.id) {
        await authService.updateUser(form.id, { name: form.name, role: form.role, employeeId: form.employeeId || '' }, me);
        toast('User updated');
      } else {
        const problem = usernameProblem(form.username) || passwordProblem(form.password);
        if (problem) throw new Error(problem);
        await authService.createUser({ username: form.username, password: form.password, name: form.name, role: form.role, employeeId: form.employeeId || '', active: true });
        toast(`User ${form.username} created`);
      }
      setForm(null);
    } catch (err) { toast(err.message, 'error'); }
    setBusy(false);
  };

  const columns = [
    { key: 'name', label: 'User', render: (u) => <span className="user-cell"><span className="avatar sm">{initials(u.name || u.username)}</span><span><b>{u.name || '—'}</b><small className="muted">@{u.username}</small></span></span> },
    { key: 'role', label: 'Role', render: (u) => <Badge tone={u.role === 'admin' ? 'violet' : 'blue'}>{roleName(u.role)}</Badge> },
    { key: 'employeeId', label: 'Linked Employee', render: (u) => emp[u.employeeId] || <span className="faint">—</span> },
    { key: 'lastLogin', label: 'Last Login', render: (u) => fmtDate(u.lastLogin) },
    { key: 'active', label: 'Status', value: (u) => (u.active === false ? 'Disabled' : 'Active'), render: (u) => <Badge tone={u.active === false ? 'red' : 'green'}>{u.active === false ? 'Disabled' : 'Active'}</Badge> },
  ];

  return (
    <div className="page">
      <PageHeader icon={ShieldCheck} title="Users & Roles" subtitle="Create logins and control what each person can access"
        actions={can('users', 'add') && <button className="btn btn-primary" onClick={() => setForm({ role: 'employee' })}><Plus size={17} /> Add User</button>} />

      <div className="role-cards">
        {roles.map((r) => <div key={r.id} className="role-card"><Badge tone={r.id === 'admin' ? 'violet' : 'blue'}>{r.name}</Badge><p>{r.description}</p><b>{users.filter((u) => u.role === r.id).length}</b></div>)}
      </div>

      <DataTable columns={columns} rows={users} loading={loading}
        actions={(u) => (
          <div className="row-actions">
            <button className="icon-btn" title="Edit" onClick={() => setForm(u)}><Pencil size={16} /></button>
            {can('users', 'edit') && <button className="icon-btn" title="Reset password" onClick={() => setPw({ id: u.id, username: u.username, password: '' })}><KeyRound size={16} /></button>}
            {u.id !== me.id && can('users', 'edit') && <button className={`icon-btn ${u.active === false ? 'ok' : 'bad'}`} title={u.active === false ? 'Enable' : 'Disable'}
              onClick={async () => {
                try { await authService.updateUser(u.id, { active: u.active === false }, me); toast(u.active === false ? 'User enabled' : 'User disabled'); } catch (e) { toast(e.message, 'error'); }
              }}><Power size={16} /></button>}
            {u.id !== me.id && can('users', 'delete') && <button className="icon-btn bad" title="Delete user" onClick={() => setDel(u)}><Trash2 size={16} /></button>}
          </div>
        )} />

      <Modal open={!!form} onClose={() => setForm(null)} title={form?.id ? 'Edit User' : 'New User'}
        footer={<><button className="btn btn-ghost" onClick={() => setForm(null)}>Cancel</button><button className="btn btn-primary" form="user-form" disabled={busy}>{busy ? 'Saving…' : 'Save'}</button></>}>
        {form && (
          <form id="user-form" className="form-grid" onSubmit={save}>
            <div className="field"><label>Username<em>*</em></label><input required disabled={!!form.id} value={form.username || ''} onChange={(e) => setForm({ ...form, username: e.target.value.toLowerCase().trim() })} /></div>
            <div className="field"><label>Full Name<em>*</em></label><input required value={form.name || ''} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
            {!form.id && <div className="field"><label>Password<em>*</em></label><input required type="password" autoComplete="new-password" placeholder="8+ characters, letters and numbers" value={form.password || ''} onChange={(e) => setForm({ ...form, password: e.target.value })} /></div>}
            <div className="field"><label>Role<em>*</em></label><select value={form.role} disabled={form.id === me.id} onChange={(e) => setForm({ ...form, role: e.target.value })}>{roles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</select></div>
            <div className="field span-2"><label>Linked Employee</label>
              <select value={form.employeeId || ''} onChange={(e) => setForm({ ...form, employeeId: e.target.value })}><option value="">— None —</option>{employees.map((x) => <option key={x.id} value={x.id}>{emp[x.id]}</option>)}</select>
              <small className="muted">Employees linked here only see their own job logs, attendance and expenses.</small></div>
            <p className="muted span-2">{roleInfo(form.role)}</p>
          </form>
        )}
      </Modal>

      <Modal open={!!pw} onClose={() => setPw(null)} title={`Reset password — ${pw?.username}`} size="sm"
        footer={<><button className="btn btn-ghost" onClick={() => setPw(null)}>Cancel</button>
          <button className="btn btn-primary" onClick={async () => {
            const problem = passwordProblem(pw.password); if (problem) return toast(problem, 'error');
            try { await authService.resetPassword(pw.id, pw.password); toast('Password reset'); setPw(null); } catch (e) { toast(e.message, 'error'); }
          }}>Reset</button></>}>
        <div className="field"><label>New password</label><input type="password" autoComplete="new-password" value={pw?.password || ''} onChange={(e) => setPw({ ...pw, password: e.target.value })} />
          <small className="muted">At least 8 characters, with letters and numbers. The user is signed out of other devices.</small></div>
      </Modal>

      <ConfirmDialog open={!!del} title="Delete user" busy={busy} onClose={() => setDel(null)}
        message={`Delete the login "${del?.username}"? They will no longer be able to sign in. Records they created are kept.`}
        onConfirm={async () => {
          setBusy(true);
          try { await authService.deleteUser(del.id, me); toast(`User ${del.username} deleted`); setDel(null); } catch (e) { toast(e.message, 'error'); }
          setBusy(false);
        }} />
    </div>
  );
}
