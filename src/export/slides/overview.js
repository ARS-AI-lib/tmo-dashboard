import { overviewVM } from '../../lib/viewModels.js'
import { downloadsVM } from '../../lib/downloadsVM.js'
import { C, MX, CW, Y0, BOTTOM, STATUS_COLOR, addText, clipLine, compact, cq, deltaRun, frame, hline, run, sectionHead, statsRow, textW, thinBar } from '../theme.js'
import { drawSegmentBar } from '../segmentBar.js'

const diff = (a, b) => (a == null || b == null ? null : a - b)
const fmt = (n) => n.toLocaleString('en-US')

export function overviewSlide(pptx, ctx) {
  const { view, prev } = ctx
  const vm = overviewVM(view.aiSdlc, view.downloads)
  const pv = prev?.aiSdlc ? overviewVM(prev.aiSdlc, prev.downloads) : null
  const dl = downloadsVM(view.downloads)
  const pdl = prev ? downloadsVM(prev.downloads) : null
  const { kpis } = vm
  const ru = vm.statusBar.find((x) => x.key === 'ru')
  const s = frame(pptx, ctx, {
    eyebrow: 'AI Agent Library', title: 'ภาพรวม AI-SDLC',
    lead: [run(`ทั้งหมด ${kpis.total} รายการ พร้อมใช้งานแล้ว `), run(`${Math.round(ru.pct)}%`, { bold: true, color: C.tx })],
  })
  const stats = statsRow(s, pptx, [
    { label: 'AI Agents', value: kpis.agents, delta: diff(kpis.agents, pv?.kpis.agents) },
    { label: 'Skills', value: kpis.skills, delta: diff(kpis.skills, pv?.kpis.skills) },
    { label: 'Ready to Use', value: ru.count, tail: `${Math.round(ru.pct)}%`, color: C.ready, delta: diff(ru.count, pv?.statusBar[0].count) },
    { label: 'SDLC process ที่ครอบคลุม', value: kpis.totalProcesses ? `${kpis.processes} / ${kpis.totalProcesses}` : kpis.processes, delta: diff(kpis.processes, pv?.kpis.processes) },
  ], { y: Y0 })

  const top = stats.bottom + cq(1.6)
  const gap = cq(3.4)
  const lw = ((CW - gap) * 1.05) / 2.05
  const rw = CW - gap - lw
  const rx = MX + lw + gap

  // ---- left: status bar + SDLC stage rows ----
  sectionHead(s, { x: MX, y: top, w: lw, title: 'สถานะรวม', small: `${kpis.total} รายการ` })
  let y = drawSegmentBar(s, pptx, {
    x: MX, y: top + 0.32, w: lw, h: cq(1.2),
    segments: vm.statusBar.map((st, i) => ({ key: st.key, label: st.label, value: st.count, color: STATUS_COLOR[st.key], delta: diff(st.count, pv?.statusBar[i].count) })),
  })
  y += 0.08
  sectionHead(s, { x: MX, y, w: lw, title: 'SDLC Stage', small: 'Ready · Pilot' })
  y += 0.34
  const stages = vm.phases.flatMap((ph) => ph.items)
  if (!stages.length) addText(s, 'ยังไม่มีข้อมูล stage', { x: MX, y, w: 4, h: 0.22, fontSize: 9, color: C.tx2 })
  else {
    const rowH = Math.min(0.31, (BOTTOM - y) / stages.length)
    const labW = cq(11)
    const numW = 0.7
    const barX = MX + labW + cq(1)
    const barW = lw - labW - cq(1) * 2 - numW
    const bh = cq(0.9)
    stages.forEach((st, i) => {
      const ry = y + i * rowH
      if (i > 0) hline(s, pptx, MX, ry, lw)
      const fs = rowH < 0.27 ? 8 : 9
      addText(s, clipLine(s, st.stage, labW, fs), { x: MX, y: ry + 0.02, w: labW, h: rowH - 0.04, fontSize: fs, bold: true, valign: 'middle' })
      const by = ry + (rowH - bh) / 2
      const sum = st.ru + st.pilot
      if (!sum) s.addShape(pptx.ShapeType.roundRect, { x: barX, y: by, w: barW, h: bh, rectRadius: bh / 2, fill: { color: C.track }, line: { type: 'none' } })
      else {
        const g = 0.02
        const rwid = ((barW - g) * st.ru) / sum
        if (st.ru) s.addShape(pptx.ShapeType.roundRect, { x: barX, y: by, w: st.pilot ? rwid : barW, h: bh, rectRadius: bh / 2, fill: { color: C.ready }, line: { type: 'none' } })
        if (st.pilot) s.addShape(pptx.ShapeType.roundRect, { x: st.ru ? barX + rwid + g : barX, y: by, w: st.ru ? barW - rwid - g : barW, h: bh, rectRadius: bh / 2, fill: { color: C.pilot }, line: { type: 'none' } })
        if (st.ru && st.pilot) { // square the inner ends so the two parts meet as one bar
          s.addShape(pptx.ShapeType.rect, { x: barX + rwid - bh / 2, y: by, w: bh / 2, h: bh, fill: { color: C.ready }, line: { type: 'none' } })
          s.addShape(pptx.ShapeType.rect, { x: barX + rwid + g, y: by, w: bh / 2, h: bh, fill: { color: C.pilot }, line: { type: 'none' } })
        }
      }
      addText(s, `${st.ru} · ${st.pilot}`, { x: MX + lw - numW, y: ry + 0.02, w: numW, h: rowH - 0.04, fontSize: fs, color: C.tx2, align: 'right', valign: 'middle' })
    })
  }

  // ---- right: portal downloads by area ----
  sectionHead(s, { x: rx, y: top, w: rw, title: 'Portal downloads', small: 'แยกตาม Area · Top Agent/Skill ของแต่ละ Area' })
  if (!dl.areas.length) {
    addText(s, 'ยังไม่มีข้อมูลดาวน์โหลด', { x: rx, y: top + 0.4, w: rw, h: 0.22, fontSize: 9, color: C.tx2 })
    return s
  }
  addText(s, compact([run(fmt(dl.total), { fontSize: 22, bold: true, color: C.accent }), run('  ครั้ง', { fontSize: 8.5, color: C.tx2 }), pdl ? deltaRun(diff(dl.total, pdl.total), { fontSize: 9 }) : null]), { x: rx, y: top + 0.3, w: rw, h: 0.52, valign: 'middle' })
  const bh = 0.5
  let ay = top + 0.9
  const room = BOTTOM - ay - (dl.otherAreasCount ? 0.22 : 0)
  const pitch = Math.min(bh + 0.02, room / dl.areas.length)
  dl.areas.forEach((a) => {
    hline(s, pptx, rx, ay, rw)
    const nameW = rw - 1.9
    addText(s, clipLine(s, a.area, nameW, 9.5), { x: rx, y: ay + 0.03, w: nameW, h: 0.22, fontSize: 9.5, bold: true, valign: 'middle' })
    addText(s, [run(fmt(a.total), { bold: true, color: C.tx }), run(` · ${a.share}%`)], { x: rx + rw - 1.9, y: ay + 0.03, w: 1.9, h: 0.22, fontSize: 9.5, color: C.tx2, align: 'right', valign: 'middle' })
    thinBar(s, pptx, { x: rx, y: ay + 0.28, w: rw, pct: a.share })
    const cnt = fmt(a.top.count)
    const topW = rw - textW(cnt, 8.5) - 0.2
    addText(s, [run('อันดับ 1 · '), run(clipLine(s, a.top.name, topW - 0.8, 8.5), { bold: true, color: C.tx })], { x: rx, y: ay + 0.335, w: topW, h: 0.19, fontSize: 8.5, color: C.tx2, valign: 'middle' })
    addText(s, cnt, { x: rx + rw - textW(cnt, 8.5) - 0.12, y: ay + 0.335, w: textW(cnt, 8.5) + 0.12, h: 0.19, fontSize: 8.5, color: C.tx2, align: 'right', valign: 'middle' })
    ay += pitch
  })
  if (dl.otherAreasCount) addText(s, `และอีก ${dl.otherAreasCount} Area`, { x: rx, y: ay + 0.02, w: rw, h: 0.17, fontSize: 8, color: C.tx2 })
  return s
}
