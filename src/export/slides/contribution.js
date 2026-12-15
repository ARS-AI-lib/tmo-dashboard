// Contribution: per team, how many items it contributed per SDLC stage (moved out of the AI Package heatmap, 2026-12-15).
import { contributionVM } from '../../lib/contribution.js'
import { heatBin } from '../../lib/scores.js'
import { C, MX, CW, Y0, BOTTOM, HEAT_FILL, HEAT_TEXT, addText, clipLine, cq, frame, run, statsRow } from '../theme.js'

const MIN_PITCH = 0.34
const MAX_PITCH = 0.46
const HEAD_H = 0.36
const TABLE_TOP = Y0 + 0.72 + 0.3 // below the stats row

export const hasContribution = (contribution) => contributionVM(contribution).total > 0
const rowsPerSlide = () => Math.max(1, Math.floor((BOTTOM - TABLE_TOP - HEAD_H) / MIN_PITCH))
export const contributionPageCount = (contribution) => Math.max(1, Math.ceil(contributionVM(contribution).teams.length / rowsPerSlide()))

export function contributionSlides(pptx, ctx) {
  const vm = contributionVM(ctx.view.contribution)
  const per = rowsPerSlide()
  const pages = Math.max(1, Math.ceil(vm.teams.length / per))
  const max = Math.max(0, ...vm.teams.flatMap((t) => vm.stages.map((st) => t.totals[st])))
  const top = [...vm.stages].sort((a, b) => vm.stageTotals[b] - vm.stageTotals[a])[0]
  return Array.from({ length: pages }, (_, pi) => {
    const s = frame(pptx, ctx, { title: `Contribution${pages > 1 ? ` ${pi + 1}/${pages}` : ''}` })
    statsRow(s, pptx, [
      { label: 'Contributions ทั้งหมด', value: vm.total.toLocaleString('en-US') },
      { label: 'ทีมที่มี contribution', value: vm.teamCount, tail: `/ ${vm.teams.length} ทีม` },
      { label: 'Stage ที่มากที่สุด', value: vm.stageTotals[top] ? top : '—', tail: vm.stageTotals[top] ? `· ${vm.stageTotals[top]}` : undefined },
    ], { y: Y0 })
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
    return s
  })
}
