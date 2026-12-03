import { useEffect, useState } from 'react'
import { collection, onSnapshot } from 'firebase/firestore'
import { db } from '../lib/firebase.js'

export function useSnapshots() {
  const [list, setList] = useState([])
  useEffect(() => onSnapshot(
    collection(db, 'snapshots'),
    (snap) => {
      const rows = snap.docs.map((d) => {
        const v = d.data()
        return { ...v, id: d.id, takenAt: v.takenAt?.toDate ? v.takenAt.toDate() : v.takenAt }
      })
      setList(rows.sort((a, b) => (b.takenAt?.getTime?.() ?? 0) - (a.takenAt?.getTime?.() ?? 0)))
    },
    (e) => console.error('snapshots read failed', e),
  ), [])
  return list
}
