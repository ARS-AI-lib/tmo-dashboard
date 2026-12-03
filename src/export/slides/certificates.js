import { certVM } from '../../lib/viewModels8b.js'
import { thaiMonthYear } from '../../lib/thaiDate.js'
import { C, MX, CW, addText, card, compact, frame, initials, kpiRow, placeImage, run } from '../theme.js'

const abbr = (s) => String(s || '').split(/\s+/).filter(Boolean).map((x) => x[0]).join('').slice(0, 3).toUpperCase()
const diff = (a, b) => (typeof a === 'number' && typeof b === 'number' ? a - b : null)

const TOP = 3.1
const BOTTOM = 6.95
const HEAD_H = 0.62
const ROW_H = 0.34
const COLS = 3

// Pack group chunks into columns; start a new slide when nothing fits.
export function packCertificates(groups) {
  const maxRows = Math.floor((BOTTOM - TOP - HEAD_H - 0.1) / ROW_H)
  const chunks = []
  for (const g of groups) {
    for (let i = 0; i < g.holders.length; i += maxRows) chunks.push({ group: g, holders: g.holders.slice(i, i + maxRows), cont: i > 0 })
  }
  const slides = []
  const fresh = () => ({ cols: Array.from({ length: COLS }, () => ({ h: 0, chunks: [] })) })
  let cur = fresh()
  for (const ch of chunks) {
    const need = HEAD_H + ch.holders.length * ROW_H + 0.1
    let col = cur.cols.filter((c) => c.h + need <= BOTTOM - TOP + 0.001).sort((a, b) => a.h - b.h)[0]
    if (!col) { slides.push(cur); cur = fresh(); col = cur.cols[0] }
    col.chunks.push(ch)
    col.h += need + 0.15
  }
  if (cur.cols.some((c) => c.chunks.length)) slides.push(cur)
  return slides
}

export function certificatesSlides(pptx, { view, prev, images, footer }) {
  const vm = certVM(view.certificates, prev?.certificates ?? null)
  if (!vm.groups.length) return []
  const pv = prev?.certificates ? certVM(prev.certificates) : null
  const provDelta = (name) => (pv ? diff(vm.byProvider.find((p) => p.provider === name)?.count, pv.byProvider.find((p) => p.provider === name)?.count ?? 0) : null)
  const pages = packCertificates(vm.groups)
  const colW = (CW - 0.2 * (COLS - 1)) / COLS
  return pages.map((page, pi) => {
    const s = frame(pptx, {
      eyebrow: `Certificate${pages.length > 1 ? ` ${pi + 1}/${pages.length}` : ''}`, title: 'AI Certificate', footer,
      lede: `พนักงานที่ได้รับ certificate ด้าน AI${vm.byProvider.length ? ` จาก ${vm.byProvider.map((p) => p.provider).filter(Boolean).join(' และ ')}` : ''}`,
    })
    if (pi === 0) {
      kpiRow(s, pptx, [
        { label: 'ผู้ได้รับทั้งหมด', value: vm.total, unit: 'คน', hero: true, delta: pv ? vm.total - pv.total : null },
        ...vm.byProvider.slice(0, 3).map((p) => ({ label: p.provider || 'ไม่ระบุผู้ให้บริการ', value: p.count, delta: provDelta(p.provider) })),
      ], 1.9, 0.95)
    }
    const top = pi === 0 ? TOP : 1.85
    page.cols.forEach((col, ci) => {
      let y = top
      for (const ch of col.chunks) {
        const x = MX + ci * (colW + 0.2)
        const h = HEAD_H + ch.holders.length * ROW_H + 0.1
        card(s, pptx, x, y, colW, h)
        const logo = images?.[ch.group.type.logo?.storagePath]
        if (logo) placeImage(s, logo, { x: x + 0.12, y: y + 0.1, w: 0.42, h: 0.42 }, { mode: 'contain' })
        else addText(s, abbr(ch.group.type.provider || ch.group.type.name), { x: x + 0.12, y: y + 0.1, w: 0.42, h: 0.42, shape: pptx.ShapeType.ellipse, fill: { color: C.h1 }, fontSize: 9, bold: true, color: C.h4, align: 'center', valign: 'middle' })
        addText(s, compact([run(ch.group.type.name, { bold: true, fontSize: 11 }), ch.cont ? run(' (ต่อ)', { color: C.mu, fontSize: 9 }) : null]), { x: x + 0.65, y: y + 0.1, w: colW - 1.35, h: 0.26, valign: 'middle', minPt: 7 })
        addText(s, ch.group.type.provider, { x: x + 0.65, y: y + 0.36, w: colW - 1.35, h: 0.2, fontSize: 9, color: C.mu, minPt: 7 })
        addText(s, String(ch.group.holders.length), { x: x + colW - 0.65, y: y + 0.1, w: 0.5, h: 0.42, fontSize: 18, bold: true, color: C.accent, align: 'right', valign: 'middle' })
        ch.holders.forEach((hd, ri) => {
          const ry = y + HEAD_H + ri * ROW_H
          const photo = images?.[hd.photo?.storagePath]
          const box = { x: x + 0.14, y: ry + 0.02, w: 0.28, h: 0.28 }
          if (photo) placeImage(s, photo, box, { mode: 'cover', rounding: true })
          else addText(s, initials(hd.holder), { ...box, shape: pptx.ShapeType.ellipse, fill: { color: C.sf2 }, fontSize: 7, bold: true, color: C.tx2, align: 'center', valign: 'middle' })
          addText(s, compact([run(hd.holder, { fontSize: 10 }), hd.isNew ? run('  ใหม่', { bold: true, color: C.accent, fontSize: 8 }) : null]), { x: x + 0.52, y: ry, w: colW - 1.6, h: 0.32, valign: 'middle', minPt: 7 })
          addText(s, thaiMonthYear(hd.date), { x: x + colW - 1.1, y: ry, w: 0.95, h: 0.32, fontSize: 9, color: C.mu, align: 'right', valign: 'middle' })
        })
        y += h + 0.15
      }
    })
    return s
  })
}
