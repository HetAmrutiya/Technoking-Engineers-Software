export default function PageHeader({ icon: Icon, title, subtitle, actions }) {
  return (
    <div className="page-head">
      <div className="page-title">
        {Icon && <span className="page-icon"><Icon size={22} /></span>}
        <div>
          <h1>{title}</h1>
          {subtitle && <p className="muted">{subtitle}</p>}
        </div>
      </div>
      {actions && <div className="page-actions">{actions}</div>}
    </div>
  );
}
