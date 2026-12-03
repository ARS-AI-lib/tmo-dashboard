import { wolfyVM } from '../../lib/viewModels8b.js'
import { C, MX, CW, addNote, addText, card, compact, deltaRun, frame, run } from '../theme.js'

const COL = {
  Released: { c: C.ready, soft: 'E6F4EC', meta: (col) => `${col.count} features` },
  Developing: { c: C.accent, soft: 'EEF3FF', meta: (col) => (col.target ? `เป้า ${col.target}` : `${col.count} features`) },
  Upcoming: { c: C.todo, soft: C.sf2, meta: () => 'ยังไม่กำหนดเวอร์ชัน' },
}
const diff = (a, b) => (typeof a === 'number' && typeof b === 'number' ? a - b : null)

// Estimated wrapped line count for a text in a box (Thai/Latin mix, ~0.55em average).
const wrapLines = (text, widthIn, fs) => Math.max(1, Math.ceil((String(text).length * fs * 0.55) / 72 / Math.max(0.5, widthIn)))

export function wolfySlide(pptx, { view, prev, footer }) {
  const vm = wolfyVM(view.wolfy, prev?.wolfy)
  const pv = prev?.wolfy ? wolfyVM(prev.wolfy) : null
  const { progress: p, current } = vm
  const s = frame(pptx, { eyebrow: 'Wolfy · AI SmartFlow', title: 'Wolfy Roadmap', footer })

  // current version strip
  card(s, pptx, MX, 1.5, CW, 0.9)
  addText(s, 'เวอร์ชันปัจจุบัน', { x: MX + 0.2, y: 1.6, w: 3, h: 0.2, fontSize: 9, bold: true, color: C.mu })
  addText(s, current.version || '—', { x: MX + 0.2, y: 1.82, w: 3, h: 0.4, fontSize: 18, bold: true, minPt: 12 })
  addText(s, 'ไฮไลต์รอบนี้', { x: 4.0, y: 1.6, w: 4, h: 0.2, fontSize: 9, bold: true, color: C.mu })
  addText(s, current.highlight || '—', { x: 4.0, y: 1.82, w: 4.1, h: 0.45, fontSize: 11, color: C.tx, minPt: 8 })
  addText(s, compact([run(`ความคืบหน้า ${p.total} features`, { color: C.mu, bold: true, fontSize: 9 }), deltaRun(diff(p.total, pv?.progress.total), { fontSize: 9 })]), { x: 8.4, y: 1.6, w: 4.1, h: 0.2 })
  let x = 8.4
  const bw = 4.1
  for (const [k, col] of [['Released', C.ready], ['Developing', C.accent], ['Upcoming', C.todo]]) {
    if (!p[k] || !p.total) continue
    const w = (bw * p[k]) / p.total
    s.addShape(pptx.ShapeType.rect, { x, y: 1.86, w, h: 0.16, fill: { color: col }, line: { color: 'FFFFFF', width: 1 } })
    x += w
  }
  addText(s, `Released ${p.Released} · Developing ${p.Developing} · Upcoming ${p.Upcoming}`, { x: 8.4, y: 2.06, w: 4.1, h: 0.2, fontSize: 9, color: C.tx2 })

  // three status columns
  const gap = 0.2
  const cw = (CW - gap * 2) / 3
  const top = 2.65
  const hh = 0.42
  const bodyH = 6.95 - top - hh
  vm.columns.forEach((col, i) => {
    const st = COL[col.status]
    const cx = MX + i * (cw + gap)
    s.addShape(pptx.ShapeType.rect, { x: cx, y: top, w: cw, h: hh, fill: { color: st.c }, line: { type: 'none' } })
    addText(s, compact([run(col.status, { bold: true, color: 'FFFFFF', fontSize: 12 }), run(`   ${st.meta(col)}`, { color: 'FFFFFF', fontSize: 9 })]), { x: cx + 0.15, y: top, w: cw - 0.3, h: hh, valign: 'middle' })
    s.addShape(pptx.ShapeType.rect, { x: cx, y: top + hh, w: cw, h: bodyH, fill: { color: st.soft }, line: { color: C.line, width: 0.5 } })
    if (!col.releases.length) { addText(s, 'ยังไม่มีรายการ', { x: cx + 0.15, y: top + hh + 0.12, w: cw - 0.3, h: 0.25, fontSize: 10, color: C.mu }); return }
    // choose the largest font where the estimated content height fits (min 8pt); if still too tall, drop trailing features
    const inner = cw - 0.3
    const avail = bodyH - 0.2
    const sp = 3 / 72 // paraSpaceAfter
    const height = (rels, f, extra) => rels.reduce((h, r) => h + (r.release ? f * 1.6 / 72 + sp : 0) + r.features.reduce((a, ft) => a + wrapLines(ft.name, inner, f) * f * 1.6 / 72 + sp + (ft.description ? wrapLines(ft.description, inner, f - 1.5) * (f - 1.5) * 1.6 / 72 + sp : 0), 0), 0) + (extra ? f * 1.6 / 72 + sp : 0)
    let rels = col.releases.map((r) => ({ ...r, features: [...r.features] }))
    let fs = 14
    while (fs > 8.5 && height(rels, fs) > avail) fs -= 0.5
    const dropped = []
    while (height(rels, fs, dropped.length > 0) > avail && rels.length) {
      const last = rels[rels.length - 1]
      dropped.unshift(last.features.pop())
      if (!last.features.length) rels.pop()
    }
    const runs = []
    for (const r of rels) {
      if (r.release) runs.push(run(r.release, { bold: true, color: st.c === C.todo ? C.tx2 : st.c, fontSize: fs, breakLine: true }))
      for (const ft of r.features) {
        runs.push(run(ft.name, { bold: true, fontSize: fs, breakLine: !ft.isNew }))
        if (ft.isNew) runs.push(run('  ใหม่', { bold: true, color: C.accent, fontSize: fs - 1.5, breakLine: true }))
        if (ft.description) runs.push(run(ft.description, { color: C.tx2, fontSize: fs - 1.5, breakLine: true }))
      }
    }
    if (dropped.length) {
      runs.push(run(`และอีก ${dropped.length} รายการ`, { color: C.mu, fontSize: fs - 1.5 }))
      addNote(s, `${col.status}: ${dropped.map((f) => f.name).join(', ')}`)
    }
    // trailing breakLine would add an empty paragraph; drop it from the last run
    if (runs.length) delete runs[runs.length - 1].options.breakLine
    addText(s, runs, { x: cx + 0.15, y: top + hh + 0.12, w: inner, h: bodyH - 0.2, paraSpaceAfter: 3 })
  })
  return s
}
