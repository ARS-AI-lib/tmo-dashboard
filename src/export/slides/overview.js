import { overviewVM } from '../../lib/viewModels.js'
import { C, MX, CW, FONT, STATUS_COLOR, addText, clipLine, compact, deltaRun, frame, kpiRow, run } from '../theme.js'

const diff = (a, b) => (a == null || b == null ? null : a - b)
const hdr = (t, o = {}) => ({ text: t, options: { fontFace: FONT, fontSize: 9, bold: true, color: C.tx2, fill: { color: C.sf2 }, ...o } })
const cell = (t, o = {}) => ({ text: String(t), options: { fontFace: FONT, fontSize: 9, color: C.tx, ...o } })

export function overviewSlide(pptx, { view, prev, footer }) {
  const vm = overviewVM(view.aiSdlc, view.downloads)
  const pv = prev?.aiSdlc ? overviewVM(prev.aiSdlc, prev.downloads) : null
  const { kpis } = vm
  const s = frame(pptx, {
    eyebrow: 'AI Agent Library · SDLC AI Adoption', title: 'AI - SDLC', footer,
    lede: `ความก้าวหน้าการนำ AI Agent มาใช้ตลอดวงจรพัฒนาซอฟต์แวร์ · ${kpis.pilotUpPct}% ของรายการอยู่ในระดับ Pilot ขึ้นไป (${kpis.pilotUpCount} จาก ${kpis.total})`,
  })
  kpiRow(s, pptx, [
    { label: 'AI Agents', value: kpis.agents, delta: diff(kpis.agents, pv?.kpis.agents) },
    { label: 'Skills', value: kpis.skills, delta: diff(kpis.skills, pv?.kpis.skills) },
    { label: 'Processes covered', value: kpis.processes, caption: 'มี agent อย่างน้อย 1 ตัว', delta: diff(kpis.processes, pv?.kpis.processes) },
    { label: 'Pilot ขึ้นไป', value: kpis.pilotUpPct, unit: '%', caption: `${kpis.pilotUpCount} จาก ${kpis.total} รายการ`, hero: true, delta: diff(kpis.pilotUpPct, pv?.kpis.pilotUpPct) },
  ], 1.85)

  // status stacked bar (rectangles, proportional)
  addText(s, 'สถานะรวม', { x: MX, y: 3.05, w: 3, h: 0.25, fontSize: 12, bold: true })
  const total = vm.statusBar.reduce((a, b) => a + b.count, 0)
  let x = MX
  for (const st of vm.statusBar) {
    if (!st.count || !total) continue
    const w = (CW * st.count) / total
    s.addShape(pptx.ShapeType.rect, { x, y: 3.35, w, h: 0.3, fill: { color: STATUS_COLOR[st.key] }, line: { color: 'FFFFFF', width: 1 } })
    x += w
  }
  const lw = CW / vm.statusBar.length
  vm.statusBar.forEach((st, i) => {
    const d = pv ? deltaRun(diff(st.count, pv.statusBar[i].count), { fontSize: 10 }) : null
    s.addShape(pptx.ShapeType.rect, { x: MX + i * lw, y: 3.82, w: 0.14, h: 0.14, fill: { color: STATUS_COLOR[st.key] }, line: { type: 'none' } })
    addText(s, compact([run(`${st.label}  `, { color: C.tx2 }), run(st.count, { bold: true }), run(`  (${st.pct}%)`, { color: C.mu, fontSize: 9 }), d]), { x: MX + i * lw + 0.22, y: 3.76, w: lw - 0.3, h: 0.26, fontSize: 11, minPt: 8 })
  })

  // phase x stage list
  const y0 = 4.25
  const rows = vm.phases.flatMap((ph) => ph.items.map((it, i) => [i === 0 ? ph.phase : '', it.stage, it.sampleProcess || '—', it.ru, it.pilot]))
  const lw2 = 7.6
  addText(s, 'ตาม SDLC Stage', { x: MX, y: y0, w: 4, h: 0.25, fontSize: 12, bold: true })
  if (rows.length) {
    const avail = 6.95 - (y0 + 0.3)
    const rh = Math.max(0.17, Math.min(0.27, avail / (rows.length + 1)))
    const fs = rh < 0.22 ? 8 : 9
    const body = rows.map((r) => [
      cell(r[0], { bold: true, color: C.accent, fontSize: fs, fill: { color: C.sf } }), cell(clipLine(s, r[1], 2.2 - 0.12, fs), { fontSize: fs, fill: { color: C.sf } }), cell(clipLine(s, r[2], 2.7 - 0.12, fs), { color: C.tx2, fontSize: fs, fill: { color: C.sf } }),
      cell(r[3], { align: 'right', bold: true, color: C.ready, fontSize: fs, fill: { color: C.sf } }), cell(r[4], { align: 'right', bold: true, color: C.pilot, fontSize: fs, fill: { color: C.sf } }),
    ])
    s.addTable([[hdr('Phase', { fontSize: fs }), hdr('Stage', { fontSize: fs }), hdr('Process ตัวอย่าง', { fontSize: fs }), hdr('Ready', { align: 'right', fontSize: fs }), hdr('Pilot', { align: 'right', fontSize: fs })], ...body], {
      x: MX, y: y0 + 0.3, w: lw2, colW: [1.4, 2.2, 2.7, 0.65, 0.65], rowH: rh, margin: [0, 0.06, 0, 0.06], valign: 'middle', border: { type: 'solid', pt: 0.5, color: C.line2 },
    })
  } else addText(s, 'ยังไม่มีข้อมูล stage', { x: MX, y: y0 + 0.35, w: 4, h: 0.25, fontSize: 10, color: C.mu })

  // top downloads
  const dx = MX + lw2 + 0.3
  const dw = CW - lw2 - 0.3
  addText(s, compact([run('Portal Downloads', { bold: true, fontSize: 12 }), vm.downloads.top.length ? run(`   ${vm.downloads.total.toLocaleString('en-US')} ครั้ง`, { color: C.tx2, fontSize: 10 }) : null]), { x: dx, y: y0, w: dw, h: 0.25 })
  if (vm.downloads.top.length) {
    const rows2 = vm.downloads.top.map((d, i) => [cell(i + 1, { color: C.mu, align: 'center' }), cell(clipLine(s, d.name, dw - 1.5 - 0.12, 10)), cell(d.count.toLocaleString('en-US'), { bold: true, align: 'right' })])
    s.addTable([[hdr('#', { align: 'center' }), hdr('Skill / Agent'), hdr('Downloads', { align: 'right' })], ...rows2.map((r) => r.map((c) => ({ ...c, options: { ...c.options, fill: { color: C.sf }, fontSize: 10 } })))], {
      x: dx, y: y0 + 0.3, w: dw, colW: [0.4, dw - 1.5, 1.1], rowH: 0.3, margin: [0, 0.06, 0, 0.06], valign: 'middle', border: { type: 'solid', pt: 0.5, color: C.line2 },
    })
  } else addText(s, 'ยังไม่มีข้อมูลดาวน์โหลด', { x: dx, y: y0 + 0.35, w: dw, h: 0.25, fontSize: 10, color: C.mu })
  return s
}
