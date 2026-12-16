// Contribution: per team, how many items it contributed per SDLC stage (moved out of the AI Package heatmap, 2026-12-15).
import { contributionVM } from '../../lib/contribution.js'
import { heatBin } from '../../lib/scores.js'
import { C, MX, CW, Y0, BOTTOM, HEAT_FILL, HEAT_TEXT, addText, clipLine, cq, frame, hline, run } from '../theme.js'
import { drawSegmentBar, layoutSegmentBar, segmentBlockHeight } from '../segmentBar.js'

const MIN_PITCH = 0.34
const MAX_PITCH = 0.46
const HEAD_H = 0.36
const FOOT_H = 0.4
const PAD = 0.2 // inside the summary panel
// stage -> colour (the blue scale + navy, same as the web page)
const STAGE_COLOR = { Initiation: C.h2, Discovery: C.h3, Design: C.accent, Development: C.h4, Test: C.navy, Deployment: C.pilot }
const BAR_H = 0.12
const HEAD_BLOCK = 0.82
const segmentsOf = (vm) => vm.stages.map((st) => ({ key: st, label: st, value: vm.stageTotals[st], color: STAGE_COLOR[st] || C.accent }))
// one summary panel: big total + side facts on top, the stage distribution bar (aligned legend) below
const panelHeight = (vm) => PAD + HEAD_BLOCK + 0.12 + segmentBlockHeight(layoutSegmentBar(segmentsOf(vm), CW - PAD * 2), BAR_H) + PAD
const tableTop = (vm) => Y0 + panelHeight(vm) + 0.26

export const hasContribution = (contribution) => contributionVM(contribution).total > 0
const rowsPerSlide = (vm) => Math.max(1, Math.floor((BOTTOM - tableTop(vm) - HEAD_H - FOOT_H) / MIN_PITCH))
export const contributionPageCount = (contribution) => { const vm = contributionVM(contribution); return Math.max(1, Math.ceil(vm.teams.length / rowsPerSlide(vm))) }

export function contributionSlides(pptx, ctx) {
  const vm = contributionVM(ctx.view.contribution)
  const per = rowsPerSlide(vm)
  const TABLE_TOP = tableTop(vm)
  const pages = Math.max(1, Math.ceil(vm.teams.length / per))
  const max = Math.max(0, ...vm.teams.flatMap((t) => vm.stages.map((st) => t.totals[st])))
  const top = [...vm.stages].sort((a, b) => vm.stageTotals[b] - vm.stageTotals[a])[0]
  return Array.from({ length: pages }, (_, pi) => {
    const s = frame(pptx, ctx, { title: `Contribution${pages > 1 ? ` ${pi + 1}/${pages}` : ''}` })
    // summary panel (same content as the web): total, facts, stage distribution
    const ph = panelHeight(vm)
    s.addShape(pptx.ShapeType.roundRect, { x: MX, y: Y0, w: CW, h: ph, rectRadius: 0.1, fill: { color: C.sf }, line: { color: C.line2, width: 0.75 } })
    addText(s, 'Contributions ทั้งหมด', { x: MX + PAD, y: Y0 + PAD, w: 3, h: 0.22, fontSize: 10.5, color: C.tx2, minPt: 9 })
    addText(s, [run(vm.total.toLocaleString('en-US'), { bold: true, fontSize: 28, color: C.tx })], { x: MX + PAD, y: Y0 + PAD + 0.18, w: 3, h: 0.6, valign: 'middle' })
    const facts = [['ทีมที่ contribute', String(vm.teamCount), ` / ${vm.teams.length} ทีม`]]
    if (vm.stageTotals[top]) facts.push(['Stage ที่มากที่สุด', top, ` · ${vm.stageTotals[top]}`])
    const fw = 2.6
    facts.slice().reverse().forEach(([lab, val, tail], i) => {
      const fx = MX + CW - PAD - fw * (i + 1) - 0.2 * i
      addText(s, lab, { x: fx, y: Y0 + PAD + 0.12, w: fw, h: 0.22, fontSize: 10, color: C.tx2, minPt: 9, align: 'right' })
      addText(s, [run(val, { bold: true, fontSize: 16, color: C.tx }), run(tail, { fontSize: 11, color: C.tx2 })], { x: fx, y: Y0 + PAD + 0.34, w: fw, h: 0.34, valign: 'middle', align: 'right' })
    })
    drawSegmentBar(s, pptx, { x: MX + PAD, y: Y0 + PAD + HEAD_BLOCK + 0.12, w: CW - PAD * 2, h: BAR_H, segments: segmentsOf(vm) })
    const teams = vm.teams.slice(pi * per, pi * per + per)
    const labW = 2.4
    const cols = [...vm.stages, 'รวม']
    const gx = cq(0.4)
    const colW = (CW - labW - gx * cols.length) / cols.length
    const colX = (i) => MX + labW + gx * (i + 1) + colW * i
    const pitch = Math.max(MIN_PITCH, Math.min(MAX_PITCH, (BOTTOM - TABLE_TOP - HEAD_H) / Math.max(1, teams.length)))
    const hh = pitch - 0.05
    addText(s, 'ทีม', { x: MX, y: TABLE_TOP, w: labW - 0.1, h: 0.3, fontSize: 10, color: C.tx2, valign: 'middle' })
    cols.forEach((c, i) => addText(s, [run(clipLine(s, c, colW - 0.05, 10), { bold: i === cols.length - 1 })], { x: colX(i), y: TABLE_TOP, w: colW, h: 0.3, fontSize: 10, color: C.tx2, align: 'center', valign: 'middle' }))
    teams.forEach((t, ri) => {
      const y = TABLE_TOP + HEAD_H + ri * pitch
      addText(s, clipLine(s, t.name, labW - 0.15, 12), { x: MX, y, w: labW - 0.1, h: hh, fontSize: 12, valign: 'middle' })
      vm.stages.forEach((st, ci) => {
        const v = t.totals[st]
        const base = { x: colX(ci), y, w: colW, h: hh, shape: pptx.ShapeType.roundRect, rectRadius: cq(0.6), align: 'center', valign: 'middle' }
        if (!v) { addText(s, [run('—', { fontSize: 12, color: C.tx2 })], { ...base, fill: { color: HEAT_FILL.na }, line: { color: C.line2, width: 0.5 } }); return }
        const bin = heatBin(max ? (v / max) * 100 : 0)
        const col = HEAT_TEXT[bin]
        addText(s, [run(v.toLocaleString('en-US'), { fontSize: 12, color: col, bold: col === 'FFFFFF' })], { ...base, fill: { color: HEAT_FILL[bin] } })
      })
      addText(s, [run(t.total ? t.total.toLocaleString('en-US') : '—', { fontSize: 13, bold: true, color: t.total ? C.tx : C.tx2 })], { x: colX(vm.stages.length), y, w: colW, h: hh, align: 'center', valign: 'middle' })
    })
    if (pi === pages - 1) {
      const fy = TABLE_TOP + HEAD_H + teams.length * pitch + 0.04
      hline(s, pptx, MX, fy, CW)
      addText(s, 'รวม', { x: MX, y: fy + 0.04, w: labW - 0.1, h: 0.32, fontSize: 11, color: C.tx2, valign: 'middle' })
      vm.stages.forEach((st, ci) => addText(s, vm.stageTotals[st] ? vm.stageTotals[st].toLocaleString('en-US') : '—', { x: colX(ci), y: fy + 0.04, w: colW, h: 0.32, fontSize: 12, color: vm.stageTotals[st] ? C.tx : C.tx2, align: 'center', valign: 'middle' }))
      addText(s, [run(vm.total.toLocaleString('en-US'), { bold: true, fontSize: 13, color: C.tx })], { x: colX(vm.stages.length), y: fy + 0.04, w: colW, h: 0.32, align: 'center', valign: 'middle' })
    }
    return s
  })
}
