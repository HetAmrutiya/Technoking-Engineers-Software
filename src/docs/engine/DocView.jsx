import { useEffect } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Pencil, Printer, Loader2 } from 'lucide-react';
import { useCollections } from '../../hooks/useCollection';
import { useAuth } from '../../context/AuthContext';
import PageHeader from '../../components/ui/PageHeader';
import DocDocument from './DocDocument';
import { DOCS } from '../index';

export const printPage = () => {
  document.body.classList.add('printing-page');
  window.print();
  setTimeout(() => document.body.classList.remove('printing-page'), 500);
};

export default function DocView({ docKey }) {
  const cfg = DOCS[docKey];
  const { id } = useParams();
  const [params] = useSearchParams();
  const nav = useNavigate();
  const { can } = useAuth();
  const refs = useCollections([...new Set([...(cfg.refs || []), cfg.key, 'settings', 'operators'])]);
  const doc = (refs[cfg.key] || []).find((d) => d.id === id);
  const company = (refs.settings || []).find((s) => s.id === 'company') || {};
  useEffect(() => { if (doc && params.get('print')) setTimeout(printPage, 500); }, [!!doc]); // eslint-disable-line

  if (!doc) return <div className="page"><div className="card empty"><Loader2 className="spin" /> Loading…</div></div>;
  return (
    <div className="page">
      <PageHeader icon={cfg.icon} title={`${cfg.singular} ${doc[cfg.numberField] || ''}`} subtitle={cfg.viewSubtitle?.(doc, { refs })}
        actions={<>
          <button className="btn btn-ghost" onClick={() => nav('/' + cfg.key)}><ArrowLeft size={16} /> List</button>
          {cfg.viewActions?.(doc, { refs, nav, can })}
          <button className="btn btn-soft" onClick={printPage}><Printer size={16} /> Print / PDF</button>
          {can(cfg.key, 'edit') && <button className="btn btn-primary" onClick={() => nav(`/${cfg.key}/${id}/edit`)}><Pencil size={16} /> Edit</button>}
        </>} />
      <div className="print-area card"><DocDocument cfg={cfg} doc={doc} refs={refs} company={company} /></div>
    </div>
  );
}
