import { BRAND, lsKey } from './brand';
import { useEffect } from 'react';
import { HashRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import Layout from './components/layout/Layout';
import CrudPage from './components/crud/CrudPage';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Analytics from './pages/Analytics';
import Users from './pages/Users';
import Settings from './pages/Settings';
import Profile from './pages/Profile';
import Roles from './pages/Roles';
import AuditLogs from './pages/AuditLogs';
import FilmStock, { StockReport, FilmLedger } from './pages/FilmStock';
import InwardAuthorise from './pages/ref/InwardAuthorise';
import SwitchYear from './pages/ref/SwitchYear';
import CalibrationPending from './pages/ref/CalibrationPending';
import { MasterReport, PrintReports } from './pages/ref/ReportPages';
import DocList from './docs/engine/DocList';
import DocForm from './docs/engine/DocForm';
import DocView from './docs/engine/DocView';
import { DOCS } from './docs';
import Registers from './pages/Registers';
import MaterialInwardList from './pages/inward/MaterialInwardList';
import MaterialInwardForm from './pages/inward/MaterialInwardForm';
import MaterialInwardView from './pages/inward/MaterialInwardView';
import MaterialOutwardList from './pages/outward/MaterialOutwardList';
import MaterialOutwardForm from './pages/outward/MaterialOutwardForm';
import { MODULES } from './modules/config';
import { bootstrap } from './utils/bootstrap';

function Guard({ k, action = 'view', children }) {
  const { user, can } = useAuth();
  if (!can(k, action)) {
    return <div className="page"><div className="card empty"><h3>Access restricted</h3><p className="muted">Your role ({user.role}) doesn't have permission for this section. An administrator can change this in Admin → Roles &amp; Permissions.</p></div></div>;
  }
  return children;
}

function Bootstrap() {
  const { user } = useAuth();
  useEffect(() => { bootstrap(user); }, [user]);
  return null;
}

const CUSTOM = {
  analytics: <Analytics />, users: <Users />, settings: <Settings />, roles: <Roles />, auditLogs: <AuditLogs />, filmStock: <FilmStock />,
  registers: <Registers />, inwardAuthorise: <InwardAuthorise />, switchYear: <SwitchYear />, calibrationPending: <CalibrationPending />,
  stockReport: <StockReport />, filmLedger: <FilmLedger />, masterReport: <MasterReport />,
  printRT: <PrintReports docKey="rtReports" />, printUT: <PrintReports docKey="utReports" />, printMPT: <PrintReports docKey="mptReports" />,
  printLPT: <PrintReports docKey="lptReports" />,
};

function Routed() {
  const { user, ready } = useAuth();
  if (!ready) return <div className="boot"><div className="brand-mark lg pulse">{BRAND.mark}</div></div>;
  if (!user) return <Login />;
  return (
    <>
      <Bootstrap />
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Dashboard />} />
          {Object.keys(MODULES).map((k) => (
            <Route key={k} path={k} element={<Guard k={k}><CrudPage key={k} moduleKey={k} /></Guard>} />
          ))}
          <Route path="materialInwards" element={<Guard k="materialInwards"><MaterialInwardList /></Guard>} />
          <Route path="materialInwards/new" element={<Guard k="materialInwards" action="add"><MaterialInwardForm key="new" /></Guard>} />
          <Route path="materialInwards/:id" element={<Guard k="materialInwards"><MaterialInwardView /></Guard>} />
          <Route path="materialInwards/:id/edit" element={<Guard k="materialInwards" action="edit"><MaterialInwardForm /></Guard>} />
          <Route path="materialOutwards" element={<Guard k="materialOutwards"><MaterialOutwardList /></Guard>} />
          <Route path="materialOutwards/new" element={<Guard k="materialOutwards" action="add"><MaterialOutwardForm key="new" /></Guard>} />
          <Route path="materialOutwards/:id/edit" element={<Guard k="materialOutwards" action="edit"><MaterialOutwardForm /></Guard>} />
          {Object.keys(DOCS).map((k) => [
            <Route key={k} path={k} element={<Guard k={k}><DocList key={k} docKey={k} /></Guard>} />,
            <Route key={k + 'n'} path={`${k}/new`} element={<Guard k={k} action="add"><DocForm key={k + 'new'} docKey={k} /></Guard>} />,
            <Route key={k + 'v'} path={`${k}/:id`} element={<Guard k={k}><DocView key={k + 'view'} docKey={k} /></Guard>} />,
            <Route key={k + 'e'} path={`${k}/:id/edit`} element={<Guard k={k} action="edit"><DocForm key={k + 'edit'} docKey={k} /></Guard>} />,
          ])}
          {Object.entries(CUSTOM).map(([k, el]) => <Route key={k} path={k} element={<Guard k={k}>{el}</Guard>} />)}
          <Route path="profile" element={<Profile />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </>
  );
}

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <HashRouter>
          <Routed />
        </HashRouter>
      </AuthProvider>
    </ToastProvider>
  );
}
