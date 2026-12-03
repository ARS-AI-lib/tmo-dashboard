import { useEffect, useState } from 'react'
import { httpsCallable } from 'firebase/functions'
import { functions } from '../lib/firebase.js'

export function useAiSdlc() {
  const [state, setState] = useState({ data: null, loading: true, error: null })
  useEffect(() => {
    let alive = true
    httpsCallable(functions, 'tmoAiSdlcSummary')()
      .then((r) => alive && setState({ data: r.data, loading: false, error: null }))
      .catch((error) => alive && setState({ data: null, loading: false, error }))
    return () => { alive = false }
  }, [])
  return state
}
