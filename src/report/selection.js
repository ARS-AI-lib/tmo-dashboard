import { listPeriods } from '../lib/periods.js'

// Pure: normalises the raw report-bar state against the available snapshots.
export function effectiveSelection(state, snapshots = []) {
  const mode = state?.mode ?? 'live'
  const periods = mode === 'live' ? [] : listPeriods(mode, snapshots)
  const periodKey = mode === 'live' ? null : (periods.some((p) => p.key === state?.periodKey) ? state.periodKey : periods[0]?.key ?? null)
  const compareKey = snapshots.some((s) => s.id === state?.compareKey) ? state.compareKey : null
  return { mode, periodKey, compareKey, periods }
}
