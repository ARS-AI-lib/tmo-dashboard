import Delta from './Delta.jsx'
import { satTone } from '../lib/satLabel.js'

// items: [{label, value, unit?, caption?, sub?, icon?, delta?, chip?}]
// meter = 0..100 แถบความคืบหน้าบางๆ ใต้ caption; sub = บรรทัดรองสั้นๆ ใต้ตัวเลข (เช่น 'Ready to Use 12'); compact = แถวสถิติแบบเตี้ย (ไอคอนซ้าย ตัวเลขขวา)
// icon = stroke path string (24x24 viewBox); chip = {level: good|ok|warn, word} สถานะที่มีความหมาย (ไม่ใช่สีตกแต่ง)
// การ์ดแยกกันมีช่องว่าง (ไม่วางซ้อนบน panel) ทุกใบน้ำหนักเท่ากัน
export default function KpiRow({ items, compact = false }) {
  return (
    <div className={`tmo-kpi-row${compact ? ' tmo-kpi-compact' : ''}`} style={{ '--tmo-kpi-n': Math.min(items.length, 4) }}>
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
            {k.chip && <span className={`tmo-sat ${k.chip.level} tmo-kpi-chip`}>{k.chip.word}</span>}
          </div>
          <div className="tmo-kpi-val">
            {k.sat ? <span className={satTone(k.chip?.level)}>{k.value}</span> : k.value}{k.unit && <small>{k.unit}</small>}
            <Delta value={k.delta} />
          </div>
          {k.sub && <div className="tmo-kpi-sub">{k.sub}</div>}
          {k.caption && <div className="tmo-kpi-cap">{k.caption}</div>}
          {k.meter != null && <div className="tmo-adopt-bar tmo-kpi-meter" aria-hidden="true"><i style={{ width: `${Math.max(0, Math.min(100, k.meter))}%` }} /></div>}
        </div>
      ))}
    </div>
  )
}
