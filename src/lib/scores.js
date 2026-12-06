export function adoptionPct(using, committed) {
  if (!committed) return null
  // Using > Committed is allowed (a team may use skills it did not commit); display caps at 100%
  return Math.min(100, (using / committed) * 100)
}

export function parseScore(v, defaultMax = 4) {
  if (v == null) return null
  let score, max
  if (typeof v === 'number') {
    score = v
  } else {
    const m = String(v).trim().match(/^(\d+(?:\.\d+)?)\s*(?:\/\s*(\d+(?:\.\d+)?))?$/)
    if (!m) return null
    score = parseFloat(m[1])
    if (m[2] != null) max = parseFloat(m[2])
  }
  if (!Number.isFinite(score)) return null
  if (max == null) max = score > defaultMax ? 5 : defaultMax
  if (!max) return null
  return { score, max }
}

export function avgNormalized(items) {
  const valid = (items || []).filter((i) => i && Number.isFinite(i.score) && i.max > 0)
  if (!valid.length) return null
  const mean = valid.reduce((a, i) => a + (i.score / i.max) * 4, 0) / valid.length
  return Math.round(mean * 100) / 100
}

export function satisfactionLevel({ score, max }) {
  const r = score / max
  return r >= 0.9 ? 'good' : r >= 0.8 ? 'ok' : 'warn'
}

export function heatBin(pct) {
  if (pct == null) return 'na'
  if (pct <= 0) return 'b0'
  if (pct < 34) return 'b1'
  if (pct < 67) return 'b2'
  if (pct < 100) return 'b3'
  return 'b4'
}
