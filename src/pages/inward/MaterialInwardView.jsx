import { useEffect } from 'react';
import { useNavigate, useParams, useSearchParams, Link } from 'react-router-dom';
import { PackageOpen, Pencil, Printer, Truck, ArrowLeft, Link2 } from 'lucide-react';
import { useCollections } from '../../hooks/useCollection';
import { useAuth } from '../../context/AuthContext';
import { fmtDate, inr, num } from '../../utils/format';
import { balanceOf } from '../../utils/inward';
import PageHeader from '../../components/ui/PageHeader';
import Badge from '../../components/ui/Badge';
import DocHeader from '../../components/DocHeader';

export const printDocument = () => {
  document.body.classList.add('printing-page');
  window.print();
  setTimeout(() => document.body.classList.remove('printing-page'), 500);
};

export default function MaterialInwardView() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const nav = useNavigate();
  const { can } = useAuth();
  const d = useCollections(['materialInwards', 'materialOutwards', 'inspectionReports', 'workOrders', 'filmIssues', 'settings']);
  const r = d.materialInwards.find((x) => x.id === id);
  const company = d.settings.find((s) => s.id === 'company') || {};

  useEffect(() => { if (r && params.get('print')) setTimeout(printDocument, 400); }, [!!r]); // eslint-disable-line

  if (!r) return <div className="page"><div className="card empty">Loading inward…</div></div>;
  const outs = d.materialOutwards.filter((o) => o.inwardId === id);
  const reports = d.inspectionReports.filter((o) => o.inwardId === id);
  const jobs = d.workOrders.filter((o) => o.inwardId === id);
  const films = d.filmIssues.filter((o) => o.inwardId === id);
  const kv = (k, v) => <tr key={k}><th>{k}</th><td>{v || '—'}</td></tr>;

  return (
    <div className="page">
      <PageHeader icon={PackageOpen} title={`Material Inward ${r.inwardNo}`} subtitle={`${r.customerName} · ${r.process} · ${fmtDate(r.date)}`}
        actions={<>
          <button className="btn btn-ghost" onClick={() => nav('/materialInwards')}><ArrowLeft size={16} /> List</button>
          <button className="btn btn-soft" onClick={printDocument}><Printer size={16} /> Print</button>
          {can('materialOutwards', 'add') && r.dispatchStatus !== 'Dispatched' && <button className="btn btn-soft" onClick={() => nav(`/materialOutwards/new?inward=${r.id}`)}><Truck size={16} /> Outward</button>}
          {can('materialInwards', 'edit') && <button className="btn btn-primary" onClick={() => nav(`/materialInwards/${r.id}/edit`)}><Pencil size={16} /> Edit</button>}
        </>} />

      <div className="print-area card">
        <div className="doc">
          <DocHeader company={company} title="MATERIAL INWARD" meta={[['Inward No.', r.inwardNo], ['Date', fmtDate(r.date)], ['Type', r.type]]} />
          <div className="doc-grid">
            <table className="doc-kv"><tbody>
              {kv('Customer', r.customerName)}{kv('Process', r.process)}{kv('Location', r.location)}
              {kv('Challan No. / Date', [r.challanNo, r.challanDate && fmtDate(r.challanDate)].filter(Boolean).join(' / '))}
              {kv('Offer No. / Date', [r.offerNo, r.offerDate && fmtDate(r.offerDate)].filter(Boolean).join(' / '))}
              {kv('Offer Document', r.offerFile?.url ? <a href={r.offerFile.url} target="_blank" rel="noreferrer">{r.offerFile.name}</a> : '')}
            </tbody></table>
            <table className="doc-kv"><tbody>
              {kv('Radiation Energy', r.radiationEnergy)}{kv('Inspection Agency', r.inspectionAgency)}{kv('Density', r.density)}
              {kv('Delivery Date', fmtDate(r.deliveryDate))}{kv('Sensitivity', r.sensitivity)}{kv('Procedure Submitted', r.procedureSubmitted)}
            </tbody></table>
          </div>
          <h4 className="doc-h">Material Inward Detail</h4>
          <div className="table-scroll">
            <table className="doc-table">
              <thead><tr><th>#</th><th>Job Description</th><th>Info. Type</th><th>Info. Type 2</th><th>Thk (mm)</th><th>Material</th><th>Condition</th>
                <th>Total Qty</th><th>Req. Qty</th><th>Scope</th><th>Charges</th><th>Process No.</th><th>Acceptance Std.</th><th>Reference Std.</th><th>Dispatched</th><th>Balance</th><th>Remark</th></tr></thead>
              <tbody>
                {(r.items || []).map((it, i) => (
                  <tr key={it.id}><td>{i + 1}</td><td>{it.jobDescription}</td><td>{it.infoType}</td><td>{it.infoType2}</td><td>{it.thickness}</td><td>{it.material}</td>
                    <td>{it.condition}</td><td>{num(it.totalQty, 2)}</td><td>{num(it.requiredQty, 2)}</td><td>{it.scope}</td><td>{it.charges ? inr(it.charges) : ''}</td>
                    <td>{it.processNo}</td><td>{it.acceptanceStd}</td><td>{it.referenceStd}</td><td>{num(it.dispatchedQty, 2)}</td><td><b>{num(balanceOf(it), 2)}</b></td><td>{it.remark}</td></tr>
                ))}
              </tbody>
              <tfoot><tr><td colSpan={7}><b>Total</b></td><td><b>{num(r.totalQty, 2)}</b></td><td><b>{num(r.requiredQty, 2)}</b></td><td colSpan={8}>Area to be covered: <b>{r.areaToBeCovered}</b> · Est. charges <b>{inr(r.estimatedCharges)}</b></td></tr></tfoot>
            </table>
          </div>
          {r.specialNote && <><h4 className="doc-h">Special Note</h4><p className="doc-note">{r.specialNote}</p></>}
          <div className="doc-sign"><div><span>Received by</span><b>{r.createdBy || ''}</b></div><div><span>Customer representative</span><b>&nbsp;</b></div><div><span>Authorised signatory</span><b>&nbsp;</b></div></div>
        </div>
      </div>

      <div className="grid-2 no-print">
        {[
          ['Material Outwards', outs, (o) => <><b>{o.outwardNo}</b><span>{fmtDate(o.date)} · {num((o.items || []).reduce((s, i) => s + (Number(i.dispatchQty) || 0), 0), 2)} dispatched</span></>, '/materialOutwards'],
          ['Inspection Reports', reports, (o) => <><b>{o.reportNo}</b><span>{fmtDate(o.date)} · {o.method}</span><Badge>{o.result}</Badge></>, '/inspectionReports'],
          ['Job Work', jobs, (o) => <><b>{o.woNo}</b><span>{o.project}</span><Badge>{o.status}</Badge></>, '/workOrders'],
          ['Film Issued', films, (o) => <><b>{o.issueNo}</b><span>{fmtDate(o.date)} · {o.qtyIssued} sheets</span></>, '/filmIssues'],
        ].map(([title, list, render, to]) => (
          <section className="card" key={title}>
            <div className="card-head"><h3><Link2 size={16} /> {title}</h3><Link className="link" to={to}>Open</Link></div>
            {list.length === 0 ? <div className="empty small">None linked yet</div>
              : <div className="mini-list">{list.map((o) => <div key={o.id} className="linked-row">{render(o)}</div>)}</div>}
          </section>
        ))}
      </div>
    </div>
  );
}
