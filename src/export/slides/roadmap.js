import { C, MX, CW, Y0, addText, frame, placeImage } from '../theme.js'

// Single image, contain, no frame or background added (design: "วางเต็มกรอบตามสัดส่วนเดิม")
export function roadmapSlide(pptx, ctx) {
  const { view, images } = ctx
  const img = view.tmoRoadmap?.image
  const data = img?.storagePath ? images?.[img.storagePath] : null
  const s = frame(pptx, ctx, { eyebrow: 'TMO', title: 'TMO Roadmap' })
  const capH = img.caption ? 0.34 : 0
  const top = Y0 - 0.1
  const bottom = 6.9
  placeImage(s, data, { x: MX, y: top, w: CW, h: bottom - top - capH }, { mode: 'contain' })
  if (img.caption) addText(s, img.caption, { x: MX, y: bottom - capH, w: CW, h: capH, fontSize: 12, color: C.tx2, align: 'center', valign: 'middle', minPt: 10.5 })
  return s
}
