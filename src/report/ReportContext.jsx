import { createContext, useContext, useMemo, useState } from 'react'
import { useCurrent } from '../hooks/useCurrent.js'
import { useSnapshots } from '../hooks/useSnapshots.js'
import { useAiSdlc } from '../hooks/useAiSdlc.js'
import { roleAtLeast } from '../lib/auth.js'
import { resolveReport } from './resolveReport.js'

const Ctx = createContext(null)

export function ReportProvider({ role, children }) {
  const [state, setState] = useState({ mode: 'live', periodKey: null, compareKey: null })
  const { data: current, loading: cl } = useCurrent()
  const { data: aiSdlc, loading: al } = useAiSdlc()
  const snapshots = useSnapshots()
  const resolved = useMemo(() => resolveReport(state, current, aiSdlc, snapshots), [state, current, aiSdlc, snapshots])
  const value = useMemo(() => ({
    state,
    setMode: (mode) => setState((s) => ({ ...s, mode, periodKey: null })),
    setPeriodKey: (periodKey) => setState((s) => ({ ...s, periodKey })),
    setCompareKey: (compareKey) => setState((s) => ({ ...s, compareKey })),
    ...resolved,
    current, aiSdlc, snapshots,
    loading: cl || al,
    canEdit: roleAtLeast(role, 'editor') && !resolved.isSnapshot,
    role,
  }), [state, resolved, current, aiSdlc, snapshots, cl, al, role])
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useReport() {
  const v = useContext(Ctx)
  if (!v) throw new Error('useReport must be used inside ReportProvider')
  return v
}
