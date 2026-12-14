import { C, MX, CW, addText, cq, drawIcon, frame, hline } from '../theme.js'

// id -> [title, description, icon]; the slide lists only sections that are really in the deck, in deck order
export const CONTENT_INFO = {
  overview: ['AI-SDLC Overview', 'Agents, Skills, SDLC coverage, Portal downloads', 'chart'],
  pilot: ['Pilot by AI Package', 'Team indicators and SDLC stage heatmap', 'rocket'],
  'training-all': ['Training · Overview', 'All programs by coach, KPIs, satisfaction', 'users'],
  'training-agile': ['Training · Agile coach', 'Agile coach programs and KPIs', 'users'],
  'training-overview': ['Tech coach · Program overview', 'Journey, KPIs, satisfaction', 'book'],
  'training-schedule': ['Tech coach · Schedule', 'Class calendar by month', 'cal'],
  wolfy: ['Wolfy Roadmap', 'Released, Developing, Upcoming', 'map'],
  roadmap: ['TMO Roadmap', 'Overall plan', 'flag'],
  certificates: ['AI Certificate', 'Certificate holders by course', 'award'],
}

export function contentsSlide(pptx, ctx, ids) {
  const s = frame(pptx, ctx, { title: 'Contents' })
  const items = ids.filter((id) => CONTENT_INFO[id])
  const rows = 4
  const gap = cq(5)
  const colW = (CW - gap) / 2
  const itemH = 1.2
  const top = 1.45
  items.forEach((id, i) => {
    const [title, desc, icon] = CONTENT_INFO[id]
    const col = Math.floor(i / rows)
    const x = MX + col * (colW + gap)
    const y = top + (i % rows) * itemH
    hline(s, pptx, x, y, colW)
    const tile = cq(3.4)
    const ty = y + (itemH - cq(3.4)) / 2
    s.addShape(pptx.ShapeType.roundRect, { x, y: ty, w: tile, h: tile, rectRadius: cq(1.1), fill: { color: C.accentSoft }, line: { type: 'none' } })
    drawIcon(s, pptx, icon, x + (tile - cq(1.8)) / 2, ty + (tile - cq(1.8)) / 2, cq(1.8), C.accent, 1.3)
    const tx = x + tile + cq(1.5)
    addText(s, title, { x: tx, y: ty - 0.04, w: colW - tile - cq(1.5), h: 0.36, fontSize: 15, bold: true, valign: 'middle', minPt: 12 })
    addText(s, desc, { x: tx, y: ty + 0.32, w: colW - tile - cq(1.5), h: 0.26, fontSize: 9.5, color: C.tx2, minPt: 9 })
  })
  return s
}
