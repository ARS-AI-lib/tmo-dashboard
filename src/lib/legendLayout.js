// Pure layout for a stacked bar whose legend sits under each segment.
// segmentStarts: pixel x where each segment begins (segments separated by a fixed surface gap).
export function segmentStarts(pcts, width, gap = 2) {
  if (!pcts.length) return []
  if (!(width > 0)) return pcts.map(() => 0)
  const ink = Math.max(0, width - gap * (pcts.length - 1))
  const out = []
  let acc = 0
  pcts.forEach((p, i) => {
    out.push(Math.round(((acc / 100) * ink + i * gap) * 100) / 100)
    acc += p
  })
  return out
}

// splitSegments: zero-value segments are left out of the bar (they would be 0px) but returned
// separately so the legend can still list them, muted. pct is the share of the non-zero total.
export function splitSegments(segments) {
  const all = (segments || []).map((s) => ({ ...s, value: Number(s.value) || 0 }))
  const total = all.reduce((a, s) => a + Math.max(0, s.value), 0)
  const shown = total > 0 ? all.filter((s) => s.value > 0).map((s) => ({ ...s, pct: (s.value / total) * 100 })) : []
  const zero = all.filter((s) => !(s.value > 0))
  return { shown, zero, total }
}

// placeLegend: every legend dot is pinned at its segment start x (never moved).
// Each label tries, line by line: text to the right of the dot, then (if it would pass the bar end)
// text extending LEFT of the dot. If neither fits on a line without overlapping, it goes to the next line.
// widths: label width per item (number or array); dot: width of dot + gap; pad: min space between labels.
export function placeLegend(starts, width, widths, { dot = 14, pad = 12 } = {}) {
  const lines = []
  const free = (line, a, b) => !(lines[line] || []).some(([c, d]) => a < d + pad && b > c - pad)
  return starts.map((s, i) => {
    const L = Array.isArray(widths) ? widths[i] : widths
    const cands = []
    if (s + L <= width) cands.push([s, s + L, false])
    if (s + dot - L >= 0) cands.push([s + dot - L, s + dot, true])
    if (!cands.length) cands.push([s, s + L, false])
    for (let line = 0; line < starts.length + 1; line++) {
      const c = cands.find(([a, b]) => free(line, a, b))
      if (c) {
        ;(lines[line] = lines[line] || []).push([c[0], c[1]])
        return { x: s, line, flip: c[2] }
      }
    }
    return { x: s, line: starts.length, flip: false }
  })
}

// placeLegendRows: THE legend standard (web and PPTX). Every dot sits at its segment start x, never moved.
// Candidate order per item: below the bar (text right of the dot), below flipped (text left of the dot, when it would pass
// the bar end), above the bar (same two), then the extra rows 'below2' / 'above2' only when those are all taken.
// Returns [{ x, row: 'below'|'above'|'below2'|'above2', flip }].
export function placeLegendRows(starts, width, widths, { dot = 14, pad = 12 } = {}) {
  const ROWS = ['below', 'above', 'below2', 'above2']
  const used = Object.fromEntries(ROWS.map((r) => [r, []]))
  const free = (row, a, b) => !used[row].some(([c, d]) => a < d + pad && b > c - pad)
  return starts.map((s, i) => {
    const L = Array.isArray(widths) ? widths[i] : widths
    const cands = []
    if (s + L <= width) cands.push([s, s + L, false])
    if (s + dot - L >= 0) cands.push([s + dot - L, s + dot, true])
    if (!cands.length) cands.push([s, s + L, false])
    for (const row of ROWS) {
      const c = cands.find(([a, b]) => free(row, a, b))
      if (c) { used[row].push([c[0], c[1]]); return { x: s, row, flip: c[2] } }
    }
    used.below2.push([s, s + L])
    return { x: s, row: 'below2', flip: false }
  })
}
