import { pilotVM, pilotCommon } from '../../lib/viewModels.js'
import { C, MX, CW, Y0, HEAT_FILL, HEAT_TEXT, SAT_COLOR, addNote, addText, clipLine, compact, cq, deltaRun, frame, hline, pill, pillW, run, sectionHead, textW, thinBar } from '../theme.js'
import { fitCell } from '../fit.js'
import { isContributionStage } from '../../lib/contribution.js'

const SAT_WORD = { good: 'ดีมาก', ok: 'ดี', warn: 'ควรปรับ' }
const short = (v) => (v ? v.replace(/ uses$/, '') : '')
const NODATA = 'ยังไม่มีข้อมูล'
const isTeam = (v) => /^team/i.test(String(v || ''))

export function pilotSlide(pptx, ctx) {
  const { view, prev, cmpLabel } = ctx
  const vm = pilotVM(view.pilot, prev?.pilot ?? null)
  const common = pilotCommon(view.pilot)
  const { teams } = vm
  const n = Math.max(1, teams.length)
  const s = frame(pptx, ctx, {
    title: 'AI Package',
    lead: compact([
      run('Agents และ Skills ที่ถูกนำไปใช้ Pilot'),
      common.total != null ? run(` ${common.total.toLocaleString('en-US')} รายการ`, { bold: true, color: C.tx }) : null,
      run(` · ${common.teams ?? teams.length} ทีม${cmpLabel ? ` · เทียบกับ ${cmpLabel}` : ''}`),
    ]),
  })

  const gx = cq(0.4)
  const colW0 = (CW - 1.9 - gx * n) / n
  const colW = colW0 * 0.92 // heatmap/metric columns are 8% narrower, the freed width goes to the label column
  const labW = 1.9 + n * (colW0 - colW)
  const colX = (i) => MX + labW + gx * (i + 1) + colW * i
  const dense = n > 7
  const hp = dense ? 12 : 13 // team name size
  const bp = dense ? 12 : 13 // body number size
  const inner = colW - 0.08
  const note = (full) => addNote(s, full)
  const label = (y, text, sub) => {
    addText(s, text, { x: MX, y, w: labW - 0.1, h: 0.27, fontSize: 12.5, minPt: 10.5 })
    if (sub) addText(s, sub, { x: MX, y: y + 0.22, w: labW - 0.1, h: 0.25, fontSize: 9.5, color: C.tx2, minPt: 9 })
  }
  const centered = (i, runs, y, h) => addText(s, runs, { x: colX(i), y, w: colW, h, align: 'center', valign: 'middle' })
  const none = (i, y, h) => addText(s, NODATA, { x: colX(i), y, w: colW, h, fontSize: 9.5, color: C.tx2, align: 'center', valign: 'middle' })

  // maturity pills: side by side when they fit the column, stacked otherwise (one choice for the whole row)
  const ppt = 10.5
  const padP = 0.3
  const pw = (t) => Math.max(0.9, pillW(t, ppt, padP))
  const sideBySide = teams.every((t) => pw(short(t.maturityBefore) || '—') + pw(short(t.maturityAfter) || '—') + 0.2 <= colW - 0.04)
  const matH = sideBySide ? 0.52 : 0.6

  // ---- indicator table (plain rows, no boxes) ----
  let y = Y0
  teams.forEach((t, i) => {
    const runs = fitCell(compact([run(t.name, { fontSize: hp }), t.isNew ? run('  ใหม่', { bold: true, color: C.accent, fontSize: 11 }) : null]), inner, { droppable: 1, onCut: note })
    centered(i, runs, y, 0.34)
  })
  y += 0.4
  label(y, 'AI Maturity', 'ก่อน → หลัง')
  teams.forEach((t, i) => {
    const a = short(t.maturityBefore) || '—'
    const b = short(t.maturityAfter) || '—'
    const wa = pw(a), wb = pw(b)
    const fillOf = (v) => (isTeam(v) ? C.accent : C.h1)
    const colOf = (v) => (isTeam(v) ? 'FFFFFF' : C.hf1)
    const ph = 0.24
    if (sideBySide) {
      const arrow = 0.2
      const x0 = colX(i) + (colW - (wa + wb + arrow)) / 2
      pill(s, pptx, { x: x0, y: y + 0.03, w: wa, h: ph, text: a, fill: fillOf(t.maturityBefore), color: colOf(t.maturityBefore), pt: ppt })
      addText(s, '→', { x: x0 + wa, y: y + 0.03, w: arrow, h: ph, fontSize: 9.5, color: C.tx2, align: 'center', valign: 'middle' })
      pill(s, pptx, { x: x0 + wa + arrow, y: y + 0.03, w: wb, h: ph, text: b, fill: fillOf(t.maturityAfter), color: colOf(t.maturityAfter), pt: ppt })
    } else {
      const cw = Math.min(colW - 0.04, Math.max(wa, wb))
      const x0 = colX(i) + (colW - cw) / 2
      pill(s, pptx, { x: x0, y: y, w: cw, h: ph, text: clipLine(s, a, cw - 0.2, ppt), fill: fillOf(t.maturityBefore), color: colOf(t.maturityBefore), pt: ppt })
      pill(s, pptx, { x: x0, y: y + 0.32, w: cw, h: ph, text: clipLine(s, b, cw - 0.2, ppt), fill: fillOf(t.maturityAfter), color: colOf(t.maturityAfter), pt: ppt })
      addText(s, '↓', { x: x0, y: y + 0.185, w: cw, h: 0.19, fontSize: 9.5, color: C.tx2, align: 'center', valign: 'middle' })
    }
  })
  y += matH + 0.02
  label(y, 'Package adoption', 'Committed / AI Package')
  teams.forEach((t, i) => {
    if (t.packagePct == null) { none(i, y, 0.32); return }
    centered(i, fitCell(compact([run(`${t.packagePct}%`, { bold: true, fontSize: bp }), t.packageCounts ? run(` · ${t.packageCounts.committed}/${t.packageCounts.total}`, { color: C.tx2, fontSize: 9.5 }) : null, deltaRun(t.packageDelta, { unit: '%', fontSize: 9.5 })]), inner, { droppable: 2, onCut: note }), y, 0.32)
    thinBar(s, pptx, { x: colX(i) + colW * 0.22, y: y + 0.35, w: colW * 0.56, pct: t.packagePct })
  })
  y += 0.55
  label(y, 'Actual adoption', 'Skill Used / Skill Committed')
  teams.forEach((t, i) => {
    if (!t.actual) { none(i, y, 0.32); return }
    centered(i, fitCell(compact([run(`${t.actual.pct}%`, { bold: true, fontSize: bp }), run(` · ${t.actual.used}/${t.actual.total}`, { color: C.tx2, fontSize: 9.5 }), deltaRun(t.actual.delta, { unit: '%', fontSize: 9.5 })]), inner, { droppable: 2, onCut: note }), y, 0.32)
    thinBar(s, pptx, { x: colX(i) + colW * 0.22, y: y + 0.35, w: colW * 0.56, pct: t.actual.pct })
  })
  y += 0.55
  label(y, 'AI Satisfaction')
  teams.forEach((t, i) => {
    if (!t.satisfaction) { none(i, y, 0.32); return }
    const sat = t.satisfaction
    const col = SAT_COLOR[sat.level]
    centered(i, fitCell(compact([run(sat.score, { bold: true, fontSize: bp, color: col }), run(` / ${sat.max}`, { fontSize: 9.5, color: C.tx2 }), run(` ${SAT_WORD[sat.level]}`, { fontSize: 9.5, bold: true, color: col }), deltaRun(sat.delta, { fontSize: 9.5 })]), inner, { droppable: 2, dropOrder: [3, 2], onCut: note }), y, 0.32)
  })
  y += 0.45

  // ---- SDLC stage heatmap ----
  hline(s, pptx, MX, y, CW)
  y += 0.08
  sectionHead(s, { x: MX, y, w: CW, title: 'ความคืบหน้า Agile-AI Package', small: 'ใช้งานจริง ÷ skill ที่ commit · ยิ่งเข้มยิ่งใช้งานมาก' })
  y += 0.4
  const legendY = 6.72
  const heat = vm.heat.filter((r) => !isContributionStage(r.stage)) // Contribution has its own slide now
  const rows = heat.length
  const pitch = Math.min(0.4, (legendY - 0.1 - y) / Math.max(1, rows))
  const hh = pitch - 0.04
  const hpt = pitch >= 0.3 ? 13 : pitch >= 0.27 ? 12 : 11
  const lpt = pitch >= 0.3 ? 12.5 : 11.5
  heat.forEach((r, ri) => {
    const ry = y + ri * pitch
    addText(s, clipLine(s, r.stage, labW - 0.1, lpt), { x: MX, y: ry, w: labW - 0.05, h: hh, fontSize: lpt, valign: 'middle' })
    r.cells.forEach((c, ci) => {
      const x = colX(ci)
      const base = { x, y: ry, w: colW, h: hh, shape: pptx.ShapeType.roundRect, rectRadius: cq(0.6), align: 'center', valign: 'middle' }
      if (c.pct == null) { addText(s, [run('—', { fontSize: hpt, color: C.tx2 })], { ...base, fill: { color: HEAT_FILL.na }, line: { color: C.line2, width: 0.5 } }); return }
      const col = HEAT_TEXT[c.bin]
      const light = col === 'FFFFFF'
      const runs = fitCell(compact([run(`${Math.round(c.pct)}%`, { bold: light, color: col, fontSize: hpt }), deltaRun(c.delta, { light, fontSize: 10.5 })]), colW - 0.06, { droppable: 1, onCut: (full) => note(`${teams[ci]?.name ?? ''} · ${r.stage}: ${full}`) })
      addText(s, runs, { ...base, fill: { color: HEAT_FILL[c.bin] } })
    })
  })
  // legend (same as the web: 0% [5 shades] 100% · not committed)
  let lx = MX
  const lp = 10
  const put = (text) => { addText(s, text, { x: lx, y: legendY, w: textW(text, lp) + 0.1, h: 0.26, fontSize: lp, color: C.tx2, valign: 'middle' }); lx += textW(text, lp) + 0.14 }
  put('0%')
  for (const k of ['h0', 'h1', 'h2', 'h3', 'h4']) { s.addShape(pptx.ShapeType.roundRect, { x: lx, y: legendY + 0.06, w: 0.2, h: 0.14, rectRadius: 0.03, fill: { color: C[k] }, line: { type: 'none' } }); lx += 0.22 }
  lx += 0.04
  put('100%')
  lx += 0.1
  s.addShape(pptx.ShapeType.roundRect, { x: lx, y: legendY + 0.06, w: 0.2, h: 0.14, rectRadius: 0.03, fill: { color: HEAT_FILL.na }, line: { color: C.line, width: 0.5 } })
  lx += 0.3
  put('ยังไม่ commit')
  addText(s, 'Deployment นับรวมใน Development', { x: MX + CW - 4, y: legendY, w: 4, h: 0.26, fontSize: 9.5, color: C.tx2, align: 'right', valign: 'middle' })
  return s
}
