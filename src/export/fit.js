// Conservative text-fit estimator for fixed-size boxes. Thai has no spaces, so wrap is assumed per character.
export const charW = (fontPt) => (0.55 * fontPt) / 72 // inches per character
export const LINE = 1.6 // line height as a multiple of the font size

export function estimateLines(text, widthIn, fontPt) {
  const per = Math.max(1, Math.floor(widthIn / charW(fontPt) + 1e-9))
  return String(text ?? '').split('\n').reduce((n, p) => n + Math.max(1, Math.ceil(p.length / per)), 0)
}
export const estimateHeight = (text, widthIn, fontPt) => (estimateLines(text, widthIn, fontPt) * fontPt * LINE) / 72

// Shrink the font down to minPt, then truncate with '…'. Returns {text, fontPt, truncated}.
export function fitText(text, { widthIn, heightIn, fontPt, minPt = fontPt }) {
  const t = String(text ?? '')
  let f = fontPt
  while (estimateHeight(t, widthIn, f) > heightIn + 1e-9 && f > minPt) f = Math.max(minPt, f - 0.5)
  if (estimateHeight(t, widthIn, f) <= heightIn + 1e-9) return { text: t, fontPt: f, truncated: false }
  const per = Math.max(1, Math.floor(widthIn / charW(f) + 1e-9))
  const maxLines = Math.max(1, Math.floor((heightIn * 72) / (f * LINE) + 1e-9))
  let n = Math.max(1, per * maxLines - 1)
  let out = t.slice(0, n).trimEnd() + '…'
  while (n > 1 && estimateHeight(out, widthIn, f) > heightIn + 1e-9) { n--; out = t.slice(0, n).trimEnd() + '…' }
  return { text: out, fontPt: f, truncated: true }
}

export const maxRowsFor = (availIn, rowH) => Math.max(0, Math.floor(availIn / rowH + 1e-9))

const runLen = (rs) => rs.reduce((a, r) => a + r.text.length, 0)
// Cut a run list to maxChars characters (last char '…').
export function truncateRuns(runs, maxChars) {
  if (runLen(runs) <= maxChars) return runs
  const out = []
  let left = Math.max(1, maxChars - 1)
  for (const r of runs) {
    if (left <= 0) break
    const keep = r.text.slice(0, left)
    out.push({ ...r, text: keep })
    left -= keep.length
  }
  const last = out[out.length - 1]
  out[out.length - 1] = { ...last, text: last.text.trimEnd() + '…' }
  return out
}

const rWidth = (rs, scale = 1) => rs.reduce((a, r) => a + r.text.length * charW((r.options.fontSize || 11) * scale), 0)
// Keep runs on ONE line: scale fonts down to minScale, then drop up to `droppable` trailing runs, then truncate the first.
export function fitCell(runs, widthIn, { droppable = 0, minScale = 0.8 } = {}) {
  const scaled = (rs, s) => (s === 1 ? rs : rs.map((r) => ({ ...r, options: { ...r.options, fontSize: Math.round((r.options.fontSize || 11) * s * 2) / 2 } })))
  let cur = runs
  for (let drop = 0; drop <= Math.min(droppable, runs.length - 1); drop++) {
    cur = runs.slice(0, runs.length - drop)
    for (let s = 1; s >= minScale - 1e-9; s -= 0.05) {
      const w = (rs) => rs.reduce((a, r) => a + r.text.length * charW(Math.round((r.options.fontSize || 11) * s * 2) / 2), 0)
      if (w(cur) <= widthIn + 1e-9) return scaled(cur, Math.round(s * 100) / 100)
    }
  }
  // truncate at the smallest scale
  const sm = scaled(cur, minScale)
  const per = (r) => charW(r.options.fontSize || 11)
  const avg = rWidth(sm) / Math.max(1, runLen(sm))
  return truncateRuns(sm, Math.max(1, Math.floor(widthIn / (avg || per(sm[0])) + 1e-9)))
}
