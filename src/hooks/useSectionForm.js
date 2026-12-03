import { useCallback, useEffect, useRef, useState } from 'react'
import { collection, getDocs } from 'firebase/firestore'
import { db } from '../lib/firebase.js'
import { useCurrent, saveSection } from './useCurrent.js'
import { isStale } from '../lib/concurrency.js'
import { commitWithCleanup, discardUploads } from '../lib/imageOps.js'
import { safeDeleteImage } from '../lib/images.js'
import { cloneDraft } from '../lib/cloneDraft.js'
import { useRegisterDirty } from '../components/forms/DirtyContext.jsx'

const clone = cloneDraft
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)

async function loadSnapshots() {
  const s = await getDocs(collection(db, 'snapshots'))
  return s.docs.map((d) => ({ id: d.id, ...d.data() }))
}

// Draft state for one `current/<section>` document.
//   draft        deep-cloned, editable copy
//   update(fn)   fn mutates a clone of the draft
//   dirty/busy/saved/error/stale
//   save(prepare?)  writes with expectedUpdatedAt; on a 'stale' error sets `stale` (nothing written)
//   reset()      discard edits (and files uploaded during this edit)
//   reload()     discard edits and re-read the live section (use after a stale warning)
//   meta         {updatedAt, updatedBy} of the LIVE doc
export function useSectionForm(section, makeDefault = (d) => d) {
  const { data, loading, meta } = useCurrent()
  const [draft, setDraft] = useState(null)
  const [base, setBase] = useState(null)
  const [baseAt, setBaseAt] = useState(null)
  const [busy, setBusy] = useState(false)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState(null)
  const [staleHit, setStaleHit] = useState(false)
  const latest = useRef({})
  latest.current = { data, meta, makeDefault }

  const load = useCallback(() => {
    const { data: d, meta: m, makeDefault: mk } = latest.current
    const { updatedAt, updatedBy, ...rest } = d[section] || {} // eslint-disable-line no-unused-vars
    const initial = clone(mk(clone(rest)))
    setBase(clone(initial)); setDraft(initial); setBaseAt(m[section]?.updatedAt ?? null)
    setSaved(false); setError(null); setStaleHit(false)
  }, [section])

  useEffect(() => { if (!loading && draft == null) load() }, [loading, draft, load])

  const dirty = draft != null && !same(draft, base)
  useEffect(() => {
    if (!dirty) return undefined
    const on = (e) => { e.preventDefault(); e.returnValue = '' }
    window.addEventListener('beforeunload', on)
    return () => window.removeEventListener('beforeunload', on)
  }, [dirty])

  const liveAt = meta[section]?.updatedAt ?? null
  const stale = staleHit || (draft != null && !busy && isStale(baseAt, liveAt))

  const deleteRef = useRef(null)
  const live = useRef({})
  live.current = { base, draft, dirty }
  const discarded = useRef(false)
  const discardAll = async () => {
    if (discarded.current) return
    discarded.current = true
    const { base: b, draft: d } = live.current
    if (d != null) await discardUploads({ base: b, draft: d, deleteFn: (p) => deleteRef.current(p) })
  }
  useRegisterDirty(dirty, discardAll)
  // Safety net: unmounted while dirty -> remove files uploaded in this unsaved draft.
  useEffect(() => () => { if (live.current.dirty) discardAll() }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const update = (fn) => { setSaved(false); setDraft((d) => { const n = clone(d); fn(n); return n }) }

  const deleteFn = async (path) => {
    let snaps
    try { snaps = await loadSnapshots() } catch { return false } // cannot prove it is unreferenced: keep the file
    return safeDeleteImage(path, snaps)
  }

  deleteRef.current = deleteFn

  const save = async (prepare = (d) => d) => {
    setBusy(true); setError(null); setSaved(false)
    try {
      const value = prepare(clone(draft))
      const { saved: res } = await commitWithCleanup({
        base, draft: value,
        save: () => saveSection(section, value, { expectedUpdatedAt: baseAt }),
        deleteFn,
      })
      setBase(clone(value)); setDraft(clone(value)); setBaseAt(res?.updatedAt ?? null); setSaved(true)
    } catch (e) {
      if (e?.code === 'stale') setStaleHit(true)
      else setError(e?.message || 'บันทึกไม่สำเร็จ')
    } finally {
      setBusy(false)
    }
  }

  const reset = async () => {
    await discardUploads({ base, draft, deleteFn })
    setDraft(clone(base)); setSaved(false); setError(null)
  }
  const reload = async () => {
    await discardUploads({ base, draft, deleteFn })
    load()
  }

  return { ready: draft != null, draft, update, dirty, busy, saved, error, stale, save, reset, reload, meta: meta[section] }
}
