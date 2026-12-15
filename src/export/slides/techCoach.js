// Tech coach = screenshots of the external AI for Business learning-plan page (TECH_COACH_URL), taken server-side at export time
// by the callable tmoCaptureTechCoach: { capturedAt, url, width, sections: { overview: [b64], calendar: [b64], validation: [b64], holidays: [b64] } }
// (each array holds 0 or 1 PNG, base64 without the data: prefix).
import { CW, MX, Y0, BOTTOM, frame, placeImage } from '../theme.js'
import { imageSize } from '../imageSize.js'

const GAP = 0.15
const first = (cap, k) => cap?.sections?.[k]?.[0] || null
const asData = (b64) => (String(b64).startsWith('data:') ? b64 : `data:image/png;base64,${b64}`)

// Which slides the capture gives: one collage when both the overview and the calendar exist, otherwise up to two slides
// ('Tech coach' with the overview, 'Tech coach · ตารางเรียน' with calendar / validation / holidays), nothing when empty.
export function techSlidePlan(cap) {
  const [ov, cal, val, hol] = ['overview', 'calendar', 'validation', 'holidays'].map((k) => first(cap, k))
  if (ov && cal) return [{ kind: 'collage', ov, cal, val, hol }]
  const out = []
  if (ov) out.push({ kind: 'overview', ov })
  if (cal || val || hol) out.push({ kind: 'schedule', cal, val, hol })
  return out
}
export const techCaptureCount = (cap) => techSlidePlan(cap).length

// contain-fit, aligned to the top-left of its cell (no vertical centring: the pieces of the collage read as one page); returns the placed size
function fit(s, b64, box) {
  if (!b64) return { w: 0, h: 0 }
  const data = asData(b64)
  const dim = imageSize(data)
  if (!dim) { placeImage(s, data, box, { mode: 'contain' }); return { w: box.w, h: box.h } }
  const k = Math.min(box.w / dim.w, box.h / dim.h)
  const w = dim.w * k, h = dim.h * k
  s.addImage({ data, x: box.x, y: box.y, w, h, altText: '' })
  return { w, h }
}
// right-hand / full block: calendar on top, validation and holidays side by side right below it
function scheduleBlock(s, { cal, val, hol }, box) {
  const lower = val || hol
  const placed = cal ? fit(s, cal, { x: box.x, y: box.y, w: box.w, h: lower ? (box.h - GAP) * 0.68 : box.h }) : { h: 0 }
  if (!lower) return
  const y = box.y + (cal ? placed.h + GAP : 0)
  const h = box.y + box.h - y
  const both = val && hol
  const w = both ? (box.w - GAP) / 2 : box.w
  const v = fit(s, val, { x: box.x, y, w, h })
  fit(s, hol, { x: box.x + (val && both ? v.w + GAP : 0), y, w: both ? box.w - v.w - GAP : w, h })
}

export function techCoachSlides(pptx, ctx) {
  const area = { x: MX, y: Y0, w: CW, h: BOTTOM - Y0 }
  return techSlidePlan(ctx.techCapture).map((p) => {
    const s = frame(pptx, ctx, { title: p.kind === 'schedule' ? 'Tech coach · ตารางเรียน' : 'Tech coach', footer: ctx.techFooter })
    if (p.kind === 'collage') {
      const leftW = (area.w - GAP) * 0.38 // overview (hero + stat cards) is tall and narrow
      fit(s, p.ov, { x: area.x, y: area.y, w: leftW, h: area.h })
      scheduleBlock(s, p, { x: area.x + leftW + GAP, y: area.y, w: area.w - leftW - GAP, h: area.h })
    } else if (p.kind === 'overview') fit(s, p.ov, area)
    else scheduleBlock(s, p, area)
    return s
  })
}
