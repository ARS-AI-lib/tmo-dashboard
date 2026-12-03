import { C, MX, CW, addText, frame, placeImage } from '../theme.js'

export function roadmapSlide(pptx, { view, images, footer }) {
  const img = view.tmoRoadmap?.image
  const data = img?.storagePath ? images?.[img.storagePath] : null
  const s = frame(pptx, { eyebrow: 'TMO', title: 'TMO Roadmap', footer })
  const capH = img.caption ? 0.35 : 0
  placeImage(s, data, { x: MX, y: 1.55, w: CW, h: 5.35 - capH }, { mode: 'contain' })
  if (img.caption) addText(s, img.caption, { x: MX, y: 6.95 - capH, w: CW, h: capH, fontSize: 11, color: C.tx2, align: 'center', valign: 'middle', minPt: 8 })
  return s
}
