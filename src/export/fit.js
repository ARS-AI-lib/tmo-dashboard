// Conservative text-fit estimator for fixed-size boxes. Thai has no spaces, so wrap is assumed per character.
export const charW = (fontPt) => (0.6 * fontPt) / 72 // inches per character (conservative: real Thai ~0.55em, Latin ~0.5-0.58em)
const THAI_RE = /[\u0E00-\u0E7F]/
// Conservative width of one line of text in inches: Thai 0.55em, Latin/digits 0.58em regular, 0.62em bold. Never narrower than the real text.
export function textWidth(text, pt, bold = false) {
  let em = 0
  for (const ch of String(text ?? '')) em += THAI_RE.test(ch) ? 0.55 : bold ? 0.62 : 0.58
  return (em * pt) / 72
}
export const LINE = 1.6 // line height as a multiple of the font size

export function estimateLines(text, widthIn, fontPt) {
  const per = Math.max(1, Math.floor(widthIn / charW(fontPt) + 1e-9))
  return String(text ?? '').split('\n').reduce((n, p) => n + Math.max(1, Math.ceil(p.length / per)), 0)
}
export const estimateHeight = (text, widthIn, fontPt) => (estimateLines(text, widthIn, fontPt) * fontPt * LINE) / 72

export const FLOOR_PT = 10.5 // content text is never fitted below this (footer / page number are drawn unfitted at 9pt)

const THAI_LEADING = /[เแโใไ\u200b\s]+$/ // leading vowels can't end a cut (they belong to the NEXT consonant)
const THAI_MARK = /[\u0E31\u0E34-\u0E3A\u0E47-\u0E4E]/
let segmenter
try { segmenter = new Intl.Segmenter('th', { granularity: 'grapheme' }) } catch { segmenter = null }

// Longest prefix of t that is at most n UTF-16 units and ends on a grapheme boundary (no split surrogate pair or
// orphaned combining mark), with trailing Thai leading vowels / zero-width spaces / spaces removed.
export function safeCut(t, n) {
  let out = ''
  if (segmenter) {
    for (const { segment } of segmenter.segment(t)) {
      if (out.length + segment.length > n) break
      out += segment
    }
  } else {
    out = t.slice(0, n)
    const c = out.charCodeAt(out.length - 1)
    if (c >= 0xd800 && c <= 0xdbff) out = out.slice(0, -1) // lone high surrogate
    // the next char is a combining mark: its base letter would be left behind alone, so cut before that base too
    if (out.length < t.length && THAI_MARK.test(t[out.length])) out = out.slice(0, -1)
  }
  return out.replace(THAI_LEADING, '')
}

// Shrink the font down to minPt, then truncate with '…'. A box shorter than one line is treated as one line.
export function fitText(text, { widthIn, heightIn, fontPt, minPt = fontPt }) {
  const t = String(text ?? '')
  let f = fontPt
  const hOf = (ff) => Math.max(heightIn, (ff * LINE) / 72)
  while (estimateHeight(t, widthIn, f) > hOf(f) + 1e-9 && f > minPt) f = Math.max(minPt, f - 0.5)
  if (estimateHeight(t, widthIn, f) <= hOf(f) + 1e-9) return { text: t, fontPt: f, truncated: false }
  const per = Math.max(1, Math.floor(widthIn / charW(f) + 1e-9))
  const maxLines = Math.max(1, Math.floor((hOf(f) * 72) / (f * LINE) + 1e-9))
  let n = Math.max(1, per * maxLines - 1)
  let out = safeCut(t, n) + '…'
  while (n > 1 && estimateHeight(out, widthIn, f) > hOf(f) + 1e-9) { n--; out = safeCut(t, n) + '…' }
  return { text: out, fontPt: f, truncated: true }
}

export const maxRowsFor = (availIn, rowH) => Math.max(0, Math.floor(availIn / rowH + 1e-9))

const runLen = (rs) => rs.reduce((a, r) => a + r.text.length, 0)
// Cut a run list to maxChars characters (last char '…'), on safe boundaries.
export function truncateRuns(runs, maxChars) {
  if (runLen(runs) <= maxChars) return runs
  const out = []
  let left = Math.max(1, maxChars - 1)
  for (const r of runs) {
    if (left <= 0) break
    const keep = r.text.length <= left ? r.text : safeCut(r.text, left)
    out.push({ ...r, text: keep })
    left -= r.text.length <= left ? keep.length : left
  }
  const last = out[out.length - 1]
  out[out.length - 1] = { ...last, text: last.text.replace(THAI_LEADING, '') + '…' }
  return out
}

const fl = (v) => Math.round(v * 2) / 2
// size of a run after scaling: never below the floor, never above its own size
const sized = (orig, s) => Math.min(orig, Math.max(FLOOR_PT, fl(orig * s)))
// Keep runs on ONE line without going below FLOOR_PT: scale fonts (down to the floor / minScale), then drop optional
// runs (dropOrder = run indexes, default trailing first; at most `droppable`), then truncate. onCut(fullText) when
// anything was dropped or truncated.
export function fitCell(runs, widthIn, { droppable = 0, minScale = 0.8, dropOrder, onCut } = {}) {
  const full = runs.map((r) => r.text).join('')
  const scaled = (rs, s) => (s === 1 ? rs : rs.map((r) => ({ ...r, options: { ...r.options, fontSize: sized(r.options.fontSize || 11, s) } })))
  const widthAt = (rs, s) => rs.reduce((a, r) => a + r.text.length * charW(sized(r.options.fontSize || 11, s)), 0)
  const order = dropOrder || runs.map((_, i) => runs.length - 1 - i)
  const dropped = new Set()
  let cur = runs
  for (let d = 0; d <= Math.min(droppable, runs.length - 1); d++) {
    if (d > 0) {
      const idx = order.filter((i) => i >= 0 && i < runs.length && !dropped.has(i))[0]
      if (idx == null) break
      dropped.add(idx)
    }
    cur = runs.filter((_, i) => !dropped.has(i))
    if (!cur.length) break
    for (let s = 1; s >= minScale - 1e-9; s -= 0.05) {
      if (widthAt(cur, s) <= widthIn + 1e-9) {
        if (d > 0) onCut?.(full)
        return scaled(cur, Math.round(s * 100) / 100)
      }
    }
  }
  onCut?.(full)
  const sm = scaled(cur, minScale)
  const avg = sm.reduce((a, r) => a + r.text.length * charW(r.options.fontSize || 11), 0) / Math.max(1, runLen(sm))
  return truncateRuns(sm, Math.max(1, Math.floor(widthIn / (avg || charW(sm[0].options.fontSize || 11)) + 1e-9)))
}
