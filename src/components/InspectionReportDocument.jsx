import { fmtDate } from '../utils/format';
import DocHeader from './DocHeader';

/** Printable NDT inspection report generated from an Inspection Report record. */
export default function InspectionReportDocument({ report: r, refLabels = {}, refs = {}, company = {} }) {
  const lbl = (col, id) => refLabels[col]?.[id] || '—';
  const process = (refs.processes || []).find((p) => p.name === r.method);
  const row = (pairs) => pairs.map(([k, v]) => <tr key={k}><th>{k}</th><td>{v || '—'}</td></tr>);
  const inward = (refs.materialInwards || []).find((x) => x.id === r.inwardId);
  return (
    <div className="print-doc doc">
      <DocHeader company={company} title={`${process?.fullName || r.method || 'NDT'} REPORT`.toUpperCase()}
        meta={[['Report No.', r.reportNo], ['Date', fmtDate(r.date)], ['Status', r.status]]} />
      <div className="doc-grid">
        <table className="doc-kv"><tbody>{row([
          ['Customer', lbl('clients', r.clientId)], ['Material Inward', inward?.inwardNo || lbl('materialInwards', r.inwardId)],
          ['Customer Challan', inward?.challanNo], ['Job Work', lbl('workOrders', r.workOrderId)], ['Component', r.component],
        ])}</tbody></table>
        <table className="doc-kv"><tbody>{row([
          ['Material', r.material], ['Thickness', r.thickness ? `${r.thickness} mm` : ''], ['Surface Condition', r.surfaceCondition],
          ['Procedure No.', r.procedureNo], ['Reference Std.', r.standard], ['Acceptance Std.', r.acceptance],
        ])}</tbody></table>
      </div>
      <h4 className="doc-h">Technique details</h4>
      <div className="doc-grid">
        <table className="doc-kv"><tbody>{row([
          ['Technique', r.technique], ['Radiation Energy', r.radiationEnergy], ['Source Strength / kV-mA', r.sourceStrength], ['SFD', r.sfd ? `${r.sfd} mm` : ''],
        ])}</tbody></table>
        <table className="doc-kv"><tbody>{row([
          ['Film', lbl('filmTypes', r.filmTypeId)], ['IQI', r.iqi], ['Sensitivity', r.sensitivity], ['Density', r.density],
        ])}</tbody></table>
      </div>
      <h4 className="doc-h">Results</h4>
      <table className="doc-table">
        <thead><tr><th>Joints / Spots Tested</th><th>Accepted</th><th>Rejected</th><th>Films / Exposures</th><th>Overall Result</th></tr></thead>
        <tbody><tr><td>{r.jointsTested ?? '—'}</td><td>{r.accepted ?? '—'}</td><td>{r.rejected ?? '—'}</td><td>{r.films ?? '—'}</td><td><b>{r.result}</b></td></tr></tbody>
      </table>
      <h4 className="doc-h">Observations</h4>
      <p className="doc-note">{r.observations || 'No recordable indications.'}</p>
      <div className="doc-sign">
        <div><span>Tested by</span><b>{lbl('employees', r.technicianId)}</b></div>
        <div><span>Reviewed by (Level II / III)</span><b>{lbl('employees', r.reviewerId)}</b></div>
        <div><span>Customer / TPI</span><b>&nbsp;</b></div>
      </div>
    </div>
  );
}
