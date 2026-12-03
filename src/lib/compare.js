export function diffNumber(cur, prev) {
  if (cur == null || prev == null) return null
  const delta = Math.round((cur - prev) * 100) / 100
  return { delta, dir: delta > 0 ? 'up' : delta < 0 ? 'down' : 'same' }
}

export function diffList(cur, prev, key = 'id') {
  const c = cur || []
  const p = prev || []
  const pk = new Set(p.map((i) => i[key]))
  const ck = new Set(c.map((i) => i[key]))
  return {
    added: new Set(c.filter((i) => !pk.has(i[key])).map((i) => i[key])),
    removed: p.filter((i) => !ck.has(i[key])),
  }
}
