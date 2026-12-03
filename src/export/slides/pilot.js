import { pilotVM } from '../../lib/viewModels.js'
import { C, MX, CW, FONT, HEAT_FILL, HEAT_TEXT, addNote, addText, clipLine, compact, deltaRun, frame, run } from '../theme.js'
import { fitCell } from '../fit.js'

const SAT_WORD = { good: 'ดีมาก', ok: 'ดี', warn: 'ควรปรับ' }
const short = (v) => (v ? v.replace(/ uses$/, '') : '—')
const NODATA = 'ยังไม่มีข้อมูล'

export function pilotSlide(pptx, { view, prev, title, cmpLabel, footer }) {
  const vm = pilotVM(view.pilot, prev?.pilot ?? null)
  const { teams, summary } = vm
  const s = frame(pptx, {
    eyebrow: 'AI Adoption Coaching · By Team', title: 'ผลการ Pilot ด้วย AI Library', footer,
    lede: `${title}${cmpLabel ? ` เทียบกับ ${cmpLabel}` : ''} · ${teams.length} ทีม`,
  })

  // summary three lines
  const cols = []
  if (summary.leader) cols.push(['นำอยู่', [run(summary.leader.name, { bold: true }), run(` ใช้งานแล้ว ${Math.round(summary.leader.pct)}% ของ skill ที่ commit`)]])
  if (summary.emptyStage) cols.push(['ยังว่าง', [run(summary.emptyStage.stage, { bold: true }), run(' ยังไม่มีทีมไหน commit skill ใน stage นี้')]])
  if (summary.watch) cols.push(['ต้องติดตาม', [run(summary.watch.name, { bold: true, color: C.down }), run(` ใช้งาน ${summary.watch.using} จาก ${summary.watch.committed} skill`)]])
  const sy = 1.82
  const cw = CW / Math.max(1, cols.length)
  cols.forEach(([l, body], i) => {
    addText(s, l, { x: MX + i * cw, y: sy, w: cw - 0.2, h: 0.2, fontSize: 9, bold: true, color: C.mu, minPt: 7 })
    addText(s, body, { x: MX + i * cw, y: sy + 0.2, w: cw - 0.25, h: 0.42, fontSize: 10, color: C.tx, minPt: 7 })
  })

  // team table
  const n = Math.max(1, teams.length)
  const lab = 1.9
  const tw = (CW - lab) / n
  const colW = [lab, ...teams.map(() => tw)]
  const fs = n > 7 ? 8 : 9
  const cwid = tw - 0.12 // usable cell width (margins 0.05 each side + slack)
  const fit = (runs, droppable = 0) => fitCell(runs, cwid, { droppable, onCut: (full) => addNote(s, full) })
  const base = { fontFace: FONT, fontSize: fs, color: C.tx, fill: { color: C.sf }, valign: 'middle' }
  const lbl = (t, sub) => ({ text: compact([run(t, { bold: true, color: C.tx2, fontSize: fs }), sub ? run(`  ${sub}`, { color: C.mu, fontSize: fs - 1 }) : null]), options: { ...base, fill: { color: C.sf2 } } })
  const head = [{ text: 'Team', options: { ...base, bold: true, color: C.tx2, fill: { color: C.sf2 } } },
    ...teams.map((t) => ({ text: fit(compact([run(t.name, { bold: true, fontSize: fs + 1 }), t.isNew ? run('  ใหม่', { bold: true, color: C.accent, fontSize: fs }) : null]), 1), options: { ...base, align: 'center', fill: { color: 'E4ECFC' } } }))]
  const none = { text: NODATA, options: { ...base, color: C.mu, align: 'center' } }
  const r1 = [lbl('AI Maturity', 'ก่อน → หลัง'), ...teams.map((t) => ({ text: fit(compact([run(`${short(t.maturityBefore)} → ${short(t.maturityAfter)}`, { fontSize: fs }), t.maturityUp ? run('  ขยับขึ้น', { bold: true, color: C.up, fontSize: fs - 1 }) : null]), 1), options: { ...base, align: 'center' } }))]
  const r2 = [lbl('Actual adoption'), ...teams.map((t) => t.actual ? { text: fit(compact([run(`${t.actual.pct}%`, { bold: true, fontSize: fs + 3 }), run(`  ${t.actual.used}/${t.actual.total}`, { color: C.mu, fontSize: fs - 1 }), deltaRun(t.actual.delta, { unit: '%', fontSize: fs })]), 2), options: { ...base, align: 'center' } } : none)]
  const r3 = [lbl('AI Package adoption'), ...teams.map((t) => t.packagePct == null ? none : { text: fit(compact([run(`${t.packagePct}%`, { bold: true, color: C.accent, fontSize: fs + 3 }), deltaRun(t.packageDelta, { unit: '%', fontSize: fs })]), 1), options: { ...base, align: 'center' } })]
  const r4 = [lbl('AI Satisfaction'), ...teams.map((t) => t.satisfaction ? { text: fit(compact([run(SAT_WORD[t.satisfaction.level], { bold: true, color: t.satisfaction.level === 'good' ? C.up : t.satisfaction.level === 'ok' ? C.accent : 'B07A12', fontSize: fs }), run(`  ${t.satisfaction.score}`, { bold: true, fontSize: fs + 2 }), run(` / ${t.satisfaction.max}`, { color: C.mu, fontSize: fs - 1 }), deltaRun(t.satisfaction.delta, { fontSize: fs })]), 2), options: { ...base, align: 'center' } } : none)]
  s.addTable([head, r1, r2, r3, r4], { x: MX, y: 2.5, w: CW, colW, rowH: 0.31, margin: [0, 0.05, 0, 0.05], border: { type: 'solid', pt: 0.5, color: C.line } })

  // heatmap
  const hy = 4.25
  addText(s, compact([run('SDLC stages', { bold: true, fontSize: 12 }), run('   using / committed', { color: C.mu, fontSize: 9 })]), { x: MX, y: hy, w: 6, h: 0.25 })
  const rowsN = vm.heat.length + 2
  const avail = 6.95 - (hy + 0.3)
  const rh = Math.max(0.2, Math.min(0.32, avail / rowsN))
  const hfs = rh < 0.26 ? 8 : 9
  const hbase = { fontFace: FONT, fontSize: hfs, valign: 'middle', align: 'center' }
  const heatCell = (c, stage) => {
    if (c.pct == null) return { text: '—', options: { ...hbase, fill: { color: HEAT_FILL.na }, color: C.mu } }
    const col = HEAT_TEXT[c.bin]
    const light = col === 'FFFFFF'
    return { text: fitCell(compact([run(`${Math.round(c.pct)}%`, { bold: true, color: col, fontSize: hfs }), run(`  ${c.using}/${c.committed}`, { color: col, fontSize: hfs - 1 }), deltaRun(c.delta, { light, fontSize: hfs - 1 })]), cwid, { droppable: 2, dropOrder: [1, 2], onCut: (full) => addNote(s, `${teams.find((t) => t.id === c.teamId)?.name ?? ''} · ${stage}: ${full}`) }), options: { ...hbase, fill: { color: HEAT_FILL[c.bin] } } }
  }
  const hhead = [{ text: 'SDLC stage', options: { ...hbase, align: 'left', bold: true, color: C.tx2, fill: { color: C.sf2 } } }, ...teams.map((t) => ({ text: clipLine(s, t.name, cwid, hfs), options: { ...hbase, bold: true, fill: { color: C.sf2 }, color: C.tx } }))]
  const hrows = vm.heat.map((r) => [{ text: clipLine(s, r.stage, lab - 0.12, hfs), options: { ...hbase, align: 'left', color: C.tx, fill: { color: C.sf } } }, ...r.cells.map((c) => heatCell(c, r.stage))])
  const total = [{ text: 'รวมทุก stage', options: { ...hbase, align: 'left', bold: true, color: C.tx, fill: { color: C.sf2 } } }, ...vm.totals.map((c) => heatCell(c, 'รวมทุก stage'))]
  s.addTable([hhead, ...hrows, total], { x: MX, y: hy + 0.3, w: CW, colW, rowH: rh, margin: [0, 0.06, 0, 0.06], border: { type: 'solid', pt: 1, color: 'FFFFFF' } })
  return s
}
