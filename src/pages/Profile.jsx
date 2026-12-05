import { passwordProblem } from '../utils/password';
import { useState } from 'react';
import { UserCircle2, KeyRound } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { authService } from '../services/auth';
import PageHeader from '../components/ui/PageHeader';
import Badge from '../components/ui/Badge';
import { initials, fmtDate } from '../utils/format';

export default function Profile() {
  const { user } = useAuth();
  const toast = useToast();
  const [f, setF] = useState({ current: '', next: '', confirm: '' });
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    const problem = passwordProblem(f.next); if (problem) return toast(problem, 'error');
    if (f.next !== f.confirm) return toast('Passwords do not match', 'error');
    setBusy(true);
    try { await authService.changeOwnPassword(user, f.current, f.next); toast('Password changed'); setF({ current: '', next: '', confirm: '' }); } catch (err) { toast(err.message, 'error'); }
    setBusy(false);
  };

  return (
    <div className="page narrow">
      <PageHeader icon={UserCircle2} title="My Profile" />
      <section className="card profile-card">
        <span className="avatar xl">{initials(user.name || user.username)}</span>
        <div>
          <h2>{user.name || user.username}</h2>
          <p className="muted">@{user.username} · Last login {fmtDate(user.lastLogin)}</p>
          <Badge tone="blue">{user.role}</Badge>
        </div>
      </section>
      <form className="card" onSubmit={submit}>
        <div className="card-head"><h3><KeyRound size={17} /> Change password</h3></div>
        <div className="form-grid">
          <div className="field span-2"><label>Current password</label><input type="password" required value={f.current} onChange={(e) => setF({ ...f, current: e.target.value })} /></div>
          <div className="field"><label>New password</label><input type="password" required value={f.next} onChange={(e) => setF({ ...f, next: e.target.value })} /></div>
          <div className="field"><label>Confirm new password</label><input type="password" required value={f.confirm} onChange={(e) => setF({ ...f, confirm: e.target.value })} /></div>
        </div>
        <div className="form-actions"><button className="btn btn-primary" disabled={busy}>{busy ? 'Updating…' : 'Update Password'}</button></div>
      </form>
    </div>
  );
}
