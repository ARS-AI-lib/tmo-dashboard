import { useEffect, useState } from 'react'
import { collection, doc, getDoc, onSnapshot, runTransaction, serverTimestamp, setDoc } from 'firebase/firestore'
import { auth, db } from '../lib/firebase.js'

import { SECTIONS, assertSection } from '../lib/sections.js'
import { isStale, staleError } from '../lib/concurrency.js'

export { SECTIONS }

const toDate = (v) => (v?.toDate ? v.toDate() : v instanceof Date ? v : null)

// Returns { data, loading, meta }.
//   data[section]  : the section document (as before; includes updatedAt/updatedBy fields)
//   meta[section]  : { updatedAt: Date|null, updatedBy: string|null } read by forms for the
//                    optimistic-concurrency guard (pass meta[section].updatedAt as expectedUpdatedAt).
export function useCurrent() {
  const [state, setState] = useState({ data: {}, loading: true, meta: {} })
  useEffect(() => {
    const unsub = onSnapshot(
      collection(db, 'current'),
      (snap) => {
        const data = Object.fromEntries(SECTIONS.map((s) => [s, null]))
        const meta = Object.fromEntries(SECTIONS.map((s) => [s, { updatedAt: null, updatedBy: null }]))
        snap.forEach((d) => {
          const v = d.data()
          data[d.id] = v
          meta[d.id] = { updatedAt: toDate(v.updatedAt), updatedBy: v.updatedBy ?? null }
        })
        setState({ data, loading: false, meta })
      },
      (e) => { console.error('current read failed', e); setState((s) => ({ ...s, loading: false })) },
    )
    return unsub
  }, [])
  return state
}

const strip = (v) => JSON.parse(JSON.stringify(v ?? {})) // drops undefined

// opts.expectedUpdatedAt (Date|null): updatedAt of the section as the caller loaded it.
// When the option is present (even null) the write runs in a transaction and throws an Error with
// code 'stale' if the stored doc changed since. Omit opts for an unconditional write (import page).
// Resolves to { updatedAt: Date|null } (the new server timestamp).
export async function saveSection(section, value, opts) {
  assertSection(section)
  const email = auth.currentUser?.email
  if (!email) throw new Error('Not signed in')
  const ref = doc(db, 'current', section)
  const payload = { ...strip(value), updatedAt: serverTimestamp(), updatedBy: email }
  if (opts && 'expectedUpdatedAt' in opts) {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref)
      if (snap.exists() && isStale(opts.expectedUpdatedAt, snap.data().updatedAt)) throw staleError()
      if (!snap.exists() && opts.expectedUpdatedAt) throw staleError()
      tx.set(ref, payload)
    })
  } else {
    await setDoc(ref, payload)
  }
  const after = await getDoc(ref)
  return { updatedAt: toDate(after.data()?.updatedAt) }
}
