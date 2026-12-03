import { useEffect, useState } from 'react'
import { onAuthStateChanged, signOut } from 'firebase/auth'
import { doc, onSnapshot } from 'firebase/firestore'
import { auth, db } from '../lib/firebase.js'
import { deniedReason, ROLES } from '../lib/auth.js'

// role: 'viewer'|'editor'|'admin' | null (null = signed in but no access)
export function useAuthRole() {
  const [state, setState] = useState({ user: null, role: null, loading: true, denied: null, error: null })

  useEffect(() => {
    let unsubDoc = null
    const unsubAuth = onAuthStateChanged(auth, (user) => {
      if (unsubDoc) { unsubDoc(); unsubDoc = null }
      if (!user) return setState((s) => ({ ...s, user: null, role: null, loading: false }))
      const denied = deniedReason(user)
      if (denied) {
        signOut(auth).catch((e) => console.error('signOut failed', e))
        return setState({ user: null, role: null, loading: false, denied, error: null })
      }
      setState({ user, role: null, loading: true, denied: null, error: null })
      unsubDoc = onSnapshot(
        doc(db, 'users', user.email.toLowerCase()),
        (snap) => {
          const role = snap.exists() ? snap.data().role : null
          setState({ user, role: ROLES.includes(role) ? role : null, loading: false, denied: null, error: null })
        },
        (error) => {
          // fail closed, but surface the cause
          console.error('users doc read failed', error)
          setState({ user, role: null, loading: false, denied: null, error })
        },
      )
    })
    return () => { unsubAuth(); if (unsubDoc) unsubDoc() }
  }, [])

  return state
}
