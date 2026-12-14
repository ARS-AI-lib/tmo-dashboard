import { wolfyVM } from '../../lib/viewModels8b.js'
import { C, MX, CW, Y0, BOTTOM, addNote, addText, compact, cq, deltaRun, drawIcon, frame, hline, pill, pillW, run, textW, tint } from '../theme.js'
import { estimateLines } from '../fit.js'
import { drawSegmentBar } from '../segmentBar.js'

const COL = {
  Released: { c: C.ready, icon: 'check', sub: 'เปิดใช้แล้ว' },
  Developing: { c: C.progress, icon: 'loader', sub: 'กำลังพัฒนา' },
  Upcoming: { c: C.todo, icon: 'clock', sub: 'แผนถัดไป' },
}
const diff = (a, b) => (typeof a === 'number' && typeof b === 'number' ? a - b : null)
const LH = 1.5 // stacking line height (box heights use the 1.6 estimator of fit.js)
const lineH = (pt) => (pt * LH) / 72
const boxH = (pt, lines) => (lines * pt * 1.6) / 72

// Geometry of one status column at font scale k: [{kind:'ver'|'feat'|'more', y, ...}] and the total height.
function layoutColumn(releases, w, k, dropped) {
  const np = Math.max(8, Math.round(9.8 * k * 2) / 2)
  const dp = Math.max(7, Math.round(7.9 * k * 2) / 2)
  const fx = cq(0.15) + 0.027 + cq(0.9)
  const tw = w - fx
  const out = []
  let y = 0
  for (const r of releases) {
    if (!r.features.length) continue
    y += cq(1)
    out.push({ kind: 'ver', y, text: r.release, h: boxH(10, 1) })
    y += lineH(10) + cq(0.3)
    for (const f of r.features) {
      const q = f.quarter
      const nameFull = f.name + (f.isNew ? '  ใหม่' : '')
      const tagW = q ? pillW(q, 7, 0.14) : 0
      const inline = q && textW(nameFull, np) + 0.1 + tagW <= tw
      const nameW = q && !inline ? tw - tagW - 0.08 : tw
      const nLines = inline ? 1 : estimateLines(nameFull, nameW, np)
      const dLines = f.description ? estimateLines(f.description, tw, dp) : 0
      const h = cq(0.55) * 2 + nLines * lineH(np) + (dLines ? cq(0.1) + dLines * lineH(dp) : 0)
      out.push({ kind: 'feat', y, h, f, np, dp, nLines, dLines, inline, tagW, nameW, nameFull })
      y += h
    }
  }
  if (dropped) { y += 0.08; out.push({ kind: 'more', y, h: lineH(8) }); y += lineH(8) }
  return { rows: out, height: y, np, dp }
}

export function wolfySlide(pptx, ctx) {
  const { view, prev } = ctx
  const vm = wolfyVM(view.wolfy, prev?.wolfy)
  const pv = prev?.wolfy ? wolfyVM(prev.wolfy) : null
  const { progress: p, current } = vm
  const s = frame(pptx, ctx, { eyebrow: 'Wolfy · AI SmartFlow', title: 'Wolfy Roadmap' })

  // ---- current version strip ----
  const gap = cq(3)
  const verW = Math.max(textW(current.version || '—', 21) + 0.15, textW('เวอร์ชันปัจจุบัน', 8.5) + 0.15, 1.1)
  const rest = CW - gap * 2 - verW
  const hlW = rest / 2.4
  const prW = (rest / 2.4) * 1.4
  const x2 = MX + verW + gap
  const x3 = x2 + hlW + gap
  const pad = cq(1)
  const y0 = Y0 + pad
  addText(s, 'เวอร์ชันปัจจุบัน', { x: MX, y: y0, w: verW, h: 0.19, fontSize: 8.5, color: C.tx2 })
  addText(s, current.version || '—', { x: MX, y: y0 + 0.2, w: verW, h: 0.55, fontSize: 21, bold: true, color: C.accent, minPt: 12 })
  addText(s, 'ไฮไลต์รอบนี้', { x: x2, y: y0, w: hlW, h: 0.19, fontSize: 8.5, color: C.tx2 })
  addText(s, current.highlight || '—', { x: x2, y: y0 + 0.22, w: hlW, h: 0.5, fontSize: 10.5, bold: true, minPt: 8 })
  addText(s, compact([run(`ความคืบหน้า ${p.total} features`), deltaRun(diff(p.total, pv?.progress.total), { fontSize: 8.5 })]), { x: x3, y: y0, w: prW, h: 0.19, fontSize: 8.5, color: C.tx2 })
  const segBottom = drawSegmentBar(s, pptx, {
    x: x3, y: y0 + 0.3, w: prW, h: cq(1),
    segments: ['Released', 'Developing', 'Upcoming'].map((k) => ({ key: k, label: k, value: p[k], color: COL[k].c })),
  })
  const stripBottom = Math.max(segBottom, y0 + 0.78) + pad
  hline(s, pptx, MX, Y0, CW)
  hline(s, pptx, MX, stripBottom, CW)

  // ---- three status columns ----
  const cgap = cq(2.6)
  const cw = (CW - cgap * 2) / 3
  const top = stripBottom + cq(1.6)
  const chip = cq(2.6)
  vm.columns.forEach((col, i) => {
    const st = COL[col.status]
    const cx = MX + i * (cw + cgap)
    s.addShape(pptx.ShapeType.roundRect, { x: cx, y: top, w: chip, h: chip, rectRadius: cq(0.9), fill: { color: tint(st.c, 0.16) }, line: { type: 'none' } })
    drawIcon(s, pptx, st.icon, cx + (chip - cq(1.4)) / 2, top + (chip - cq(1.4)) / 2, cq(1.4), st.c, 1.4)
    addText(s, col.status, { x: cx + chip + cq(0.9), y: top - 0.02, w: cw - chip - cq(0.9) - 0.6, h: 0.27, fontSize: 12, bold: true })
    addText(s, st.sub, { x: cx + chip + cq(0.9), y: top + 0.22, w: cw - chip - cq(0.9) - 0.6, h: 0.17, fontSize: 8, color: C.tx2 })
    const cnt = String(col.count)
    const cwid = Math.max(0.34, textW(cnt, 10.5) + 0.22)
    pill(s, pptx, { x: cx + cw - cwid, y: top + (chip - 0.24) / 2, w: cwid, h: 0.24, text: cnt, fill: tint(st.c, 0.16), color: C.tx, pt: 10.5 })
    const hy = top + chip + cq(0.9)
    s.addShape(pptx.ShapeType.line, { x: cx, y: hy, w: cw, h: 0, line: { color: C.line2, width: 1.5 } })
    if (!col.releases.length) { addText(s, 'ยังไม่มีรายการ', { x: cx, y: hy + 0.15, w: cw, h: 0.22, fontSize: 9, color: C.tx2 }); return }

    // fit: scale fonts down to 0.8, then drop trailing features ("และอีก N รายการ" + full list in the notes)
    const avail = BOTTOM - hy - 0.04
    let rels = col.releases.map((r) => ({ ...r, features: [...r.features] }))
    const dropped = []
    let L = null
    for (;;) {
      for (let k = 1; k >= 0.8 - 1e-9; k -= 0.05) {
        L = layoutColumn(rels, cw, k, dropped.length > 0)
        if (L.height <= avail) break
      }
      if (L.height <= avail || !rels.length) break
      const last = rels[rels.length - 1]
      dropped.unshift(last.features.pop())
      if (!last.features.length) rels.pop()
    }
    L.rows.forEach((r) => {
      const ry = hy + r.y
      if (r.kind === 'ver') {
        addText(s, r.text || 'ยังไม่กำหนดเวอร์ชัน', { x: cx, y: ry, w: cw, h: r.h, fontSize: 10, bold: !!r.text, color: r.text ? C.tx : C.tx2, minPt: 7 })
      } else if (r.kind === 'feat') {
        const tx = cx + cq(0.15) + 0.027 + cq(0.9)
        const tw = cw - (tx - cx)
        s.addShape(pptx.ShapeType.rect, { x: cx + cq(0.15), y: ry, w: 0.021, h: r.h, fill: { color: tint(st.c, 0.55) }, line: { type: 'none' } })
        const ty = ry + cq(0.55)
        const nameRuns = compact([run(r.f.name, { bold: true, fontSize: r.np }), r.f.isNew ? run('  ใหม่', { bold: true, color: C.accent, fontSize: Math.max(7, r.np - 2) }) : null])
        addText(s, nameRuns, { x: tx, y: ty, w: r.inline ? Math.min(tw, textW(r.nameFull, r.np) + 0.12) : r.nameW, h: boxH(r.np, r.nLines), fontSize: r.np })
        if (r.f.quarter) {
          const qx = r.inline ? tx + textW(r.nameFull, r.np) + 0.1 : tx + tw - r.tagW
          pill(s, pptx, { x: qx, y: ty + 0.01, w: r.tagW, h: 0.17, text: r.f.quarter, fill: C.h0, color: C.tx2, pt: 7, bold: true })
        }
        if (r.dLines) addText(s, r.f.description, { x: tx, y: ty + r.nLines * lineH(r.np) + cq(0.1), w: tw, h: boxH(r.dp, r.dLines), fontSize: r.dp, color: C.tx2 })
      } else {
        addText(s, `และอีก ${dropped.length} รายการ`, { x: cx, y: hy + r.y, w: cw, h: r.h + 0.04, fontSize: 8, color: C.tx2 })
      }
    })
    if (dropped.length) addNote(s, `${col.status}: ${dropped.map((f) => f.name).join(', ')}`)
  })
  return s
}
