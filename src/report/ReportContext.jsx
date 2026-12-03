import { createContext, useContext, useMemo, useState } from 'react'
import { useCurrent } from '../hooks/useCurrent.js'
import { useSnapshots } from '../hooks/useSnapshots.js'
import { useAiSdlc } from '../hooks/useAiSdlc.js'
import { roleAtLeast } from '../lib/auth.js'
import { listPeriods } from '../lib/periods.js'
import { resolveReport } from './resolveReport.js'

const Ctx = createContext(null)

export function ReportProvider({ role, children }) {
  const [state, setState] = useState({ mode: 'live', periodKey: null, compareKey: null })
  const { data: current, loading: cl } = useCurrent()
  const { data: aiSdlc, loading: al, error: aiSdlcError } = useAiSdlc()
  const snapshots = useSnapshots()
  // Effective state: a non-live mode always has a valid period (latest by default); a stale compare key is dropped.
  const eff = useMemo(() => {
    const periods = state.mode === 'live' ? [] : listPeriods(state.mode, snapshots)
    const periodKey = state.mode === 'live' ? null : (periods.some((p) => p.key === state.periodKey) ? state.periodKey : periods[0]?.key ?? null)
    const compareKey = snapshots.some((s) => s.id === state.compareKey) ? state.compareKey : null
    return { mode: state.mode, periodKey, compareKey }
  }, [state, snapshots])
  const resolved = useMemo(() => resolveReport(eff, current, aiSdlc, snapshots), [eff, current, aiSdlc, snapshots])
  const value = useMemo(() => ({
    state: eff,
    setMode: (mode) => setState((s) => ({ ...s, mode, periodKey: null })),
    setPeriodKey: (periodKey) => setState((s) => ({ ...s, periodKey })),
    setCompareKey: (compareKey) => setState((s) => ({ ...s, compareKey })),
    ...resolved,
    current, aiSdlc, aiSdlcError, snapshots,
    loading: cl || al,
    canEdit: roleAtLeast(role, 'editor') && !resolved.isSnapshot,
    role,
  }), [eff, resolved, current, aiSdlc, aiSdlcError, snapshots, cl, al, role])
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useReport() {
  const v = useContext(Ctx)
  if (!v) throw new Error('useReport must be used inside ReportProvider')
  return v
}
