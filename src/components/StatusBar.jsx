import { useLayoutEffect, useRef, useState } from 'react'
import Delta from './Delta.jsx'
import NumPair from './NumPair.jsx'
import { segmentStarts, alignLegend } from '../lib/legendLayout.js'

const COLOR = { ru: 'var(--st-ready)', pilot: 'var(--st-pilot)', ip: 'var(--st-progress)', td: 'var(--st-todo)' }
const GAP = 2
const LABEL_W = 132 // ความกว้างขั้นต่ำของ legend แต่ละช่อง (px)
const NARROW = 640 // แคบกว่านี้ใช้ legend แบบ grid ปกติ

const pairLabel = (i) => `${i.label} ${i.count} รายการ, ${i.pct} เปอร์เซ็นต์`

// items: [{key,label,count,pct,delta?}]
export default function StatusBar({ items }) {
  const ref = useRef(null)
  const [w, setW] = useState(0)
  const [tip, setTip] = useState(null)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return undefined
    const set = () => setW(el.clientWidth)
    set()
    if (typeof ResizeObserver === 'undefined') return undefined
    const ro = new ResizeObserver(set)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const shown = items.filter((i) => i.pct > 0)
  const starts = segmentStarts(shown.map((i) => i.pct), w, GAP)
  const pos = w >= NARROW ? alignLegend(starts, w, LABEL_W) : null
  const posOf = (key) => {
    const k = shown.findIndex((i) => i.key === key)
    return k < 0 ? null : pos?.[k]
  }
  const aligned = pos && items.every((i) => i.pct <= 0 || posOf(i.key) != null)
  const lgItems = aligned ? shown : items

  const show = (i) => (e) => {
    const r = e.currentTarget.getBoundingClientRect()
    setTip({ i, x: e.clientX || r.left + r.width / 2, y: e.clientY || r.bottom })
  }

  return (
    <div ref={ref} className="tmo-status">
      <div className="tmo-status-seg" role="list" aria-label="สัดส่วนสถานะ">
        {shown.map((i) => (
          <i
            key={i.key} role="listitem" tabIndex={0} aria-label={pairLabel(i)}
            style={{ flexBasis: `${i.pct}%`, background: COLOR[i.key] }}
            onMouseMove={show(i)} onFocus={show(i)} onMouseLeave={() => setTip(null)} onBlur={() => setTip(null)}
          />
        ))}
      </div>
      <div className={aligned ? 'tmo-status-lg tmo-status-lg-al' : 'tmo-status-lg'}>
        {lgItems.map((i) => (
          <div className="tmo-status-item" key={i.key} style={aligned ? { left: posOf(i.key), width: LABEL_W } : undefined}>
            <span className="tmo-status-label"><span className="tmo-dot" style={{ background: COLOR[i.key] }} />{i.label}</span>
            <div className="tmo-status-v">
              <NumPair main={i.count} sub={`${i.pct}%`} label={pairLabel(i)} size="lg" />
              <Delta value={i.delta} />
            </div>
          </div>
        ))}
      </div>
      {aligned && items.some((i) => i.pct <= 0) && (
        <div className="tmo-meta2 tmo-status-zero">{items.filter((i) => i.pct <= 0).map((i) => `${i.label} 0`).join(' · ')}</div>
      )}
      {tip && (
        <div className="tmo-tip" role="tooltip" style={{ left: tip.x + 14, top: tip.y + 14 }}>
          <div><b>{tip.i.count} รายการ</b> · {tip.i.pct}%</div>
          <div>{tip.i.label}</div>
        </div>
      )}
    </div>
  )
}
