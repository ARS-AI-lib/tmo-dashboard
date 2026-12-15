import { C, MX, CW, addText, frame, placeImage } from '../theme.js'

// Single image, contain, no frame or background added (design: "วางเต็มกรอบตามสัดส่วนเดิม")
export function roadmapSlide(pptx, ctx) {
  const { view, images } = ctx
  const img = view.tmoRoadmap?.image
  const data = img?.storagePath ? images?.[img.storagePath] : null
  const s = frame(pptx, ctx, { title: 'TMO Roadmap' })
  const capH = img.caption ? 0.34 : 0
  const top = 0.95 // right under the title: the header is only the title now, so the image takes the freed space
  const bottom = 6.99 // down to the footer line
  placeImage(s, data, { x: MX, y: top, w: CW, h: bottom - top - capH }, { mode: 'contain' })
  if (img.caption) addText(s, img.caption, { x: MX, y: bottom - capH, w: CW, h: capH, fontSize: 9.5, color: C.tx2, align: 'center', valign: 'middle', minPt: 9 })
  return s
}
