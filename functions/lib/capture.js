// Server-side screenshots of the external Tech coach learning plan (content only, header hidden).
export const TECH_COACH_URL = 'https://ai-business-learning-plan-2026.lyricalhyssop3.chatgpt.site/'
export const VIEWPORT = { width: 1280, height: 900, deviceScaleFactor: 1.5 }
// pieces of the page the PPTX lays out as one collage (selector, or a heading id whose section/aside is the piece)
export const PIECES = { overview: '#overview', calendar: '#calendar-view', validation: '#validation', holidays: '@exceptions-title' }
export const SECTIONS = Object.keys(PIECES)
export const SLIDE_RATIO = 0.45 // slide content area height / width

// Splits a section box (CSS px) into slide-sized vertical chunks, cutting only at `breaks` (absolute y values where
// nothing is cut, e.g. the bottom of a calendar row or card) when one lies in the back half of a chunk; otherwise at
// the chunk height. A last sliver shorter than a quarter of a chunk is merged into the chunk before it.
export function chunkRects(box, ratio = SLIDE_RATIO, breaks = []) {
  const x = Math.max(0, Math.floor(box.x)), y = Math.max(0, Math.floor(box.y))
  const width = Math.ceil(box.width), height = Math.ceil(box.height)
  if (!(width > 0 && height > 0)) return []
  const step = Math.max(1, Math.floor(width * ratio))
  const bottom = y + height
  const cuts = [...new Set(breaks.map((b) => Math.round(b)))].filter((b) => b > y && b < bottom).sort((a, c) => a - c)
  const out = []
  let top = y
  while (top < bottom) {
    // the rest fits in one slide (allow up to 40% taller; the slide scales it down slightly) -> no near-empty last slide
    if (bottom - top <= step * 1.4) { out.push({ x, y: top, width, height: bottom - top }); break }
    const fit = cuts.filter((c) => c > top + step / 2 && c <= top + step)
    const end = fit.length ? fit[fit.length - 1] : top + step
    out.push({ x, y: top, width, height: end - top })
    top = end
  }
  if (out.length > 1 && out[out.length - 1].height < step / 4) {
    const last = out.pop()
    out[out.length - 1].height += last.height
  }
  return out
}

// launch: async () => browser (puppeteer-like). Returns { capturedAt, url, width, sections: { overview: [b64], schedule: [b64] } }.
export async function captureTechCoach(launch, { url = TECH_COACH_URL, now = () => new Date() } = {}) {
  const browser = await launch()
  try {
    const page = await browser.newPage()
    await page.setViewport(VIEWPORT)
    await page.goto(url, { waitUntil: 'networkidle0', timeout: 60000 })
    await page.addStyleTag({ content: '.masthead, .skip { display: none !important; } #previous, #next { visibility: hidden !important; } html { scroll-behavior: auto !important; } *, *::before, *::after { animation: none !important; transition: none !important; }' })
    await new Promise((r) => setTimeout(r, 800)) // let the attendance numbers settle
    const sections = {}
    for (const [id, sel] of Object.entries(PIECES)) {
      const box = await page.evaluate((q) => {
        let el = q.startsWith('@') ? document.getElementById(q.slice(1)) : document.querySelector(q)
        if (el && q.startsWith('@')) el = el.closest('section, aside, article') || el.parentElement?.parentElement || el
        if (!el) return null
        const r = el.getBoundingClientRect()
        return r.width > 0 && r.height > 0 ? { x: r.left + window.scrollX, y: r.top + window.scrollY, width: r.width, height: r.height } : null
      }, sel)
      sections[id] = []
      if (!box) continue
      const clip = { x: Math.max(0, Math.floor(box.x)), y: Math.max(0, Math.floor(box.y)), width: Math.ceil(box.width), height: Math.ceil(box.height) }
      const buf = await page.screenshot({ type: 'png', clip, captureBeyondViewport: true })
      sections[id].push(Buffer.from(buf).toString('base64'))
    }
    return { capturedAt: now().toISOString(), url, width: VIEWPORT.width, sections }
  } finally {
    await browser.close()
  }
}
