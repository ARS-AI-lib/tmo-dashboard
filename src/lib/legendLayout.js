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

// alignLegend: place each label (fixed min width) at its segment start; push right on overlap,
// then pull back from the bar end so nothing is clipped. null = cannot fit (use a wrapped legend).
export function alignLegend(starts, width, labelW) {
  const n = starts.length
  if (n * labelW > width) return null
  const pos = []
  starts.forEach((s, i) => pos.push(i === 0 ? Math.max(0, s) : Math.max(s, pos[i - 1] + labelW)))
  let limit = width - labelW
  for (let i = n - 1; i >= 0; i--) {
    if (pos[i] > limit) pos[i] = limit
    limit = pos[i] - labelW
  }
  return pos
}
