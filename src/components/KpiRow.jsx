import Delta from './Delta.jsx'

// items: [{label, value, unit?, caption?, hero?, delta?}]
export default function KpiRow({ items }) {
  return (
    <div className="tmo-kpis">
      {items.map((k) => (
        <div key={k.label} className={`tmo-kpi${k.hero ? ' hero' : ''}`}>
          <div className="tmo-lbl2">{k.label}</div>
          <div className="n">{k.value}{k.unit && <small>{k.unit}</small>}<Delta value={k.delta} /></div>
          {k.caption && <div className="c">{k.caption}</div>}
        </div>
      ))}
    </div>
  )
}
