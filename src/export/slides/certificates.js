import { certVM } from '../../lib/viewModels8b.js'
import { thaiShortBE } from '../../lib/thaiDate.js'
import { C, MX, CW, Y0, addText, compact, cq, frame, hline, initials, placeImage, run, statsRow, vline } from '../theme.js'

const abbr = (s) => String(s || '').split(/\s+/).filter(Boolean).map((x) => x[0]).join('').slice(0, 3).toUpperCase()
const diff = (a, b) => (typeof a === 'number' && typeof b === 'number' ? a - b : null)

export const CERT_COLS = 3
const LOGO = cq(4.46) // 75% of the previous tile (cq 5.95)
const HEAD_H = 0.86 // logo tile and the provider + course name block beside it
export const MAX_ROWS = 5 // holder rows per column; up to 5 rows fill the column height
const BOTTOM = 6.95
export const CERT_TOP_FIRST = 2.15 // columns start below the summary cards on the first slide
export const CERT_TOP_NEXT = Y0 + 0.05
export const rowH = (top) => (BOTTOM - top - HEAD_H) / MAX_ROWS
export const CAP_FIRST = MAX_ROWS
export const CAP_NEXT = MAX_ROWS

// Pack course groups into slides: up to 3 course columns per slide; a long course continues in the next column.
export function packCertificates(groups) {
  const pages = []
  let cur = null
  for (const g of groups) {
    let i = 0
    let first = true
    while (first || i < g.holders.length) {
      if (!cur || cur.length >= CERT_COLS) { cur = []; pages.push(cur) }
      const cap = pages.length === 1 ? CAP_FIRST : CAP_NEXT
      cur.push({ group: g, holders: g.holders.slice(i, i + cap), cont: !first })
      i += cap
      first = false
    }
  }
  return pages.map((cols) => ({ cols }))
}

// holders by date, oldest first; holders without a date last; stable for equal dates
export function sortHolders(holders) {
  return holders.map((h, i) => [h, i]).sort((a, b) => {
    const da = a[0].date || '', db = b[0].date || ''
    if (!da !== !db) return da ? -1 : 1
    return da < db ? -1 : da > db ? 1 : a[1] - b[1]
  }).map((x) => x[0])
}

export function certificatesSlides(pptx, ctx) {
  const { view, prev, images } = ctx
  const vm = certVM(view.certificates, prev?.certificates ?? null)
  if (!vm.groups.length) return []
  const pv = prev?.certificates ? certVM(prev.certificates) : null
  const provDelta = (name) => (pv ? diff(vm.byProvider.find((p) => p.provider === name)?.count, pv.byProvider.find((p) => p.provider === name)?.count ?? 0) : null)
  const pages = packCertificates(vm.groups.map((g) => ({ ...g, holders: sortHolders(g.holders) })))
  return pages.map((page, pi) => {
    const s = frame(pptx, ctx, { title: `AI Certificate${pages.length > 1 ? ` ${pi + 1}/${pages.length}` : ''}` })
    let top = CERT_TOP_NEXT
    if (pi === 0) {
      const st = statsRow(s, pptx, [
        { label: 'ผู้ได้รับ Certificate', value: vm.total, color: C.accent, delta: pv ? vm.total - pv.total : null },
        { label: 'หลักสูตร', value: vm.groups.length },
        ...vm.byProvider.slice(0, 4).map((p) => ({ label: p.provider || 'ไม่ระบุผู้ให้บริการ', value: p.count, unit: 'คน', delta: provDelta(p.provider) })),
      ], { y: Y0 })
      top = Math.max(CERT_TOP_FIRST, st.bottom + 0.3)
    }
    const n = page.cols.length
    const colW = CW / n
    const pad = n >= 3 ? cq(1.6) : cq(3)
    page.cols.forEach((ch, ci) => {
      const x0 = MX + ci * colW
      const cx = ci ? x0 + pad : x0
      const cw = colW - pad - (ci ? pad : 0)
      if (ci) vline(s, pptx, x0, top, BOTTOM - top)
      // course header: logo tile + provider + course name
      s.addShape(pptx.ShapeType.roundRect, { x: cx, y: top, w: LOGO, h: LOGO, rectRadius: cq(1.2), fill: { color: C.sf }, line: { color: C.line2, width: 0.75 } })
      const logo = images?.[ch.group.type.logo?.storagePath]
      const inner = LOGO - cq(1.2)
      if (logo) placeImage(s, logo, { x: cx + cq(0.6), y: top + cq(0.6), w: inner, h: inner }, { mode: 'contain' })
      else addText(s, abbr(ch.group.type.provider || ch.group.type.name), { x: cx + cq(0.6), y: top + cq(0.6), w: inner, h: inner, shape: pptx.ShapeType.roundRect, rectRadius: cq(0.7), fill: { color: C.sf2 }, fontSize: 14, bold: true, color: C.tx2, align: 'center', valign: 'middle' })
      const hx = cx + LOGO + cq(1.5)
      const hw = cw - LOGO - cq(1.5)
      if (ch.group.type.provider) addText(s, ch.group.type.provider, { x: hx, y: top - 0.02, w: hw, h: 0.26, fontSize: 9.5, color: C.tx2, minPt: 9 })
      addText(s, compact([run(ch.group.type.name, { bold: true }), ch.cont ? run(' (ต่อ)', { fontSize: 9.5, color: C.tx2 }) : null]), { x: hx, y: top + 0.22, w: hw, h: 0.64, fontSize: 14, minPt: 12 })
      // holders: plain rows with hairlines
      const ry0 = top + HEAD_H
      ch.holders.forEach((hd, ri) => {
        const ROW_H = rowH(top)
        const ry = ry0 + ri * ROW_H
        hline(s, pptx, cx, ry, cw)
        const av = 0.62 // +12% (was 0.55)
        const box = { x: cx, y: ry + (ROW_H - av) / 2, w: av, h: av }
        const photo = images?.[hd.photo?.storagePath]
        if (photo) placeImage(s, photo, box, { mode: 'cover', rounding: true })
        else addText(s, initials(hd.holder), { ...box, shape: pptx.ShapeType.ellipse, fill: { color: C.accentSoft }, fontSize: 12, bold: true, color: C.navy, align: 'center', valign: 'middle' })
        const dw = 1.25
        const nx = cx + av + cq(1.2)
        addText(s, compact([run(hd.holder, { fontSize: 13 }), hd.isNew ? run('  ใหม่', { bold: true, color: C.accent, fontSize: 11 }) : null]), { x: nx, y: ry, w: cw - av - cq(1.2) - dw - 0.05, h: ROW_H, fontSize: 13, valign: 'middle', minPt: 11 })
        addText(s, thaiShortBE(hd.date), { x: cx + cw - dw, y: ry, w: dw, h: ROW_H, fontSize: 9.5, color: C.tx2, align: 'right', valign: 'middle' })
      })
    })
    return s
  })
}
