import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Eye, EyeOff, Lock, User, Loader2, ShieldCheck, ScanLine, Gauge, ReceiptText, Building2, KeyRound, BadgeCheck, AlertTriangle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { MODE } from '../services/db';
import { authService } from '../services/auth';
import { BRAND } from '../brand';
import { passwordProblem, usernameProblem } from '../utils/password';

function PasswordInput({ value, onChange, placeholder = 'Password', autoComplete = 'current-password' }) {
  const [show, setShow] = useState(false);
  return (
    <label className="input-icon">
      <Lock size={17} />
      <input placeholder={placeholder} type={show ? 'text' : 'password'} autoComplete={autoComplete} value={value} onChange={(e) => onChange(e.target.value)} />
      <button type="button" onClick={() => setShow(!show)} aria-label={show ? 'Hide password' : 'Show password'}>{show ? <EyeOff size={17} /> : <Eye size={17} />}</button>
    </label>
  );
}

function SignInForm() {
  const { login } = useAuth();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (!username || !password) return setError('Enter your username and password.');
    setBusy(true); setError('');
    try { await login(username, password, remember); } catch (err) { setError(err.message); setBusy(false); }
  };

  return (
    <motion.form className="login-card" onSubmit={submit} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
      <div className="login-head">
        <span className="shield"><ShieldCheck size={22} /></span>
        <h2>Sign in</h2>
        <p className="muted">Use your {BRAND.shortName} account to continue</p>
      </div>
      <label className="input-icon">
        <User size={17} />
        <input placeholder="Username" autoComplete="username" value={username} onChange={(e) => setUsername(e.target.value)} autoFocus />
      </label>
      <PasswordInput value={password} onChange={setPassword} />
      <label className="check"><input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} /> Keep me signed in</label>
      {error && <motion.div className="alert" role="alert" initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: [0, -6, 6, -3, 0] }}>{error}</motion.div>}
      <button className="btn btn-primary btn-block" disabled={busy}>{busy ? <><Loader2 size={17} className="spin" /> Signing in…</> : 'Sign in'}</button>
      <p className="hint">Forgot your password? Ask your administrator to reset it.</p>
      {MODE === 'demo' && <p className="hint">Demo mode: data is stored only in this browser until Firebase is connected.</p>}
    </motion.form>
  );
}

function SetupForm({ onDone }) {
  const [f, setF] = useState({ companyName: BRAND.name, name: '', username: '', password: '', confirm: '', setupKey: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: typeof v === 'string' ? v : v.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    const problem = (!f.name.trim() && 'Enter the administrator\'s full name.') || usernameProblem(f.username.trim().toLowerCase())
      || passwordProblem(f.password) || (f.password !== f.confirm && 'Passwords do not match.')
      || (MODE === 'firebase' && !f.setupKey && 'Enter the setup key from the server settings.');
    if (problem) return setError(problem);
    setBusy(true); setError('');
    try {
      await authService.runSetup({ ...f, username: f.username.trim().toLowerCase() });
      onDone(f.username.trim().toLowerCase());
    } catch (err) { setError(err.message); setBusy(false); }
  };

  return (
    <motion.form className="login-card setup-card" onSubmit={submit} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
      <div className="login-head">
        <span className="shield"><BadgeCheck size={22} /></span>
        <h2>Set up your ERP</h2>
        <p className="muted">Create the first administrator. This screen appears only once.</p>
      </div>
      <label className="input-icon"><Building2 size={17} /><input placeholder="Company name" value={f.companyName} onChange={set('companyName')} /></label>
      <label className="input-icon"><User size={17} /><input placeholder="Administrator's full name" value={f.name} onChange={set('name')} autoFocus /></label>
      <label className="input-icon"><User size={17} /><input placeholder="Username (e.g. het.admin)" autoComplete="username" value={f.username} onChange={set('username')} /></label>
      <PasswordInput value={f.password} onChange={set('password')} placeholder="Password (8+ characters, letters and numbers)" autoComplete="new-password" />
      <PasswordInput value={f.confirm} onChange={set('confirm')} placeholder="Confirm password" autoComplete="new-password" />
      {MODE === 'firebase' && (
        <label className="input-icon"><KeyRound size={17} /><input placeholder="Setup key (SETUP_KEY on the server)" type="password" autoComplete="off" value={f.setupKey} onChange={set('setupKey')} /></label>
      )}
      {error && <motion.div className="alert" role="alert" initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: [0, -6, 6, -3, 0] }}>{error}</motion.div>}
      <button className="btn btn-primary btn-block" disabled={busy}>{busy ? <><Loader2 size={17} className="spin" /> Creating administrator…</> : 'Create administrator'}</button>
      {MODE === 'demo' && <p className="hint">Demo mode: this account is stored only in this browser.</p>}
    </motion.form>
  );
}

export default function Login() {
  const [state, setState] = useState(null);
  const [notice, setNotice] = useState('');
  const load = () => authService.setupState().then(setState).catch((e) => setState({ done: true, error: e.message }));
  useEffect(() => { load(); }, []);

  return (
    <div className="login">
      <div className="login-art">
        <div className="grid-bg" />
        <motion.div className="scan" animate={{ y: ['-10%', '110%'] }} transition={{ duration: 4, repeat: Infinity, ease: 'linear' }} />
        <div className="login-art-inner">
          <motion.div className="logo-big" initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}>{BRAND.mark}</motion.div>
          <motion.h1 initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}>{BRAND.name}</motion.h1>
          <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.2 }}>
            Material inward, NDT and advanced NDT reports, equipment, film stock and billing, in one place.
          </motion.p>
          <div className="feature-list">
            {[[ScanLine, 'RT, UT, MPT and LPT reports with approvals'], [Gauge, 'Calibration and certificate alerts'], [ReceiptText, 'Worksheets, DCs and invoices']].map(([I, t], i) => (
              <motion.div key={t} initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.3 + i * 0.1 }}><I size={18} />{t}</motion.div>
            ))}
          </div>
        </div>
      </div>

      <div className="login-form-wrap">
        {!state && <div className="login-card center"><Loader2 size={22} className="spin" /></div>}
        {state?.mismatch && (
          <div className="login-card">
            <div className="login-head"><span className="shield bad"><AlertTriangle size={22} /></span><h2>Wrong database</h2>
              <p className="muted">This Firebase project was set up for "{state.companyId}", not {BRAND.displayName}. Point the VITE_FIREBASE_* settings at the Technoking Engineers project.</p></div>
          </div>
        )}
        {state && !state.mismatch && !state.done && <SetupForm onDone={(u) => { setNotice(`Administrator "${u}" created. Sign in to continue.`); load(); }} />}
        {state && !state.mismatch && state.done && (
          <div className="login-stack">
            {notice && <div className="success-note">{notice}</div>}
            {state.error && <div className="alert">{state.error}</div>}
            <SignInForm />
          </div>
        )}
        <p className="copyright">© {new Date().getFullYear()} {BRAND.displayName}. All rights reserved.</p>
      </div>
    </div>
  );
}
