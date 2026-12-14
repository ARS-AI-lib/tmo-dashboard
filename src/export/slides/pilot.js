import { pilotVM, pilotCommon } from '../../lib/viewModels.js'
import { C, MX, CW, Y0, HEAT_FILL, HEAT_TEXT, SAT_COLOR, addNote, addText, clipLine, compact, cq, deltaRun, frame, hline, pill, pillW, run, sectionHead, textW, thinBar } from '../theme.js'
import { fitCell } from '../fit.js'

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
    eyebrow: 'Pilot teams', title: 'ผลการ Pilot by AI Package',
    lead: compact([
      run('Agents และ Skills ที่ถูกนำไปใช้ Pilot'),
      common.total != null ? run(` ${common.total.toLocaleString('en-US')} รายการ`, { bold: true, color: C.tx }) : null,
      run(` · ${common.teams ?? teams.length} ทีม${cmpLabel ? ` · เทียบกับ ${cmpLabel}` : ''}`),
    ]),
  })

  const labW = cq(11.5)
  const gx = cq(0.4)
  const colW = (CW - labW - gx * n) / n
  const colX = (i) => MX + labW + gx * (i + 1) + colW * i
  const dense = n > 7
  const hp = dense ? 9 : 11 // team name size
  const bp = dense ? 9 : 10.5 // body number size
  const inner = colW - 0.08
  const note = (full) => addNote(s, full)
  const label = (y, text, sub) => {
    addText(s, text, { x: MX, y, w: labW - 0.1, h: 0.2, fontSize: 9, bold: true, minPt: 7 })
    if (sub) addText(s, sub, { x: MX, y: y + 0.17, w: labW - 0.1, h: 0.17, fontSize: 7.5, color: C.tx2, minPt: 7 })
  }
  const centered = (i, runs, y, h) => addText(s, runs, { x: colX(i), y, w: colW, h, align: 'center', valign: 'middle' })
  const none = (i, y, h) => addText(s, NODATA, { x: colX(i), y, w: colW, h, fontSize: 8.5, color: C.tx2, align: 'center', valign: 'middle' })

  // ---- indicator table (plain rows, no boxes) ----
  let y = Y0
  teams.forEach((t, i) => {
    const runs = fitCell(compact([run(t.name, { bold: true, fontSize: hp }), t.isNew ? run('  ใหม่', { bold: true, color: C.accent, fontSize: 7.5 }) : null]), inner, { droppable: 1, onCut: note })
    centered(i, runs, y, 0.28)
  })
  y += 0.34
  label(y, 'AI Maturity', 'ก่อน → หลัง')
  teams.forEach((t, i) => {
    const a = short(t.maturityBefore) || '—'
    const b = short(t.maturityAfter) || '—'
    const pt = 7.5
    const wa = pillW(a, pt), wb = pillW(b, pt), arrow = 0.2
    const total = wa + wb + arrow
    if (total <= colW - 0.04) {
      const x0 = colX(i) + (colW - total) / 2
      const py = y + 0.08
      const fillOf = (v) => (isTeam(v) ? C.accent : C.h1)
      const colOf = (v) => (isTeam(v) ? 'FFFFFF' : C.hf1)
      pill(s, pptx, { x: x0, y: py, w: wa, h: 0.19, text: a, fill: fillOf(t.maturityBefore), color: colOf(t.maturityBefore), pt })
      addText(s, '→', { x: x0 + wa, y: py, w: arrow, h: 0.19, fontSize: 9, color: C.tx2, align: 'center', valign: 'middle' })
      pill(s, pptx, { x: x0 + wa + arrow, y: py, w: wb, h: 0.19, text: b, fill: fillOf(t.maturityAfter), color: colOf(t.maturityAfter), pt })
    } else {
      centered(i, [run(clipLine(s, `${a} → ${b}`, inner, 7.5), { fontSize: 7.5, color: C.tx2 })], y, 0.3)
    }
  })
  y += 0.42
  label(y, 'Actual adoption', 'ใช้จริง / ทั้งหมด')
  teams.forEach((t, i) => {
    if (!t.actual) { none(i, y, 0.3); return }
    centered(i, fitCell(compact([run(`${t.actual.pct}%`, { bold: true, fontSize: bp + 1 }), run(` ${t.actual.used}/${t.actual.total}`, { color: C.tx2, fontSize: 8 }), deltaRun(t.actual.delta, { unit: '%', fontSize: 8 })]), inner, { droppable: 2, onCut: note }), y, 0.3)
    thinBar(s, pptx, { x: colX(i) + colW * 0.22, y: y + 0.33, w: colW * 0.56, pct: t.actual.pct })
  })
  y += 0.5
  label(y, 'Adoption package')
  teams.forEach((t, i) => {
    if (t.packagePct == null) { none(i, y, 0.3); return }
    centered(i, fitCell(compact([run(`${t.packagePct}%`, { bold: true, fontSize: bp + 1 }), deltaRun(t.packageDelta, { unit: '%', fontSize: 8 })]), inner, { droppable: 1, onCut: note }), y, 0.3)
    thinBar(s, pptx, { x: colX(i) + colW * 0.22, y: y + 0.33, w: colW * 0.56, pct: t.packagePct })
  })
  y += 0.5
  label(y, 'AI Satisfaction')
  teams.forEach((t, i) => {
    if (!t.satisfaction) { none(i, y, 0.3); return }
    const sat = t.satisfaction
    const col = SAT_COLOR[sat.level]
    centered(i, fitCell(compact([run(sat.score, { bold: true, fontSize: bp + 1, color: col }), run(` / ${sat.max}`, { fontSize: 8, color: C.tx2 }), run(` ${SAT_WORD[sat.level]}`, { fontSize: 7.5, bold: true, color: col }), deltaRun(sat.delta, { fontSize: 8 })]), inner, { droppable: 2, dropOrder: [3, 2], onCut: note }), y, 0.3)
  })
  y += 0.4

  // ---- SDLC stage heatmap ----
  hline(s, pptx, MX, y, CW)
  y += 0.1
  sectionHead(s, { x: MX, y, w: CW, title: 'ความคืบหน้าตาม SDLC stage', small: 'ใช้งานจริง ÷ skill ที่ commit · ยิ่งเข้มยิ่งใช้งานมาก' })
  y += 0.34
  const legendY = 6.62
  const rows = vm.heat.length
  const pitch = Math.min(0.33, (legendY - 0.06 - y) / Math.max(1, rows))
  const hh = pitch - 0.05
  const hpt = pitch < 0.28 ? 8.5 : 10
  vm.heat.forEach((r, ri) => {
    const ry = y + ri * pitch
    addText(s, clipLine(s, r.stage, labW - 0.12, 9), { x: MX, y: ry, w: labW - 0.1, h: hh, fontSize: 9, bold: true, valign: 'middle' })
    r.cells.forEach((c, ci) => {
      const x = colX(ci)
      const base = { x, y: ry, w: colW, h: hh, shape: pptx.ShapeType.roundRect, rectRadius: cq(0.6), align: 'center', valign: 'middle' }
      if (c.pct == null) { addText(s, [run('—', { fontSize: hpt, bold: true, color: C.tx2 })], { ...base, fill: { color: HEAT_FILL.na }, line: { color: C.line2, width: 0.5 } }); return }
      const col = HEAT_TEXT[c.bin]
      const light = col === 'FFFFFF'
      const runs = fitCell(compact([run(`${Math.round(c.pct)}%`, { bold: true, color: col, fontSize: hpt }), deltaRun(c.delta, { light, fontSize: 8 })]), colW - 0.06, { droppable: 1, onCut: (full) => note(`${teams[ci]?.name ?? ''} · ${r.stage}: ${full}`) })
      addText(s, runs, { ...base, fill: { color: HEAT_FILL[c.bin] } })
    })
  })
  // legend (same as the web: 0% [5 shades] 100% · not committed)
  let lx = MX
  const lp = 8.5
  const put = (text) => { addText(s, text, { x: lx, y: legendY, w: textW(text, lp) + 0.1, h: 0.2, fontSize: lp, color: C.tx2, valign: 'middle' }); lx += textW(text, lp) + 0.12 }
  put('0%')
  for (const k of ['h0', 'h1', 'h2', 'h3', 'h4']) { s.addShape(pptx.ShapeType.roundRect, { x: lx, y: legendY + 0.045, w: 0.16, h: 0.11, rectRadius: 0.025, fill: { color: C[k] }, line: { type: 'none' } }); lx += 0.17 }
  lx += 0.04
  put('100%')
  lx += 0.1
  s.addShape(pptx.ShapeType.roundRect, { x: lx, y: legendY + 0.045, w: 0.16, h: 0.11, rectRadius: 0.025, fill: { color: HEAT_FILL.na }, line: { color: C.line, width: 0.5 } })
  lx += 0.24
  put('ยังไม่ commit')
  addText(s, 'Deployment นับรวมใน Development', { x: MX + CW - 3, y: legendY, w: 3, h: 0.2, fontSize: 8.5, color: C.tx2, align: 'right', valign: 'middle' })
  return s
}
