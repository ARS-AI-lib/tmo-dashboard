import { useEffect, useState } from 'react'
import { collection, doc, onSnapshot, serverTimestamp, setDoc } from 'firebase/firestore'
import { auth, db } from '../lib/firebase.js'

export const SECTIONS = ['pilot', 'training', 'wolfy', 'tmoRoadmap', 'certificates', 'downloads']

export function useCurrent() {
  const [state, setState] = useState({ data: {}, loading: true })
  useEffect(() => {
    const unsub = onSnapshot(
      collection(db, 'current'),
      (snap) => {
        const data = Object.fromEntries(SECTIONS.map((s) => [s, null]))
        snap.forEach((d) => { data[d.id] = d.data() })
        setState({ data, loading: false })
      },
      (e) => { console.error('current read failed', e); setState((s) => ({ ...s, loading: false })) },
    )
    return unsub
  }, [])
  return state
}

const strip = (v) => JSON.parse(JSON.stringify(v ?? {})) // drops undefined

export function saveSection(section, value) {
  return setDoc(doc(db, 'current', section), {
    ...strip(value),
    updatedAt: serverTimestamp(),
    updatedBy: auth.currentUser.email,
  })
}
