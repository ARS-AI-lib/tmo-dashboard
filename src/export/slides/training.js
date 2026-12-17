import { trainingSummaryVM, trainingVM, targetLearnersText } from '../../lib/viewModels8b.js'
import { coachLabel, coachOf, programsOfCoach, trainingOfCoach } from '../../lib/coach.js'
import { satChip } from '../../lib/satLabel.js'
import { thaiShortBE2 } from '../../lib/thaiDate.js'
import { C, FONT, MX, CW, Y0, BOTTOM, addNote, addText, clipLine, compact, cq, drawIcon, frame, hline, pill, pillW, placeImage, run, satColor, sectionHead, statsRow, textW, thinBar, vline } from '../theme.js'

const diff = (a, b) => (typeof a === 'number' && typeof b === 'number' ? a - b : null)
export const ALL_PER_SLIDE = 6
export const JOURNEY_MAX = 8
const pctOf = (a, b) => (b > 0 ? Math.min(100, Math.round((a / b) * 100)) : 0)

// ---- all programs: 4 per slide ----
// Layout of the all-programs grid from the CONTENT of each card (nothing is clipped; rows with a 'คะแนนรายรอบ' line get the extra height).
// Returns {wide, cols, cellW, colGap, headW, k, rows:[{y,h,cards}], stackOf}. k (<= 1) squeezes vertical steps if the rows would not fit.
export function allProgramsLayout(cards, { top, bottom }) {
  const wide = cards.length <= 2 // 1-2 programs: one full-width row each; 3+: three columns per row
  const cols = wide ? 1 : 3
  const colGap = cq(2.4)
  const cellW = (CW - colGap * (cols - 1)) / cols
  const headW = wide ? 4.2 : cellW
  const stackOf = (c) => !!c.score && textW(c.name, 13, true) + Math.max(0.7, pillW(satChip(c.score.value, c.score.max).word, 11, 0.3)) + 0.14 > headW
  const heightOf = (c) => {
    const head = 0.1 + 0.38 + (stackOf(c) ? 0.38 : 0) + 0.3 // name (+ chip row) + subtitle
    const my = wide ? 0.1 : head // where the metrics row starts
    let end = my + 0.8
    if (c.respondents != null && c.attendees) end += 0.46
    if (c.sessionScores.length > 1) end += 0.3
    return Math.max(wide ? head : 0, end) + 0.1
  }
  // groups (coach lines): a heading row, then the cards of that group in rows of `cols`; every group starts a new row
  const groups = []
  for (const c of cards) { let g = groups.find((x) => x.key === c.group); if (!g) groups.push((g = { key: c.group, cards: [] })); g.cards.push(c) }
  const grouped = cards.some((c) => c.group)
  const items = []
  for (const g of groups) {
    if (grouped) items.push({ heading: g.key })
    for (let i = 0; i < g.cards.length; i += cols) items.push({ cards: g.cards.slice(i, i + cols) })
  }
  const HEAD_H = 0.28
  const hs = items.map((it) => (it.heading ? HEAD_H : Math.max(...it.cards.map(heightOf))))
  const gap = 0.14
  const fixed = items.reduce((a2, it) => a2 + (it.heading ? HEAD_H : 0), 0)
  const flex = hs.reduce((a2, h2) => a2 + h2, 0) - fixed
  const total = fixed + flex + gap * (items.length - 1)
  const k = total > bottom - top ? Math.max(0.75, (bottom - top - fixed - gap * (items.length - 1)) / flex) : 1
  let y = top
  const rows = items.map((it, i) => { const h = it.heading ? hs[i] : hs[i] * k; const o = { y, h, ...it }; y += h + (it.heading ? 0.02 : gap); return o })
  return { wide, cols, cellW, colGap, headW, k, rows, stackOf, naturalH: total, fits: fixed + flex * 0.75 + gap * (items.length - 1) <= bottom - top + 0.02 }
}

// Cards of a grid slide kind ('all': Tech coach first, then Agile coach, each carrying its group; 'agile': Agile coach only)
export function gridCards(training, coach) {
  if (coach === 'all') {
    const vm = trainingSummaryVM(training)
    const byId = new Map((training?.programs || []).map((p) => [p.id, coachOf(p)]))
    const cards = ['tech', 'agile'].flatMap((k) => vm.cards.filter((c) => byId.get(c.id) === k).map((c) => ({ ...c, group: k })))
    return { vm, cards }
  }
  const vm = trainingSummaryVM(trainingOfCoach(training, coach))
  return { vm, cards: vm.cards }
}
// Greedy pagination: at most ALL_PER_SLIDE programs and never taller than the slide (group heading rows count). A new group starts a new row.
export const GRID_TOP = Y0 + 0.72 + 0.26
export function gridPages(cards, { top = GRID_TOP, bottom = 6.92 } = {}) {
  const pages = []
  let cur = []
  for (const c of cards) {
    const test = [...cur, c]
    if (cur.length && (test.length > ALL_PER_SLIDE || !allProgramsLayout(test, { top, bottom }).fits)) { pages.push(cur); cur = [c] } else cur = test
  }
  if (cur.length || !pages.length) pages.push(cur)
  return pages
}
export const allPages = (cards) => gridPages(cards).length

const yearsOf = (training) => {
  const ys = new Set()
  for (const p of training?.programs || []) for (const se of p.sessions || []) { const m = /^(\d{4})-/.exec(se?.date || ''); if (m) ys.add(+m[1] + 543) }
  return [...ys].sort()
}

// The overview grid for ONE coach's programs only (max 3 cards/row, a partial last row is not stretched).
function gridSlides(pptx, ctx, coach) {
  const { view, prev } = ctx
  const all = coach === 'all'
  const training = all ? view.training : trainingOfCoach(view.training, coach)
  const prevTraining = prev?.training ? (all ? prev.training : trainingOfCoach(prev.training, coach)) : null
  const { vm, cards: allCards } = gridCards(view.training, coach)
  const pv = prevTraining ? trainingSummaryVM(prevTraining) : null
  const prevIds = pv ? new Set(pv.cards.map((c) => c.id)) : null
  const k = vm.kpis
  const years = yearsOf(training)
  const pagesOf = gridPages(allCards)
  const pages = pagesOf.length
  const sat = k.avgScore4 != null ? satChip(k.avgScore4, 4) : null
  const label = all ? 'Training ภาพรวม' : coachLabel(coach)
  return Array.from({ length: pages }, (_, pi) => {
    const s = frame(pptx, ctx, {
      title: `${label}${pages > 1 ? ` ${pi + 1}/${pages}` : ''}`,
      lead: years.length ? `ปี ${years.length > 1 ? `${years[0]} ถึง ${years[years.length - 1]}` : years[0]}` : undefined,
    })
    const stats = statsRow(s, pptx, [
      { label: 'Programs', value: k.programs, delta: diff(k.programs, pv?.kpis.programs) },
      { label: 'Sessions', value: k.sessions, delta: diff(k.sessions, pv?.kpis.sessions) },
      // target learners over ALL programs: actual (accent) over target (grey), only programs with a target count
      k.target.goal > 0
        ? { label: 'ผู้เรียนเป้าหมาย', value: k.target.attended, color: C.accent, tail: `/ ${k.target.goal} คน`, sub: `${k.target.pct}% · ตั้งเป้า ${k.target.programsWithGoal} จาก ${k.target.programs}`, delta: diff(k.target.attended, pv?.kpis.target?.attended) }
        : { label: 'ผู้เรียนเป้าหมาย', value: '—' },
      { label: 'ความพึงพอใจเฉลี่ย', value: k.avgScore4 != null ? k.avgScore4.toFixed(2) : '—', color: sat ? satColor(sat.level) : undefined, tail: k.avgScore4 != null ? `/ 4 · ${sat.word}` : undefined, delta: diff(k.avgScore4, pv?.kpis.avgScore4) },
    ], { y: Y0 })
    const top = stats.bottom + 0.26
    const pageCards = pagesOf[pi]
    const L = allProgramsLayout(pageCards, { top, bottom: 6.92 })
    const { wide, cellW, colGap, k: sq } = L
    L.rows.forEach((row) => {
      if (row.heading) { addText(s, coachLabel(row.heading), { x: MX, y: row.y, w: 4, h: 0.3, fontSize: 11, bold: true, color: C.accent, valign: 'middle' }); return }
      row.cards.forEach((c, ci) => {
        const x0 = MX + ci * (cellW + colGap)
        const y0 = row.y
        if (ci) vline(s, pptx, x0 - colGap / 2, y0 + 0.05, row.h - 0.1) // thin divider in the gutter, never touches text
        const chip = c.score ? satChip(c.score.value, c.score.max) : null
        const chipW = chip ? Math.max(0.7, pillW(chip.word, 11, 0.3)) : 0
        const isNew = prevIds && !prevIds.has(c.id)
        const headW = L.headW
        const stack = L.stackOf(c)
        const nameW = chip && !stack ? headW - chipW - 0.12 : headW
        let y = y0 + 0.1 * sq
        addText(s, compact([run(clipLine(s, c.name, nameW, 13), { bold: true }), isNew ? run('  ใหม่', { bold: true, color: C.accent, fontSize: 11 }) : null]), { x: x0, y, w: nameW, h: 0.3, fontSize: 13 })
        if (chip && !stack) pill(s, pptx, { x: x0 + headW - chipW, y: y + 0.01, w: chipW, h: 0.28, text: chip.word, fill: C.accentSoft, color: satColor(chip.level), pt: 11 })
        y += 0.38 * sq
        if (stack) { pill(s, pptx, { x: x0, y, w: chipW, h: 0.28, text: chip.word, fill: C.accentSoft, color: satColor(chip.level), pt: 11 }); y += 0.38 * sq }
        addText(s, clipLine(s, c.subtitle || '', headW, 11), { x: x0, y, w: headW, h: 0.27, fontSize: 9.5, color: C.tx2 })
        const metric = (label, value, mx, mw, o = {}) => {
          addText(s, label, { x: mx, y: o.y, w: mw, h: 0.26, fontSize: 9.5, color: C.tx2, minPt: 9 })
          addText(s, compact([run(value, { fontSize: wide ? 22 : 20, bold: true, color: o.color || C.tx }), o.unit ? run(` ${o.unit}`, { fontSize: 9.5, color: C.tx2 }) : null]), { x: mx, y: o.y + 0.24 * sq, w: mw, h: 0.5 })
        }
        // metrics: to the right of the name block (wide) or in a row below it (grid)
        const mx0 = wide ? x0 + headW + 0.4 : x0
        const mW = wide ? cellW - headW - 0.4 : cellW
        const my = wide ? y0 + 0.1 * sq : y + 0.3 * sq
        const colw = mW / 3
        metric('Sessions', c.sessionCount, mx0, colw - 0.1, { y: my })
        metric('ผู้เข้าร่วม', c.attendees ?? '—', mx0 + colw, colw - 0.1, { y: my, unit: c.attendees != null ? 'คน' : null })
        metric('ความพึงพอใจ', c.score ? c.score.value.toFixed(2) : '—', mx0 + colw * 2, colw, { y: my, color: chip ? satColor(chip.level) : undefined, unit: c.score ? `/ ${c.score.max}` : null })
        let ry = my + 0.8 * sq
        if (c.respondents != null && c.attendees) {
          addText(s, `ตอบแบบประเมิน ${c.respondents}/${c.attendees} · ${pctOf(c.respondents, c.attendees)}%`, { x: mx0, y: ry, w: mW, h: 0.26, fontSize: 9.5, color: C.tx2, minPt: 9 })
          thinBar(s, pptx, { x: mx0, y: ry + 0.3 * sq, w: mW, pct: pctOf(c.respondents, c.attendees) })
          ry += 0.46 * sq
        }
        if (c.sessionScores.length > 1) addText(s, `คะแนนรายรอบ ${c.sessionScores.join(' · ')}`, { x: mx0, y: ry, w: mW, h: 0.26, fontSize: 9.5, color: C.tx2, minPt: 9 })
      })
    })
    return s
  })
}

// one coach's programs, in their existing order
const sortedProgramsOf = (training, coach) => programsOfCoach([...(training?.programs || [])].sort((a, b) => (a.order ?? 0) - (b.order ?? 0)), coach)
// a program gets a dedicated overview+journey slide only if it has a cover image or at least one journey step
export const hasOverviewSlide = (program) => !!(program?.cover?.storagePath || program?.journey?.length)

// slide count of one coach's sequence beyond the overview grid: one overview+journey slide per qualifying program
export function coachSequenceCount(training, coach) {
  let n = 0
  for (const p of sortedProgramsOf(training, coach)) {
    if (hasOverviewSlide(p)) n += 1
  }
  return n
}
// total slides for one coach's id: the overview grid, plus the per-program sequence
export function coachSlideCount(training, coach) {
  return gridPages(gridCards(training, coach).cards).length + coachSequenceCount(training, coach)
}

// One coach's full sequence: overview grid -> for each program, in order, an overview+journey slide (if it qualifies). No schedule slides (removed 2026-12-15).
export function trainingCoachSlides(pptx, ctx, coach) {
  gridSlides(pptx, ctx, coach)
  const { view, prev } = ctx
  for (const program of sortedProgramsOf(view.training, coach)) {
    const prevProgram = (prev?.training?.programs || []).find((p) => p.id === program.id) || null
    const pctx = { ...ctx, program, prevProgram, globalHolidays: view.training.globalHolidays }
    if (hasOverviewSlide(program)) trainingOverviewSlide(pptx, pctx)
  }
}
export const trainingOverallSlides = (pptx, ctx) => gridSlides(pptx, ctx, 'all')
export const overallSlideCount = (training) => gridPages(gridCards(training, 'all').cards).length
export const trainingAgileCoachSlides = (pptx, ctx) => trainingCoachSlides(pptx, ctx, 'agile')

// ---- one program: overview ----
export function trainingOverviewSlide(pptx, ctx) {
  const { program, prevProgram, globalHolidays, images } = ctx
  const vm = trainingVM(program, globalHolidays)
  const pv = prevProgram ? trainingVM(prevProgram, globalHolidays) : null
  const { kpis } = vm
  const rule = program.schedule?.rule
  const sat = kpis.satisfaction
  const satLevel = sat ? satChip(sat.score, sat.max) : null
  const range = rule?.startDate && rule?.endDate ? `${thaiShortBE2(rule.startDate).replace(/ \d{2}$/, '')} ถึง ${thaiShortBE2(rule.endDate)}` : null
  const coverData = images?.[program.cover?.storagePath]
  const learnersTxt = targetLearnersText(program.targetLearners)

  const s = frame(pptx, ctx, {
    title: program.headline || program.name, titlePt: 22,
    // the program name / subtitle (formerly the eyebrow) now lead the subtitle line
    lead: [program.headline && program.headline !== program.name ? program.name : null, program.subtitle, learnersTxt ? `กลุ่มเป้าหมาย ${learnersTxt}` : null].filter(Boolean).join(' · ') || undefined,
    maxW: coverData ? 8.6 : undefined,
  })
  if (coverData) placeImage(s, coverData, { x: 9.6, y: 0.62, w: 3.14, h: 0.9 }, { mode: 'cover' })
  // chips under the lead
  const formats = [...new Set(vm.journey.map((j) => String(j.format || '').trim()).filter(Boolean))].slice(0, 3)
  const chips = compact([
    formats.length ? [formats.join(' · '), C.accentSoft, C.accent] : null,
    kpis.durationWeeks != null ? [`ระยะเวลา ${kpis.durationWeeks} สัปดาห์`, C.h0, C.tx2] : null,
    kpis.batches.total ? [`${kpis.batches.total} batch`, C.h0, C.tx2] : null,
  ])
  let cxp = MX
  const chipY = Y0 - 0.05
  for (const [text, fill, color] of chips) {
    const w = Math.min(4.5, pillW(text, 11, 0.36) + 0.2)
    pill(s, pptx, { x: cxp, y: chipY, w, h: 0.3, text: clipLine(s, text, w - 0.1, 11), fill, color, pt: 11 })
    cxp += w + cq(0.7)
  }
  const att = kpis.progress.attended
  const stats = statsRow(s, pptx, [
    // attended/target and the share alone (same as the web card), no progress bar
    { label: 'ผู้เข้าร่วม', value: att, unit: 'คน', delta: diff(att, pv?.kpis.progress?.attended) },
    { label: 'ระยะเวลา', value: kpis.durationWeeks ?? '—', unit: kpis.durationWeeks != null ? 'สัปดาห์' : undefined, sub: range || undefined },
    { label: 'Batch', value: kpis.batches.total, sub: `เรียนแล้ว ${kpis.batches.done} · คงเหลือ ${kpis.batches.remaining}`, delta: diff(kpis.batches.done, pv?.kpis.batches.done) },
    { label: 'ความพึงพอใจ', value: sat ? sat.score.toFixed(2) : '—', color: satLevel ? satColor(satLevel.level) : undefined, tail: sat ? `/ ${sat.max} · ${satLevel.word}` : undefined, sub: sat ? `ตอบ ${sat.respondents}/${sat.attendees}` : 'ยังไม่มีคะแนน', delta: diff(sat?.score, pv?.kpis.satisfaction?.score) },
  ], { y: Y0 + 0.4 })

  // ---- learning journey ----
  const jy = stats.bottom + 0.36
  sectionHead(s, { x: MX, y: jy, w: CW, title: 'Learning journey' })
  const steps = vm.journey.slice(0, JOURNEY_MAX)
  if (vm.journey.length > steps.length) {
    addText(s, `และอีก ${vm.journey.length - steps.length} ขั้นตอน`, { x: MX + 3, y: jy + 0.04, w: 4, h: 0.26, fontSize: 9.5, color: C.tx2 })
    addNote(s, `ขั้นตอนที่ไม่แสดง: ${vm.journey.slice(steps.length).map((j) => `${j.stepNo}. ${j.title}`).join('; ')}`)
  }
  if (!steps.length && !vm.gate) {
    addText(s, 'ยังไม่มี learning journey', { x: MX, y: jy + 0.45, w: 5, h: 0.3, fontSize: 9.5, color: C.tx2 })
    return s
  }
  const items = [...steps.map((j) => ({ kind: 'step', j })), ...(vm.gate ? [{ kind: 'gate', g: vm.gate }] : [])]
  const perRow = Math.min(5, items.length)
  const rows = Math.ceil(items.length / perRow)
  const gx = cq(2)
  const iw = (CW - gx * (perRow - 1)) / perRow
  const top = jy + 0.5
  const rowH = Math.min(2.4, (BOTTOM - top) / rows)
  const cd = cq(3.4)
  items.forEach((it, i) => {
    const r = Math.floor(i / perRow)
    const x = MX + (i % perRow) * (iw + gx)
    const y = top + r * rowH
    if (i % perRow === 0) { // connector through the circle centres of this row
      const inRow = Math.min(perRow, items.length - r * perRow)
      if (inRow > 1) s.addShape(pptx.ShapeType.line, { x: x + cd / 2, y: y + cd / 2, w: (inRow - 1) * (iw + gx), h: 0, line: { color: C.h3, width: 1.5, transparency: 65 } })
    }
    if (it.kind === 'step') {
      s.addText([run(String(it.j.stepNo ?? i + 1), { fontSize: 12, bold: true, color: 'FFFFFF' })], { x, y, w: cd, h: cd, shape: pptx.ShapeType.ellipse, fill: { color: C.accent }, line: { color: C.sf, width: 2 }, align: 'center', valign: 'middle', margin: 0, fontFace: FONT })
      addText(s, it.j.title || '', { x, y: y + cd + 0.1, w: iw - 0.1, h: 0.7, fontSize: 14, bold: true, minPt: 12 })
      const meta = [it.j.duration, it.j.format].filter(Boolean).join(' · ')
      if (meta) addText(s, meta, { x, y: y + cd + 0.82, w: iw - 0.1, h: 0.27, fontSize: 11, color: C.accent, minPt: 10.5 })
      const dy = y + cd + (meta ? 1.12 : 0.82)
      if (it.j.description) addText(s, it.j.description, { x, y: dy, w: iw - 0.1, h: Math.max(0.3, y + rowH - dy - 0.05), fontSize: 9.5, color: C.tx2, minPt: 9 })
    } else {
      s.addShape(pptx.ShapeType.ellipse, { x, y, w: cd, h: cd, fill: { color: C.okBg }, line: { color: C.sf, width: 2 } })
      drawIcon(s, pptx, 'tick', x + cd / 2 - 0.11, y + cd / 2 - 0.11, 0.22, C.ready, 2)
      addText(s, it.g.title || 'ผ่านเกณฑ์', { x, y: y + cd + 0.1, w: iw - 0.1, h: 0.7, fontSize: 14, bold: true, minPt: 12 })
      if (it.g.description) addText(s, it.g.description, { x, y: y + cd + 0.82, w: iw - 0.1, h: Math.max(0.3, rowH - cd - 0.87), fontSize: 9.5, color: C.tx2, minPt: 9 })
    }
  })
  return s
}
