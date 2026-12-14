import { useCallback, useEffect, useRef, useState } from 'react'
import { httpsCallable } from 'firebase/functions'
import { functions } from '../lib/firebase.js'

// AI-SDLC numbers are read straight from AI Library by the function, so they are refetched while the page is open:
// when the tab becomes visible again (if the data is older than MIN_AGE) and every REFRESH_MS while visible.
// Clients cannot listen to the AI Library database, so this is polling, not a live listener.
export const REFRESH_MS = 5 * 60 * 1000
export const MIN_AGE_MS = 60 * 1000

export function useAiSdlc() {
  const [state, setState] = useState({ data: null, loading: true, error: null })
  const last = useRef(0)
  const alive = useRef(true)

  const load = useCallback(() => {
    return httpsCallable(functions, 'tmoAiSdlcSummary')()
      .then((r) => { last.current = Date.now(); if (alive.current) setState({ data: r.data, loading: false, error: null }) })
      // a failed background refresh keeps showing the last good data
      .catch((error) => { if (alive.current) setState((s) => (s.data ? s : { data: null, loading: false, error })) })
  }, [])

  useEffect(() => {
    alive.current = true
    load()
    const visible = () => document.visibilityState === 'visible'
    const onVisible = () => { if (visible() && Date.now() - last.current >= MIN_AGE_MS) load() }
    const timer = setInterval(() => { if (visible()) load() }, REFRESH_MS)
    document.addEventListener('visibilitychange', onVisible)
    return () => { alive.current = false; clearInterval(timer); document.removeEventListener('visibilitychange', onVisible) }
  }, [load])

  return { ...state, refresh: load }
}
