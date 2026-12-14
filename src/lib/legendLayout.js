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

// placeLegendRows: THE legend standard (web and PPTX). Every dot sits at its segment start x, never moved, and the text
// always runs to the RIGHT of the dot (the same direction for every item). Text may pass the bar end by up to `overhang`
// (the card padding). Candidate order per item: below the bar, above the bar (both text-right), and only when neither is
// free the text is flipped to the left of the dot (below, then above), then the extra rows 'below2' / 'above2'.
// Returns [{ x, row: 'below'|'above'|'below2'|'above2', flip }].
export function placeLegendRows(starts, width, widths, { dot = 14, pad = 12, overhang = 0 } = {}) {
  const used = { below: [], above: [], below2: [], above2: [] }
  const free = (row, a, b) => !used[row].some(([c, d]) => a < d + pad && b > c - pad)
  return starts.map((s, i) => {
    const L = Array.isArray(widths) ? widths[i] : widths
    const right = s + L <= width + overhang ? [s, s + L, false] : null
    const left = s + dot - L >= 0 ? [s + dot - L, s + dot, true] : null
    const order = [['below', right], ['above', right], ['below', left], ['above', left], ['below2', right], ['above2', right], ['below2', left], ['above2', left]]
    for (const [row, c] of order) {
      if (c && free(row, c[0], c[1])) { used[row].push([c[0], c[1]]); return { x: s, row, flip: c[2] } }
    }
    used.below2.push([s, s + L])
    return { x: s, row: 'below2', flip: false }
  })
}
