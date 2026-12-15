// Tech coach = screenshots of the external AI for Business learning-plan page (TECH_COACH_URL), taken server-side at export time
// by the callable tmoCaptureTechCoach: { capturedAt, url, sections: { overview: [b64png], schedule: [b64png] }, width }.
import { CW, MX, Y0, BOTTOM, frame, placeImage } from '../theme.js'

export const techCaptureCount = (capture) => (capture?.sections?.overview?.length || 0) + (capture?.sections?.schedule?.length || 0)

// one slide per chunk: overview chunks first, then schedule chunks; the image is contained in the content area, no extra frame
export function techCoachSlides(pptx, ctx) {
  const cap = ctx.techCapture
  const parts = [
    ...(cap?.sections?.overview || []).map((b64) => ['Tech coach · AI for Business', b64]),
    ...(cap?.sections?.schedule || []).map((b64) => ['Tech coach · ตารางเรียน', b64]),
  ]
  return parts.map(([title, b64]) => {
    const s = frame(pptx, ctx, { eyebrow: 'Training & Community · Tech coach', title, footer: ctx.techFooter })
    const data = String(b64).startsWith('data:') ? b64 : `data:image/png;base64,${b64}`
    placeImage(s, data, { x: MX, y: Y0, w: CW, h: BOTTOM - Y0 }, { mode: 'contain' })
    return s
  })
}
