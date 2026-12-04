import Delta from './Delta.jsx'

// items: [{label, value, unit?, caption?, icon?, delta?}]
// icon = stroke path string (24x24 viewBox); ถ้าไม่มีจะไม่แสดงช่องไอคอน
export default function KpiRow({ items }) {
  return (
    <div className="tmo-kpi-row">
      {items.map((k) => (
        <div key={k.label} className={`tmo-kpi-tile${k.hero ? ' tmo-kpi-hero' : ''}`}>
          <div className="tmo-kpi-head">
            {k.icon && (
              <span className="tmo-kpi-ic">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d={k.icon} />
                </svg>
              </span>
            )}
            <span className="tmo-kpi-label">{k.label}</span>
          </div>
          <div className="tmo-kpi-val">{k.value}{k.unit && <small>{k.unit}</small>}<Delta value={k.delta} /></div>
          {k.caption && <div className="tmo-kpi-cap">{k.caption}</div>}
        </div>
      ))}
    </div>
  )
}
