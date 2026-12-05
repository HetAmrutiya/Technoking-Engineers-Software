import { BRAND } from '../brand';
/** Company letterhead used by all printable documents. */
export default function DocHeader({ company: c = {}, title, meta = [] }) {
  return (
    <div className="doc-head">
      <div className="doc-co">
        {c.logo?.url ? <img src={c.logo.url} alt="" /> : <div className="brand-mark">{BRAND.mark}</div>}
        <div>
          <h2>{c.name || BRAND.name}</h2>
          {c.address && <p>{c.address}</p>}
          <p>{[c.phone && 'Ph: ' + c.phone, c.email, c.gstin && 'GSTIN: ' + c.gstin].filter(Boolean).join(' · ')}</p>
        </div>
      </div>
      <div className="doc-title">
        <h1>{title}</h1>
        <table><tbody>{meta.map(([k, v]) => <tr key={k}><td>{k}</td><td><b>{v || '—'}</b></td></tr>)}</tbody></table>
      </div>
    </div>
  );
}
