import { STAGE_ORDER, overviewVM } from '../../lib/viewModels.js'
import { downloadsVM, pickDownloads } from '../../lib/downloadsVM.js'
import { C, MX, CW, Y0, BOTTOM, STATUS_COLOR, addText, clipLine, compact, cq, deltaRun, frame, hline, run, sectionHead, statsRow, textW, thinBar } from '../theme.js'
import { drawSegmentBar } from '../segmentBar.js'

// Initiation, Discovery, Design, Build, Test, Deployment, Post Development; unknown stages keep their order after the known ones
export function orderStages(items) {
  const rank = (st) => { const k = String(st.stage || '').trim().toLowerCase(); const i = STAGE_ORDER.map((n) => n.toLowerCase()).findIndex((n) => k === n || k.startsWith(`${n} `) || k.startsWith(`${n} (`)); return i < 0 ? STAGE_ORDER.length : i }
  return items.map((it, i) => [it, i]).sort((a, b) => rank(a[0]) - rank(b[0]) || a[1] - b[1]).map((x) => x[0])
}

const diff = (a, b) => (a == null || b == null ? null : a - b)
const fmt = (n) => n.toLocaleString('en-US')

export function overviewSlide(pptx, ctx) {
  const { view, prev } = ctx
  const vm = overviewVM(view.aiSdlc, pickDownloads(view))
  const pv = prev?.aiSdlc ? overviewVM(prev.aiSdlc, pickDownloads(prev)) : null
  const dl = downloadsVM(pickDownloads(view), { splitTalent: true })
  const pdl = prev ? downloadsVM(pickDownloads(prev), { splitTalent: true }) : null
  const { kpis } = vm
  const ru = vm.statusBar.find((x) => x.key === 'ru')
  const s = frame(pptx, ctx, {
    title: 'ภาพรวม AI-SDLC', footer: ctx.aiSdlcFooter,
    lead: [run(`ทั้งหมด ${kpis.total} รายการ พร้อมใช้งานแล้ว `), run(`${Math.round(ru.pct)}%`, { bold: true, color: C.tx })],
  })
  const stats = statsRow(s, pptx, [
    { label: 'AI Agents', value: kpis.agents, delta: diff(kpis.agents, pv?.kpis.agents) },
    { label: 'Skills', value: kpis.skills, delta: diff(kpis.skills, pv?.kpis.skills) },
    { label: 'SDLC process ที่ครอบคลุม', value: kpis.totalProcesses ? `${kpis.processes} / ${kpis.totalProcesses}` : kpis.processes, delta: diff(kpis.processes, pv?.kpis.processes) },
    { label: 'Ready to Use', value: ru.count, tail: `· ${Math.round(ru.pct)}%`, color: C.ready, delta: diff(ru.count, pv?.statusBar[0].count) },
  ], { y: Y0 })

  const top = stats.bottom + 0.26
  const gap = cq(3.4)
  const rw = ((CW - gap) / 2.05) * 0.8 * 0.95 * 0.95 // Portal downloads column: 20% narrower, then 5% twice
  const lw = CW - gap - rw
  const rx = MX + lw + gap

  // ---- left: status bar + SDLC stage rows ----
  sectionHead(s, { x: MX, y: top, w: lw, title: 'สถานะรวม', small: `${kpis.total} รายการ` })
  let y = drawSegmentBar(s, pptx, {
    x: MX, y: top + 0.4, w: lw, h: 0.17,
    segments: vm.statusBar.map((st, i) => ({ key: st.key, label: st.label, value: st.count, color: STATUS_COLOR[st.key], delta: diff(st.count, pv?.statusBar[i].count) })),
  })
  y += 0.36
  sectionHead(s, { x: MX, y, w: lw, title: 'SDLC Stage', small: 'Ready · Pilot' })
  y += 0.5
  const stages = orderStages(vm.phases.flatMap((ph) => ph.items))
  if (!stages.length) addText(s, 'ยังไม่มีข้อมูล stage', { x: MX, y, w: 4, h: 0.3, fontSize: 9.5, color: C.tx2 })
  else {
    const rowH = Math.min(0.5, (6.82 - y) / stages.length)
    const labW = 2.3
    const numW = 0.9
    const barX = MX + labW + 0.12
    const barW = lw - labW - 0.12 * 2 - numW
    const bh = 0.13
    const fs = rowH < 0.3 ? 11 : 12.5
    stages.forEach((st, i) => {
      const ry = y + i * rowH
      if (i > 0) hline(s, pptx, MX, ry, lw)
      addText(s, clipLine(s, st.stage, labW, fs), { x: MX, y: ry, w: labW, h: rowH, fontSize: fs, valign: 'middle' })
      const by = ry + (rowH - bh) / 2
      const sum = st.ru + st.pilot
      if (!sum) s.addShape(pptx.ShapeType.roundRect, { x: barX, y: by, w: barW, h: bh, rectRadius: bh / 2, fill: { color: C.track }, line: { type: 'none' } })
      else {
        const g = 0.02
        const rwid = ((barW - g) * st.ru) / sum
        if (st.ru) s.addShape(pptx.ShapeType.roundRect, { x: barX, y: by, w: st.pilot ? rwid : barW, h: bh, rectRadius: bh / 2, fill: { color: C.ready }, line: { type: 'none' } })
        if (st.pilot) s.addShape(pptx.ShapeType.roundRect, { x: st.ru ? barX + rwid + g : barX, y: by, w: st.ru ? barW - rwid - g : barW, h: bh, rectRadius: bh / 2, fill: { color: C.pilot }, line: { type: 'none' } })
        if (st.ru && st.pilot) {
          s.addShape(pptx.ShapeType.rect, { x: barX + rwid - bh / 2, y: by, w: bh / 2, h: bh, fill: { color: C.ready }, line: { type: 'none' } })
          s.addShape(pptx.ShapeType.rect, { x: barX + rwid + g, y: by, w: bh / 2, h: bh, fill: { color: C.pilot }, line: { type: 'none' } })
        }
      }
      addText(s, `${st.ru} · ${st.pilot}`, { x: MX + lw - numW, y: ry, w: numW, h: rowH, fontSize: fs, color: C.tx2, align: 'right', valign: 'middle' })
    })
  }

  // ---- right: portal downloads by area ----
  sectionHead(s, { x: rx, y: top + 0.1, w: rw * 0.5, title: 'Portal downloads' })
  if (!dl.areas.length) {
    addText(s, 'ยังไม่มีข้อมูลดาวน์โหลด', { x: rx, y: top + 0.45, w: rw, h: 0.3, fontSize: 9.5, color: C.tx2 })
    return s
  }
  addText(s, compact([run(fmt(dl.total), { fontSize: 24, bold: true, color: C.accent }), run('  ครั้ง', { fontSize: 11, color: C.tx2 }), pdl ? deltaRun(diff(dl.total, pdl.total), { fontSize: 9.5 }) : null]), { x: rx + rw * 0.4, y: top, w: rw * 0.6, h: 0.55, valign: 'middle', align: 'right' })
  if (dl.ratingText) addText(s, dl.ratingText, { x: rx, y: top + 0.5, w: rw, h: 0.24, fontSize: 9.5, color: C.tx2, align: 'right', valign: 'middle' })
  let ay = top + (dl.ratingText ? 0.78 : 0.62)
  const notes = [dl.talent && `ผลงานจากทีม Talent ${fmt(dl.talent.total)} ครั้ง (${dl.talent.share}%)`, dl.externalTotal && `อันดับไม่รวม External skill ${fmt(dl.externalTotal)} ครั้ง`].filter(Boolean).join(' · ')
  const room = 6.82 - ay - (notes ? 0.3 : 0)
  const pitch = Math.min(0.8, room / dl.areas.length)
  const cntW = 1.7
  dl.areas.forEach((a) => {
    hline(s, pptx, rx, ay, rw)
    const nameW = rw - cntW
    addText(s, clipLine(s, a.area, nameW - 0.15, 13), { x: rx, y: ay + 0.02, w: nameW, h: 0.3, fontSize: 13, bold: true, valign: 'middle' })
    addText(s, [run(fmt(a.total), { bold: true, color: C.tx }), run(` · ${a.share}%`)], { x: rx + rw - cntW, y: ay + 0.02, w: cntW, h: 0.3, fontSize: 13, color: C.tx2, align: 'right', valign: 'middle' })
    thinBar(s, pptx, { x: rx, y: ay + 0.33, w: rw, pct: a.share })
    const cnt = a.top.ratingText ? `${fmt(a.top.count)} · ${a.top.ratingText}` : fmt(a.top.count)
    const cw = textW(cnt, 9.5) + 0.15
    const lead = 'อันดับ 1 · '
    const nmW = rw - cw - textW(lead, 9.5) - 0.1
    addText(s, [run(lead), run(clipLine(s, a.top.name, nmW, 9.5), { color: C.tx })], { x: rx, y: ay + 0.37, w: rw - cw, h: 0.26, fontSize: 9.5, color: C.tx2, valign: 'middle' })
    addText(s, cnt, { x: rx + rw - cw, y: ay + 0.37, w: cw, h: 0.26, fontSize: 9.5, color: C.tx2, align: 'right', valign: 'middle' })
    ay += pitch
  })
  if (notes) addText(s, notes, { x: rx, y: 6.56, w: rw, h: 0.26, fontSize: 9.5, color: C.tx2, minPt: 9, valign: 'middle' })
  return s
}
