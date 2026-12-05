import Delta from './Delta.jsx'

const COLOR = { ru: 'var(--st-ready)', pilot: 'var(--st-pilot)', ip: 'var(--st-progress)', td: 'var(--st-todo)' }

// items: [{key,label,count,pct,delta?}]
export default function StatusBar({ items }) {
  return (
    <>
      <div className="tmo-status-seg" role="img" aria-label={items.map((i) => `${i.label} ${i.count}`).join(', ')}>
        {items.filter((i) => i.pct > 0).map((i) => <i key={i.key} style={{ width: `${i.pct}%`, background: COLOR[i.key] }} />)}
      </div>
      <div className="tmo-status-lg">
        {items.map((i) => (
          <div className="tmo-status-item" key={i.key}>
            <span className="tmo-dot" style={{ background: COLOR[i.key] }} />
            <span className="tmo-status-label">{i.label}</span>
            <div className="tmo-status-v">{i.count}<span className="tmo-status-p">{i.pct}%</span><Delta value={i.delta} /></div>
          </div>
        ))}
      </div>
    </>
  )
}
