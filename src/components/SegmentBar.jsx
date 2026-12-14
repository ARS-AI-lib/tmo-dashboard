import { useLayoutEffect, useRef, useState } from 'react'
import Delta from './Delta.jsx'
import NumPair from './NumPair.jsx'
import { segmentStarts, placeLegendRows, splitSegments } from '../lib/legendLayout.js'

const GAP = 2 // ช่องว่างระหว่าง segment (px)
const DOT = 8 // ความกว้างจุดสี legend (px) ต้องตรงกับ .tmo-sgb-dot
const OVERHANG = 16 // px a legend text may pass the bar end (the card padding), so every item keeps the same direction
const NARROW = 640 // หน้าจอแคบกว่านี้ใช้ legend แบบ wrap ปกติ
const MIN_W = 240 // แถบสั้นกว่านี้ใช้ legend แบบ wrap ปกติ
const fmtPct = (p) => Math.round(p * 10) / 10

// แถบแบ่งส่วน + legend ที่จุดสีของแต่ละรายการเริ่มตรงกับจุดเริ่มของ segment เสมอ
// segments: [{ key, label, value, colorVar, delta? }]  colorVar = ชื่อ token เช่น '--st-ready'
// unit: หน่วยใน tooltip/aria เช่น 'รายการ'; size: ขนาดตัวเลขใน legend ('lg' | 'sm')
export default function SegmentBar({ segments, showLegend = true, unit = 'รายการ', size = 'sm', ariaLabel = 'สัดส่วน', height = 12 }) {
  const ref = useRef(null)
  const itemRefs = useRef({})
  const [w, setW] = useState(0)
  const [vw, setVw] = useState(0)
  const [dims, setDims] = useState({})
  const [tip, setTip] = useState(null)
  const { shown, zero } = splitSegments(segments)

  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return undefined
    const set = () => { setW(el.clientWidth); setVw(window.innerWidth) }
    set()
    window.addEventListener('resize', set)
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(set)
    ro?.observe(el)
    return () => { window.removeEventListener('resize', set); ro?.disconnect() }
  }, [])

  // วัดขนาดจริงของแต่ละ label หลัง render (ฟอนต์/ตัวเลขต่างกัน) แล้ววางตำแหน่งใหม่ถ้าเปลี่ยน
  useLayoutEffect(() => {
    const next = {}
    for (const s of shown) {
      const el = itemRefs.current[s.key]
      if (el) next[s.key] = { w: Math.ceil(el.offsetWidth), h: Math.ceil(el.offsetHeight) }
    }
    const same = Object.keys(next).length === Object.keys(dims).length && Object.keys(next).every((k) => dims[k]?.w === next[k].w && dims[k]?.h === next[k].h)
    if (!same) setDims(next)
  })

  const aligned = showLegend && vw >= NARROW && w >= MIN_W
  const starts = segmentStarts(shown.map((s) => s.pct), w, GAP)
  const place = aligned ? placeLegendRows(starts, w, shown.map((s) => dims[s.key]?.w || 120), { dot: DOT, pad: 16, overhang: OVERHANG }) : []
  const lineH = Math.max(0, ...shown.map((s) => dims[s.key]?.h || 0)) + 8
  // legend standard (web + PPTX): dot at the segment start; below the bar, else flipped, else ABOVE the bar
  const idxOf = (row) => (row.endsWith('2') ? 1 : 0)
  const rowsOf = (side) => { const rs = place.filter((p) => p.row.startsWith(side)); return rs.length ? Math.max(...rs.map((p) => idxOf(p.row))) + 1 : 0 }
  const nBelow = rowsOf('below')
  const nAbove = rowsOf('above')

  const aria = (s) => `${s.label} ${s.value} ${unit}, ${fmtPct(s.pct ?? 0)} เปอร์เซ็นต์`
  const show = (s) => (e) => {
    const r = e.currentTarget.getBoundingClientRect()
    setTip({ s, x: e.clientX || r.left + r.width / 2, y: e.clientY || r.bottom })
  }
  const item = (s, extra = {}) => (
    <div
      key={s.key} ref={(el) => { itemRefs.current[s.key] = el }} data-seg={s.key}
      className={`tmo-sgb-item${extra.flip ? ' tmo-sgb-flip' : ''}${extra.muted ? ' tmo-sgb-muted' : ''}`}
      style={extra.style}
    >
      <span className="tmo-sgb-label"><span className="tmo-sgb-dot" style={{ background: `var(${s.colorVar})` }} />{s.label}</span>
      <span className="tmo-sgb-v">
        <NumPair main={s.value} sub={`${fmtPct(s.pct ?? 0)}%`} label={aria(s)} size={size} />
        <Delta value={s.delta} />
      </span>
    </div>
  )

  const placed = (side, n) => shown.map((s, i) => {
    const p = place[i]
    if (!p || !p.row.startsWith(side)) return null
    const iw = dims[s.key]?.w || 0
    const left = p.flip ? p.x + DOT - iw : p.x
    const k = idxOf(p.row)
    return item(s, { flip: p.flip, style: { left, top: (side === 'above' ? n - 1 - k : k) * lineH } })
  })

  return (
    <div ref={ref} className="tmo-sgb">
      {aligned && showLegend && nAbove > 0 && <div className="tmo-sgb-lg tmo-sgb-lg-al tmo-sgb-lg-top" style={{ height: nAbove * lineH }}>{placed('above', nAbove)}</div>}
      <div className="tmo-sgb-bar" role="list" aria-label={ariaLabel} style={{ height }}>
        {shown.map((s) => (
          <i
            key={s.key} data-seg={s.key} role="listitem" tabIndex={0} aria-label={aria(s)}
            style={{ flexBasis: `${s.pct}%`, background: `var(${s.colorVar})` }}
            onMouseMove={show(s)} onFocus={show(s)} onMouseLeave={() => setTip(null)} onBlur={() => setTip(null)}
          />
        ))}
      </div>
      {showLegend && (aligned ? (
        <>
          <div className="tmo-sgb-lg tmo-sgb-lg-al" style={{ height: nBelow * lineH }}>{placed('below', nBelow)}</div>
          {zero.length > 0 && <div className="tmo-meta2 tmo-sgb-zero">{zero.map((s) => `${s.label} 0`).join(' · ')}</div>}
        </>
      ) : (
        <div className="tmo-sgb-lg">
          {shown.map((s) => item(s))}
          {zero.map((s) => item({ ...s, pct: 0 }, { muted: true }))}
        </div>
      ))}
      {tip && (
        <div className="tmo-tip" role="tooltip" style={{ left: tip.x + 14, top: tip.y + 14 }}>
          <div><b>{tip.s.value} {unit}</b> · {fmtPct(tip.s.pct)}%</div>
          <div>{tip.s.label}</div>
        </div>
      )}
    </div>
  )
}
