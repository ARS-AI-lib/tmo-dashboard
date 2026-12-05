import Delta from './Delta.jsx'

// items: [{label, value, unit?, caption?, icon?, delta?, chip?}]
// icon = stroke path string (24x24 viewBox); chip = {level: good|ok|warn, word} สถานะที่มีความหมาย (ไม่ใช่สีตกแต่ง)
// การ์ดแยกกันมีช่องว่าง (ไม่วางซ้อนบน panel) ทุกใบน้ำหนักเท่ากัน
export default function KpiRow({ items }) {
  return (
    <div className="tmo-kpi-row" style={{ '--tmo-kpi-n': Math.min(items.length, 4) }}>
      {items.map((k) => (
        <div key={k.label} className="tmo-kpi-tile">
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
          <div className="tmo-kpi-val">
            {k.value}{k.unit && <small>{k.unit}</small>}
            {k.chip && <span className={`tmo-sat ${k.chip.level}`}>{k.chip.word}</span>}
            <Delta value={k.delta} />
          </div>
          {k.caption && <div className="tmo-kpi-cap">{k.caption}</div>}
        </div>
      ))}
    </div>
  )
}
