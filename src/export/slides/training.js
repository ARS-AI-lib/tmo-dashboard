import { trainingSummaryVM, trainingVM, targetLearnersText } from '../../lib/viewModels8b.js'
import { thaiShort, thaiShortBE, weekdayText } from '../../lib/thaiDate.js'
import { C, MX, CW, FONT, addNote, addText, card, clipLine, compact, frame, kpiRow, placeImage, run } from '../theme.js'
import { maxRowsFor } from '../fit.js'

// training-all table geometry (inches): ends above the 'and N more' note and the footer
export const ALL_TOP = 3.15
export const ALL_HEAD_H = 0.34
export const ALL_ROW_H = 0.52
export const ALL_NOTE_Y = 6.7
export const allMaxRows = () => maxRowsFor(ALL_NOTE_Y - 0.05 - ALL_TOP - ALL_HEAD_H, ALL_ROW_H)

const diff = (a, b) => (typeof a === 'number' && typeof b === 'number' ? a - b : null)

export function trainingAllSlide(pptx, { view, prev, footer }) {
  const vm = trainingSummaryVM(view.training)
  const pv = prev?.training ? trainingSummaryVM(prev.training) : null
  const prevIds = pv ? new Set(pv.cards.map((c) => c.id)) : null
  const k = vm.kpis
  const s = frame(pptx, { eyebrow: 'Training & Community', title: 'ทุก program', footer })
  kpiRow(s, pptx, [
    { label: 'Programs', value: k.programs, delta: diff(k.programs, pv?.kpis.programs) },
    { label: 'Sessions', value: k.sessions, delta: diff(k.sessions, pv?.kpis.sessions) },
    { label: 'ผู้เข้าร่วม', value: k.attendees, unit: 'คน', delta: diff(k.attendees, pv?.kpis.attendees) },
    { label: 'ความพึงพอใจเฉลี่ย', value: k.avgScore4 ?? '—', unit: k.avgScore4 != null ? '/ 4' : undefined, hero: true, delta: diff(k.avgScore4, pv?.kpis.avgScore4) },
  ], 1.85)
  const base = { fontFace: FONT, fontSize: 11, color: C.tx, fill: { color: C.sf }, valign: 'middle' }
  const hd = (t, o = {}) => ({ text: t, options: { ...base, bold: true, fontSize: 10, color: C.tx2, fill: { color: C.sf2 }, ...o } })
  const cap = allMaxRows()
  const shown = vm.cards.slice(0, cap)
  const rows = shown.map((c) => [
    { text: compact([run(clipLine(s, c.name, 3.6 - 0.16 - 0.5, 11), { bold: true }), prevIds && !prevIds.has(c.id) ? run('  ใหม่', { bold: true, color: C.accent, fontSize: 9 }) : null, c.subtitle ? run(`\n${clipLine(s, c.subtitle, 3.6 - 0.16, 9)}`, { color: C.tx2, fontSize: 9 }) : null]), options: base },
    { text: clipLine(s, c.dateText || '—', 2.0 - 0.16, 10), options: { ...base, color: C.tx2, fontSize: 10 } },
    { text: String(c.sessionCount), options: { ...base, align: 'right', bold: true } },
    { text: c.attendees ?? '—', options: { ...base, align: 'right', bold: true } },
    { text: c.score ? compact([run(c.score.value, { bold: true }), run(` / ${c.score.max}`, { color: C.mu, fontSize: 9 })]) : '—', options: { ...base, align: 'right' } },
    { text: c.sessionScores.length ? clipLine(s, c.sessionScores.join(' · '), CW - 9.3 - 0.16, 9) : '—', options: { ...base, color: C.tx2, fontSize: 9 } },
  ])
  s.addTable([[hd('Program'), hd('ช่วงเวลา'), hd('Sessions', { align: 'right' }), hd('ผู้เข้าร่วม', { align: 'right' }), hd('ความพึงพอใจ', { align: 'right' }), hd('คะแนนรายรอบ')], ...rows], {
    x: MX, y: ALL_TOP, w: CW, colW: [3.6, 2.0, 1.0, 1.1, 1.6, CW - 9.3], rowH: [ALL_HEAD_H, ...rows.map(() => ALL_ROW_H)], margin: [0.02, 0.08, 0.02, 0.08], border: { type: 'solid', pt: 0.5, color: C.line2 },
  })
  if (vm.cards.length > cap) {
    addText(s, `และอีก ${vm.cards.length - cap} program`, { x: MX, y: ALL_NOTE_Y, w: 5, h: 0.22, fontSize: 9, color: C.mu })
    addNote(s, `Program ที่ไม่แสดง: ${vm.cards.slice(cap).map((c) => c.name).join(', ')}`)
  }
  return s
}

export function trainingOverviewSlide(pptx, { program, prevProgram, globalHolidays, images, footer }) {
  const vm = trainingVM(program, globalHolidays)
  const pv = prevProgram ? trainingVM(prevProgram, globalHolidays) : null
  const { kpis } = vm
  const rule = program.schedule?.rule
  const sat = kpis.satisfaction
  const range = rule?.startDate && rule?.endDate ? `${thaiShort(rule.startDate)} ถึง ${thaiShort(rule.endDate)}` : null
  const coverData = images?.[program.cover?.storagePath]
  const learnersTxt = targetLearnersText(program.targetLearners)

  const s = frame(pptx, {
    eyebrow: `${program.name}${program.subtitle ? ` · ${program.subtitle}` : ''}`, title: program.headline || program.name, footer,
    lede: learnersTxt ? `กลุ่มเป้าหมาย ${learnersTxt}` : undefined,
  })
  if (coverData) placeImage(s, coverData, { x: 9.2, y: 0.4, w: 3.53, h: 1.4 }, { mode: 'cover' })
  kpiRow(s, pptx, [
    { label: 'ผู้เรียนทั้งหมด', value: kpis.learners ?? '—', unit: kpis.learners != null ? 'คน' : undefined, delta: diff(kpis.learners, pv?.kpis.learners) },
    { label: 'ระยะเวลา', value: kpis.durationWeeks ?? '—', unit: kpis.durationWeeks != null ? 'สัปดาห์' : undefined, caption: range },
    { label: 'Batch', value: kpis.batches.total, caption: `เรียนแล้ว ${kpis.batches.done} · คงเหลือ ${kpis.batches.remaining}`, delta: diff(kpis.batches.done, pv?.kpis.batches.done) },
    { label: 'ความพึงพอใจ', hero: true, value: sat ? sat.score : '—', unit: sat ? `/ ${sat.max}` : undefined, caption: sat ? `จาก ${sat.attendees} คนที่เรียนแล้ว · ตอบ ${sat.respondents}` : 'ยังไม่มีคะแนน', delta: diff(sat?.score, pv?.kpis.satisfaction?.score) },
  ], 1.95)

  addText(s, 'Learning journey', { x: MX, y: 3.2, w: 5, h: 0.28, fontSize: 13, bold: true })
  const steps = vm.journey.slice(0, 8)
  if (vm.journey.length > steps.length) {
    addText(s, `และอีก ${vm.journey.length - steps.length} ขั้นตอน`, { x: MX + 2.2, y: 3.23, w: 4, h: 0.22, fontSize: 10, color: C.mu })
    addNote(s, `ขั้นตอนที่ไม่แสดง: ${vm.journey.slice(steps.length).map((j) => `${j.stepNo}. ${j.title}`).join('; ')}`)
  }
  if (!steps.length && !vm.gate) {
    addText(s, 'ยังไม่มี learning journey', { x: MX, y: 3.6, w: 5, h: 0.25, fontSize: 10, color: C.mu })
    return s
  }
  const perRow = 4
  const rows = Math.max(1, Math.ceil(steps.length / perRow))
  const gap = 0.18
  const bw = (CW - gap * (perRow - 1)) / perRow
  const gateH = vm.gate ? 0.5 : 0
  const top = 3.6
  const availH = 6.95 - top - (gateH ? gateH + 0.1 : 0)
  const bh = Math.min(2.8, (availH - gap * (rows - 1)) / rows)
  const withImg = rows === 1
  steps.forEach((j, i) => {
    const x = MX + (i % perRow) * (bw + gap)
    const y = top + Math.floor(i / perRow) * (bh + gap)
    card(s, pptx, x, y, bw, bh)
    let ty = y + 0.1
    const img = withImg && images?.[j.image?.storagePath]
    if (img) { placeImage(s, img, { x: x + 0.1, y: y + 0.1, w: bw - 0.2, h: 0.85 }, { mode: 'contain' }); ty += 0.92 }
    addText(s, `Step ${j.stepNo}${j.phase ? ` · ${j.phase}` : ''}`, { x: x + 0.15, y: ty, w: bw - 0.3, h: 0.2, fontSize: 9, bold: true, color: C.accent, minPt: 7 })
    addText(s, j.title || '', { x: x + 0.15, y: ty + 0.2, w: bw - 0.3, h: 0.3, fontSize: 11, bold: true, minPt: 8 })
    const meta = [j.duration, j.format].filter(Boolean).join(' · ')
    const descH = y + bh - (ty + 0.52) - (meta ? 0.28 : 0.08)
    if (j.description && descH > 0.2) addText(s, j.description, { x: x + 0.15, y: ty + 0.52, w: bw - 0.3, h: descH, fontSize: 9, color: C.tx2, minPt: 7 })
    if (meta) addText(s, meta, { x: x + 0.15, y: y + bh - 0.3, w: bw - 0.3, h: 0.22, fontSize: 9, bold: true, color: C.tx, minPt: 7 })
  })
  if (vm.gate) {
    const gy = 6.95 - gateH
    s.addShape(pptx.ShapeType.roundRect, { x: MX, y: gy, w: CW, h: gateH, rectRadius: 0.06, fill: { color: 'EEF3FF' }, line: { color: C.h2, width: 0.75 } })
    addText(s, [run(vm.gate.title || '', { bold: true }), run(`  ${vm.gate.description || ''}`, { color: C.tx2 })], { x: MX + 0.2, y: gy, w: CW - 0.4, h: gateH, fontSize: 10, valign: 'middle', minPt: 8 })
  }
  return s
}

const HEAD = ['จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส', 'อา']

// One slide per page of up to 6 months.
export function trainingScheduleSlides(pptx, { program, globalHolidays, footer }) {
  const vm = trainingVM(program, globalHolidays)
  const rule = program.schedule?.rule
  if (!vm.pages.length || !rule) return []
  const f = vm.footer
  const noClassLabel = vm.months.flatMap((m) => m.cells).find((c) => c?.holiday?.type === 'NoClass')?.holiday.label
  const meta = [`${thaiShortBE(rule.startDate)} ถึง ${thaiShortBE(rule.endDate)}`, `${weekdayText(rule.weekdays)} ${rule.batchesPerDay || 1} batch ต่อวัน`, `${rule.seatsPerBatch} คนต่อ batch`].join(' · ')
  return vm.pages.map((months, pi) => {
    const s = frame(pptx, {
      eyebrow: `${program.name} · Delivery timeline${vm.pages.length > 1 ? ` ${pi + 1}/${vm.pages.length}` : ''}`,
      title: `ตารางเรียน ${vm.kpis.batches.total} batch`, lede: meta, footer,
    })
    const cols = months.length >= 4 ? 3 : months.length
    const gx = 0.28
    const calW = (CW - gx * (cols - 1)) / Math.max(1, cols)
    const rowsOfCals = Math.ceil(months.length / cols)
    const calH = 2.1
    months.forEach((m, i) => {
      const cx = MX + (i % cols) * (calW + gx)
      const cy = 1.95 + Math.floor(i / cols) * (calH + 0.1)
      addText(s, compact([run(m.labelBE, { bold: true, fontSize: 11 }), run(`   ${m.count} batch`, { color: C.mu, fontSize: 9 })]), { x: cx, y: cy, w: calW, h: 0.24, minPt: 8 })
      const base = { fontFace: FONT, fontSize: 8, align: 'center', valign: 'middle', color: C.tx, fill: { color: C.sf } }
      const rows = [HEAD.map((h) => ({ text: h, options: { ...base, bold: true, color: C.tx2, fill: { color: C.sf2 } } }))]
      for (let w = 0; w * 7 < m.cells.length; w++) {
        rows.push(Array.from({ length: 7 }, (_, d) => {
          const c = m.cells[w * 7 + d]
          if (!c) return { text: '', options: { ...base, fill: { color: C.bg } } }
          if (c.batches.length) {
            return { text: compact([run(c.day, { fontSize: 8 }), run(` ${c.batches[0].code}${c.batches.length > 1 ? `+${c.batches.length - 1}` : ''}`, { bold: true, fontSize: 7 })]), options: { ...base, fill: { color: C.h2 } } }
          }
          if (c.holiday) {
            return c.holiday.type === 'NoClass'
              ? { text: String(c.day), options: { ...base, color: 'FFFFFF', fill: { color: C.navy } } }
              : { text: String(c.day), options: { ...base, color: C.down, fill: { color: C.holBg } } }
          }
          return { text: String(c.day), options: { ...base, color: C.tx2 } }
        }))
      }
      s.addTable(rows, { x: cx, y: cy + 0.28, w: calW, colW: Array(7).fill(calW / 7), rowH: 0.24, margin: 0, border: { type: 'solid', pt: 0.75, color: C.bg } })
    })
    // legend
    const ly = 1.95 + rowsOfCals * (calH + 0.1) + 0.0
    const items = [[C.h2, 'มี batch'], [C.holBg, 'วันหยุด'], [C.navy, noClassLabel || 'ไม่มีเรียน']]
    let lx = MX
    items.forEach(([col, label]) => {
      s.addShape(pptx.ShapeType.rect, { x: lx, y: ly + 0.04, w: 0.16, h: 0.16, fill: { color: col }, line: { color: C.line, width: 0.5 } })
      addText(s, label, { x: lx + 0.24, y: ly, w: 2.2, h: 0.24, fontSize: 9, color: C.tx2, minPt: 7 })
      lx += 0.4 + Math.min(2.2, 0.1 * label.length + 0.5)
    })
    const parts = [`เรียนแล้ว ${f.done}/${vm.kpis.batches.total} batch`, f.busiestMonth ? `เดือนที่หนาแน่นสุด ${f.busiestMonth.label} (${f.busiestMonth.count} batch)` : null, f.seatsTotal ? `ที่นั่ง ${f.seatsBooked}/${f.seatsTotal}` : null, f.holidays ? `วันหยุดที่เลื่อน ${f.holidays} วัน` : null, f.noClass ? `ไม่มีเรียน ${f.noClass} วัน` : null].filter(Boolean)
    addText(s, parts.join(' · '), { x: MX, y: ly + 0.32, w: CW, h: 0.26, fontSize: 10, color: C.tx, minPt: 8 })
    return s
  })
}
