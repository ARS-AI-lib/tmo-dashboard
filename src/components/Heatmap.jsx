import { useState } from 'react'

const fmtPct = (p) => `${Math.round(p)}%`
const MINUS = '−'

function Cell({ c, team, stage, tot, onTip }) {
  const d = c.delta ? Math.abs(Math.round(c.delta)) : 0
  const naText = c.reason === 'no-data' ? 'ยังไม่มีข้อมูลการใช้งาน' : 'ยังไม่มี skill ที่ commit'
  const label = c.bin === 'na'
    ? `${team}, ${stage}, ${naText}`
    : `${team}, ${stage}, ใช้งาน ${c.using} จาก ${c.committed} skill, ${fmtPct(c.pct)}${d ? `, ${c.delta > 0 ? 'เพิ่มขึ้น' : 'ลดลง'} ${d} จุด` : ''}`
  const tip = c.bin === 'na'
    ? [`${team} · ${stage}`, naText]
    : [`${team} · ${stage}`, `ใช้งาน ${c.using} จาก ${c.committed} skill (${fmtPct(c.pct)})`, ...(d ? [`${c.delta > 0 ? '+' : MINUS}${d} จุดจากรอบก่อน`] : [])]
  const show = (e) => {
    const r = e.currentTarget.getBoundingClientRect()
    onTip({ lines: tip, x: e.clientX || r.left + r.width / 2, y: e.clientY || r.bottom })
  }
  return (
    <div
      className={`tmo-cell ${c.bin}${tot ? ' tot' : ''}`}
      role="img" tabIndex={0} aria-label={label}
      onMouseMove={show} onFocus={show} onMouseLeave={() => onTip(null)} onBlur={() => onTip(null)}
    >
      {c.bin === 'na' ? (
        <>
          <span aria-hidden="true">—</span>
          <small>ยังไม่ commit</small>
        </>
      ) : (
        <>
          {fmtPct(c.pct)}
          <small>· {c.using}/{c.committed}</small>
          {c.delta > 0 && <span className="dl">+{d}</span>}
        </>
      )}
    </div>
  )
}

const LEGEND_BINS = ['--h0', '--h1', '--h2', '--h3', '--h4']

export function HeatLegend() {
  return (
    <div className="tmo-scale">
      <span>0%</span>
      <span className="tmo-scale-sw">
        {LEGEND_BINS.map((v) => <i key={v} style={{ background: `var(${v})` }} />)}
      </span>
      <span>100%</span>
      <i className="na" />
      <span>ยังไม่ commit</span>
    </div>
  )
}

// teams/heat come from pilotVM(); the 'รวมทุก stage' row is shown only when totals are passed.
export default function Heatmap({ teams, heat, totals = null }) {
  const [tip, setTip] = useState(null)
  return (
    <div className="tmo-hmwrap">
      <div className="tmo-hm" style={{ gridTemplateColumns: `var(--tmo-lab-w, 200px) repeat(${teams.length}, minmax(124px, 1fr))` }}>
        <div className="tmo-hm-corner" aria-hidden="true" />
        {teams.map((t) => <div key={`h-${t.id}`} className="tmo-hm-colh" title={t.name}>{t.name}</div>)}
        {heat.map((r) => [
          <div key={`${r.stage}-l`} className="rl">{r.stage}<small>{r.totalSkills} skills ใน library</small></div>,
          ...r.cells.map((c, i) => <Cell key={`${r.stage}-${c.teamId}`} c={c} team={teams[i].name} stage={r.stage} onTip={setTip} />),
        ])}
        {totals && <div className="sum">รวมทุก stage</div>}
        {totals && totals.map((t, i) => <Cell key={t.teamId} c={{ ...t, delta: null }} team={teams[i].name} stage="รวมทุก stage" tot onTip={setTip} />)}
      </div>
      {tip && <div className="tmo-tip" role="tooltip" style={{ left: tip.x + 14, top: tip.y + 14 }}>{tip.lines.map((l, i) => <div key={i}>{l}</div>)}</div>}
    </div>
  )
}
