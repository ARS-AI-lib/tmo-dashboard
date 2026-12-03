import { useEffect, useState } from 'react'
import { onAuthStateChanged, signOut } from 'firebase/auth'
import { doc, onSnapshot } from 'firebase/firestore'
import { auth, db } from '../lib/firebase.js'
import { isAllowedUser, ROLES } from '../lib/auth.js'

// role: 'viewer'|'editor'|'admin' | null (null = signed in but no access)
export function useAuthRole() {
  const [state, setState] = useState({ user: null, role: null, loading: true })

  useEffect(() => {
    let unsubDoc = null
    const unsubAuth = onAuthStateChanged(auth, (user) => {
      if (unsubDoc) { unsubDoc(); unsubDoc = null }
      if (!user) return setState({ user: null, role: null, loading: false })
      if (!isAllowedUser(user)) {
        signOut(auth)
        return setState({ user: null, role: null, loading: false })
      }
      setState((s) => ({ ...s, user, loading: true }))
      unsubDoc = onSnapshot(
        doc(db, 'users', user.email.toLowerCase()),
        (snap) => {
          const role = snap.exists() ? snap.data().role : null
          setState({ user, role: ROLES.includes(role) ? role : null, loading: false })
        },
        () => setState({ user, role: null, loading: false }),
      )
    })
    return () => { unsubAuth(); if (unsubDoc) unsubDoc() }
  }, [])

  return state
}
