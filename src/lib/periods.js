// Period helpers. Timezone Asia/Bangkok = UTC+7 fixed (no DST).
const OFF = 7 * 3600 * 1000
const DAY = 86400000
const MONTHS = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.']

const toDate = (t) => (t?.toDate ? t.toDate() : t)
// Bangkok midnight of calendar date (Y, M0, D) as a Date
const bkkMidnight = (y, m, d) => new Date(Date.UTC(y, m, d) - OFF)

export function periodRange(kind, anchor) {
  const s = new Date(toDate(anchor).getTime() + OFF) // shifted: read with UTC getters
  const y = s.getUTCFullYear()
  const m = s.getUTCMonth()
  const d = s.getUTCDate()
  let start, next, label, key
  if (kind === 'week') {
    const dow = (s.getUTCDay() + 6) % 7 // Mon=0
    const mon = Date.UTC(y, m, d - dow)
    const thu = new Date(mon + 3 * DAY)
    const wy = thu.getUTCFullYear()
    const wn = Math.floor((thu.getTime() - Date.UTC(wy, 0, 1)) / (7 * DAY)) + 1
    start = new Date(mon - OFF)
    next = new Date(mon + 7 * DAY - OFF)
    label = `W${wn} ${wy}`
    key = `${wy}-W${String(wn).padStart(2, '0')}`
  } else if (kind === 'month') {
    start = bkkMidnight(y, m, 1)
    next = bkkMidnight(y, m + 1, 1)
    label = `${MONTHS[m]} ${y}`
    key = `${y}-${String(m + 1).padStart(2, '0')}`
  } else if (kind === 'quarter') {
    const q = Math.floor(m / 3)
    start = bkkMidnight(y, q * 3, 1)
    next = bkkMidnight(y, q * 3 + 3, 1)
    label = `Q${q + 1} ${y}`
    key = `${y}-Q${q + 1}`
  } else if (kind === 'year') {
    start = bkkMidnight(y, 0, 1)
    next = bkkMidnight(y + 1, 0, 1)
    label = String(y)
    key = String(y)
  } else {
    throw new Error(`unknown period kind: ${kind}`)
  }
  return { start, end: new Date(next.getTime() - 1), label, key }
}

export function listPeriods(kind, snapshots) {
  const seen = new Map()
  for (const sn of snapshots || []) {
    const t = toDate(sn?.takenAt)
    if (!t) continue
    const { key, label, start, end } = periodRange(kind, t)
    if (!seen.has(key)) seen.set(key, { key, label, start, end })
  }
  return [...seen.values()].sort((a, b) => b.start - a.start)
}

export function pickSnapshot(snapshots, { start, end }) {
  let best = null
  let bestT = -Infinity
  for (const sn of snapshots || []) {
    const t = toDate(sn?.takenAt)?.getTime()
    if (t == null || t < start.getTime() || t > end.getTime()) continue
    if (t > bestT) { best = sn; bestT = t }
  }
  return best
}
