import { wolfyVM } from '../../lib/viewModels8b.js'
import { C, MX, CW, Y0, BOTTOM, addNote, addText, compact, cq, deltaRun, drawIcon, frame, hline, pill, pillW, run, textW, tint } from '../theme.js'
import { estimateLines, fitText } from '../fit.js'
import { LEG_LINE, drawSegmentBar, layoutSegmentBar } from '../segmentBar.js'

const COL = {
  Released: { c: C.ready, icon: 'check', sub: 'เปิดใช้แล้ว' },
  Developing: { c: C.progress, icon: 'loader', sub: 'กำลังพัฒนา' },
  Upcoming: { c: C.todo, icon: 'clock', sub: 'แผนถัดไป' },
}
const STATUSES = ['Released', 'Developing', 'Upcoming']
const diff = (a, b) => (typeof a === 'number' && typeof b === 'number' ? a - b : null)
const NP = 12.5 // feature name
const DP = 11 // feature description
const VP = 13 // release label
const LH = 1.5 // stacking line height (box heights use the 1.6 estimator of fit.js)
const lineH = (pt) => (pt * LH) / 72
const boxH = (pt, lines) => (lines * pt * 1.6) / 72
const MAX_LINES = 3
const CGAP = cq(2.6)
const CWID = (CW - CGAP * 2) / 3
const FX = cq(0.15) + 0.027 + cq(0.9) // text indent inside a feature
const HEAD_H = cq(2.6) + cq(0.9) + 0.1 // column header block

// strip geometry (everything above the columns on the first slide)
function strip(vm) {
  const gap = cq(2.5)
  const verW = Math.max(textW(vm.current.version || '—', 24, true) + 0.15, textW('เวอร์ชันปัจจุบัน', 11) + 0.15, 1.5)
  const rest = CW - gap * 2 - verW
  const prW = Math.max((rest / 2.4) * 1.4, Math.min(5.2, rest - 2.5))
  const hlW = rest - prW
  const segs = STATUSES.map((k) => ({ key: k, label: k, value: vm.progress[k], color: COL[k].c }))
  const lay = layoutSegmentBar(segs, prW)
  const segBottom = 0.36 + 0.2 + 0.1 + lay.lines * LEG_LINE + (lay.zero.length ? 0.3 : 0)
  const h = 0.13 + Math.max(segBottom, 1.0) + 0.13
  return { gap, verW, hlW, prW, h, segs }
}

// One feature's block: clipped texts + stacking height.
function metrics(f) {
  const tw = CWID - FX
  const q = f.quarter
  const tagW = q ? pillW(q, 10.5, 0.24) : 0
  const nameFull = f.name + (f.isNew ? '  ใหม่' : '')
  const inline = q && textW(nameFull, NP) + 0.14 + tagW <= tw
  const nameW = q && !inline ? tw - tagW - 0.08 : tw
  const cut = (text, w, pt) => {
    const r = fitText(text, { widthIn: w, heightIn: boxH(pt, MAX_LINES), fontPt: pt, minPt: pt })
    return r
  }
  const nm = inline ? { text: f.name, truncated: false } : cut(f.name, nameW - (f.isNew ? 0.5 : 0), NP)
  const ds = f.description ? cut(f.description, tw, DP) : null
  const nLines = inline ? 1 : estimateLines(nm.text + (f.isNew ? '  ใหม่' : ''), nameW, NP)
  const dLines = ds ? estimateLines(ds.text, tw, DP) : 0
  const h = cq(0.45) * 2 + nLines * lineH(NP) + (dLines ? cq(0.1) + dLines * lineH(DP) : 0)
  return { f, name: nm.text, desc: ds?.text || '', cutName: nm.truncated, cutDesc: !!ds?.truncated, inline, tagW, nameW, nLines, dLines, h, nameFull }
}

// Split one status column into chunks that fit the available heights (first slide has less room than the others).
function chunkColumn(releases, avail1, availN) {
  const chunks = [[]]
  let y = 0
  const room = () => (chunks.length === 1 ? avail1 : availN)
  for (const r of releases) {
    let started = false
    const header = (cont) => {
      y += cq(0.6)
      chunks[chunks.length - 1].push({ kind: 'ver', y, text: r.release, cont, h: boxH(VP, 1) })
      y += lineH(VP) + cq(0.3)
    }
    for (const f of r.features) {
      const m = metrics(f)
      const need = (started ? 0 : cq(0.6) + lineH(VP) + cq(0.3)) + m.h
      if (y + need > room() && chunks[chunks.length - 1].length) { chunks.push([]); y = 0; started = false }
      if (!started) { header(chunks.length > 1 && r.features[0] !== f); started = true }
      chunks[chunks.length - 1].push({ kind: 'feat', y, ...m })
      y += m.h
    }
  }
  return chunks
}

// pure: how the deck splits Wolfy into slides
export function wolfyPages(vm) {
  const st = strip(vm)
  const a1 = BOTTOM - (Y0 + st.h + 0.2 + HEAD_H) - 0.04
  const aN = BOTTOM - (Y0 + HEAD_H) - 0.04
  const cols = vm.columns.map((col) => chunkColumn(col.releases, a1, aN))
  const n = Math.max(1, ...cols.map((c) => c.length))
  return { st, n, cols }
}

export function wolfyPageCount(wolfy) {
  return wolfyPages(wolfyVM(wolfy)).n
}

export function wolfySlides(pptx, ctx) {
  const { view, prev } = ctx
  const vm = wolfyVM(view.wolfy, prev?.wolfy)
  const pv = prev?.wolfy ? wolfyVM(prev.wolfy) : null
  const { progress: p, current } = vm
  const { st: S, n, cols } = wolfyPages(vm)
  return Array.from({ length: n }, (_, pi) => {
    const s = frame(pptx, ctx, { eyebrow: `Wolfy · AI SmartFlow${n > 1 ? ` ${pi + 1}/${n}` : ''}`, title: 'Wolfy Roadmap' })
    let top = Y0
    if (pi === 0) {
      const x2 = MX + S.verW + S.gap
      const x3 = MX + CW - S.prW
      const y0 = Y0 + 0.13
      addText(s, 'เวอร์ชันปัจจุบัน', { x: MX, y: y0, w: S.verW, h: 0.26, fontSize: 9.5, color: C.tx2 })
      addText(s, current.version || '—', { x: MX, y: y0 + 0.28, w: S.verW, h: 0.66, fontSize: 24, bold: true, color: C.accent, minPt: 16 })
      addText(s, 'ไฮไลต์รอบนี้', { x: x2, y: y0, w: S.hlW, h: 0.26, fontSize: 9.5, color: C.tx2 })
      addText(s, current.highlight || '—', { x: x2, y: y0 + 0.3, w: S.hlW, h: 0.62, fontSize: 12.5, minPt: 11 })
      addText(s, compact([run(`ความคืบหน้า ${p.total} features`), deltaRun(diff(p.total, pv?.progress.total), { fontSize: 9.5 })]), { x: x3, y: y0, w: S.prW, h: 0.26, fontSize: 9.5, color: C.tx2 })
      drawSegmentBar(s, pptx, { x: x3, y: y0 + 0.36, w: S.prW, h: 0.17, segments: S.segs })
      hline(s, pptx, MX, Y0, CW)
      hline(s, pptx, MX, Y0 + S.h, CW)
      top = Y0 + S.h + 0.2
    }
    const chip = cq(2.6)
    vm.columns.forEach((col, i) => {
      const st = COL[col.status]
      const cx = MX + i * (CWID + CGAP)
      s.addShape(pptx.ShapeType.roundRect, { x: cx, y: top, w: chip, h: chip, rectRadius: cq(0.9), fill: { color: tint(st.c, 0.16) }, line: { type: 'none' } })
      drawIcon(s, pptx, st.icon, cx + (chip - cq(1.4)) / 2, top + (chip - cq(1.4)) / 2, cq(1.4), st.c, 1.5)
      const tx = cx + chip + cq(0.9)
      const tw = CWID - chip - cq(0.9) - 0.7
      addText(s, col.status, { x: tx, y: top - 0.05, w: tw, h: 0.37, fontSize: 15, bold: true })
      addText(s, st.sub, { x: tx, y: top + 0.24, w: tw, h: 0.25, fontSize: 9.5, color: C.tx2 })
      const cnt = String(col.count)
      const cwid = Math.max(0.42, textW(cnt, 13) + 0.26)
      pill(s, pptx, { x: cx + CWID - cwid, y: top + (chip - 0.3) / 2, w: cwid, h: 0.3, text: cnt, fill: tint(st.c, 0.16), color: C.tx, pt: 13 })
      const hy = top + chip + cq(0.9)
      s.addShape(pptx.ShapeType.line, { x: cx, y: hy, w: CWID, h: 0, line: { color: C.line2, width: 1.5 } })
      const chunk = cols[i][pi]
      if (!chunk || !chunk.length) {
        if (pi === 0) addText(s, 'ยังไม่มีรายการ', { x: cx, y: hy + 0.15, w: CWID, h: 0.3, fontSize: 9.5, color: C.tx2 })
        return
      }
      for (const r of chunk) {
        const ry = hy + r.y
        if (r.kind === 'ver') {
          const label = r.text ? `${r.text}${r.cont ? ' (ต่อ)' : ''}` : 'ยังไม่กำหนดเวอร์ชัน'
          addText(s, label, { x: cx, y: ry, w: CWID, h: r.h, fontSize: VP, bold: !!r.text, color: r.text ? C.tx : C.tx2, minPt: 10.5 })
          continue
        }
        const x = cx + cq(0.15) + 0.027 + cq(0.9)
        const w = CWID - (x - cx)
        s.addShape(pptx.ShapeType.rect, { x: cx + cq(0.15), y: ry, w: 0.021, h: r.h, fill: { color: tint(st.c, 0.55) }, line: { type: 'none' } })
        const ty = ry + cq(0.45)
        const nameRuns = compact([run(r.name, { fontSize: NP }), r.f.isNew ? run('  ใหม่', { bold: true, color: C.accent, fontSize: 11 }) : null])
        addText(s, nameRuns, { x, y: ty, w: r.inline ? Math.min(w, textW(r.nameFull, NP) + 0.2) : r.nameW, h: boxH(NP, r.nLines), fontSize: NP })
        if (r.f.quarter) {
          const qx = r.inline ? x + textW(r.nameFull, NP) + 0.16 : x + w - r.tagW
          pill(s, pptx, { x: qx, y: ty + 0.01, w: r.tagW, h: 0.24, text: r.f.quarter, fill: C.h0, color: C.tx2, pt: 10.5 })
        }
        if (r.dLines) addText(s, r.desc, { x, y: ty + r.nLines * lineH(NP) + cq(0.1), w, h: boxH(DP, r.dLines), fontSize: DP, color: C.tx2 })
        if (r.cutName) addNote(s, r.f.name)
        if (r.cutDesc) addNote(s, r.f.description)
      }
    })
    return s
  })
}
