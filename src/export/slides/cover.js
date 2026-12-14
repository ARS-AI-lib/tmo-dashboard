import { COVER_BG, COVER_RINGS } from '../brandAssets.js'
import { ARISE_LOGO, INFINITAS_LOGO } from '../brandAssets.js'
import { C, W, addText, cq, run } from '../theme.js'

// Cover (no app logo, no footer): soft gradient background, concentric rings on the right, brand logos top-right.
export function coverSlide(pptx, ctx) {
  const s = pptx.addSlide()
  s.background = { data: COVER_BG }
  s.addImage({ data: COVER_RINGS.data, x: COVER_RINGS.x, y: COVER_RINGS.y, w: COVER_RINGS.w, h: COVER_RINGS.h, altText: '' })
  // logos, 3.6cqw high, divider 3cqw
  const h = cq(3.6)
  const top = cq(3.4)
  const gap = cq(1.8)
  const iw = (h * INFINITAS_LOGO.w) / INFINITAS_LOGO.h
  const aw = (h * ARISE_LOGO.w) / ARISE_LOGO.h
  const ix = W - cq(5.5) - iw
  const sx = ix - gap
  s.addImage({ data: ARISE_LOGO.data, x: sx - gap - aw, y: top, w: aw, h, altText: 'Arise' })
  s.addShape(pptx.ShapeType.line, { x: sx, y: top + (h - cq(3)) / 2, w: 0, h: cq(3), line: { color: C.cardLine, width: 0.75 } })
  s.addImage({ data: INFINITAS_LOGO.data, x: ix, y: top, w: iw, h, altText: 'Infinitas' })

  const lx = cq(5.5)
  const mainTop = 2.35
  addText(s, 'AI-SDLC ADOPTION REPORT', { x: lx, y: mainTop, w: 7, h: 0.28, fontSize: 11, bold: true, color: C.accent })
  addText(s, [run('รายงานผลการดำเนินงาน', { fontSize: 42, bold: true, color: C.tx, breakLine: true }), run('TMO Performance', { fontSize: 42, bold: true, color: C.accent })], { x: lx, y: mainTop + 0.4, w: 8.2, h: 1.95, lineSpacingMultiple: 0.95 })
  addText(s, 'Transformation Management Office', { x: lx, y: mainTop + 2.5, w: 7, h: 0.32, fontSize: 13, color: C.tx2 })
  // meta blocks
  const my = 6.35
  const period = String(ctx.title || '').trim() || 'ล่าสุด'
  const pw = Math.min(5.2, Math.max(2.2, period.length * 0.11 + 0.4))
  addText(s, 'งวดรายงาน', { x: lx, y: my, w: 2.5, h: 0.22, fontSize: 9.5, color: C.tx2 })
  addText(s, period, { x: lx, y: my + 0.22, w: pw, h: 0.3, fontSize: 13.5, bold: true, minPt: 9 })
  const dx = lx + pw + cq(3)
  s.addShape(pptx.ShapeType.line, { x: dx, y: my, w: 0, h: 0.5, line: { color: C.cardLine, width: 0.75 } })
  addText(s, 'ข้อมูล ณ', { x: dx + cq(3), y: my, w: 2.5, h: 0.22, fontSize: 9.5, color: C.tx2 })
  addText(s, ctx.asOfText, { x: dx + cq(3), y: my + 0.22, w: 2.6, h: 0.3, fontSize: 13.5, bold: true })
  return s
}
