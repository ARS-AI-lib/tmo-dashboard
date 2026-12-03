import { listPeriods, pickSnapshot } from '../lib/periods.js'


// compareKey = snapshot id or null. Period modes never fall back to live data.
export function resolveReport({ mode = 'live', periodKey = null, compareKey = null } = {}, current, aiSdlc, snapshots = []) {
  const cmp = compareKey ? snapshots.find((s) => s.id === compareKey) : null
  const prev = cmp?.data ?? null
  if (mode === 'live') {
    return { view: { ...(current || {}), aiSdlc }, prev, title: 'ล่าสุด', isSnapshot: false, snapshot: null }
  }
  const period = periodKey ? listPeriods(mode, snapshots).find((p) => p.key === periodKey) : null
  const label = period?.label ?? periodKey ?? ''
  const snap = period ? pickSnapshot(snapshots, period) : null
  if (!snap) return { view: null, prev, title: label, isSnapshot: true, snapshot: null }
  return { view: snap.data ?? null, prev, title: snap.label ? `${label} · ${snap.label}` : label, isSnapshot: true, snapshot: snap }
}

