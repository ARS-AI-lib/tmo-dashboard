import { readFileSync } from 'node:fs'
import { describe, it, beforeAll, afterAll, beforeEach } from 'vitest'
import { createRequire } from 'node:module'

// load via CJS so rules-unit-testing and firebase/compat share one module instance
const require = createRequire(import.meta.url)
const { initializeTestEnvironment, assertSucceeds, assertFails } = require('@firebase/rules-unit-testing')
require('firebase/compat/app')
require('firebase/compat/firestore')
require('firebase/compat/storage')

const PROJECT = 'wolfy-481609'
let env
const hp = (v) => { const [host, port] = v.split(':'); return { host, port: Number(port) } }

const user = (email, verified = true) =>
  env.authenticatedContext('uid-' + email, { email, email_verified: verified })
const db = (c) => c.firestore()
const doc = (d, p) => d.doc(p)
const getDoc = (r) => r.get()
const setDoc = (r, v) => r.set(v)
const updateDoc = (r, v) => r.update(v)
const deleteDoc = (r) => r.delete()
const ref = (s, p) => s.ref(p)
const uploadBytes = (r, b, m) => r.put(b, m)

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: PROJECT,
    firestore: { rules: readFileSync('firestore.rules', 'utf8'), ...hp(process.env.FIRESTORE_EMULATOR_HOST) },
    storage: { rules: readFileSync('storage.rules', 'utf8'), ...hp(process.env.FIREBASE_STORAGE_EMULATOR_HOST) },
  })
})
afterAll(() => env.cleanup())

beforeEach(async () => {
  await env.clearFirestore()
  await env.clearStorage() // objects are write-once, so start each test from an empty bucket
  await env.withSecurityRulesDisabled(async (c) => {
    const d = c.firestore()
    await setDoc(doc(d, 'users/viewer@arise.tech'), { role: 'viewer' })
    await setDoc(doc(d, 'users/editor@arise.tech'), { role: 'editor' })
    await setDoc(doc(d, 'users/admin@arise.tech'), { role: 'admin' })
    await setDoc(doc(d, 'users/admin@krungthai.com'), { role: 'admin' })
    await setDoc(doc(d, 'current/pilot'), { x: 1 })
    await setDoc(doc(d, 'snapshots/s1'), { label: 'a', data: 1 })
  })
})

describe('firestore + storage rules', () => {
  it('denies signed-in user without users doc', async () => {
    const d = db(user('nobody@arise.tech'))
    await assertFails(getDoc(doc(d, 'current/pilot')))
  })

  it('viewer reads current but cannot write', async () => {
    const d = db(user('viewer@arise.tech'))
    await assertSucceeds(getDoc(doc(d, 'current/pilot')))
    await assertFails(setDoc(doc(d, 'current/pilot'), { x: 2 }))
  })

  it('editor writes current/pilot', async () => {
    const d = db(user('editor@arise.tech'))
    await assertSucceeds(setDoc(doc(d, 'current/pilot'), { x: 2 }))
  })

  it('client cannot create snapshot', async () => {
    await assertFails(setDoc(doc(db(user('admin@arise.tech')), 'snapshots/s2'), { label: 'b' }))
    await assertFails(setDoc(doc(db(user('editor@arise.tech')), 'snapshots/s3'), { label: 'b' }))
  })

  it('admin updates only snapshot label', async () => {
    const a = db(user('admin@arise.tech'))
    await assertSucceeds(updateDoc(doc(a, 'snapshots/s1'), { label: 'renamed' }))
    await assertFails(updateDoc(doc(a, 'snapshots/s1'), { data: 2 }))
    await assertFails(updateDoc(doc(db(user('editor@arise.tech')), 'snapshots/s1'), { label: 'z' }))
    await assertSucceeds(deleteDoc(doc(a, 'snapshots/s1')))
  })

  it('rejects krungthai.com and unverified email', async () => {
    await assertFails(getDoc(doc(db(user('admin@krungthai.com')), 'current/pilot')))
    await assertFails(getDoc(doc(db(user('admin@arise.tech', false)), 'current/pilot')))
  })

  it('storage rejects 11MB image and application/pdf', async () => {
    const s = user('editor@arise.tech').storage()
    const png = { contentType: 'image/png' }
    await assertSucceeds(uploadBytes(ref(s, 'a/ok.png'), new Uint8Array(1024), png))
    await assertFails(uploadBytes(ref(s, 'a/big.png'), new Uint8Array(11 * 1024 * 1024), png))
    await assertFails(uploadBytes(ref(s, 'a/x.pdf'), new Uint8Array(1024), { contentType: 'application/pdf' }))
    await assertFails(uploadBytes(ref(user('editor@krungthai.com').storage(), 'a/k.png'), new Uint8Array(10), png))
  })

  it('storage allows delete and read for allowed users only', async () => {
    const png = { contentType: 'image/png' }
    const ok = user('editor@arise.tech').storage()
    await assertSucceeds(uploadBytes(ref(ok, 'd/a.png'), new Uint8Array(10), png))
    await assertSucceeds(ref(ok, 'd/a.png').getMetadata())
    await assertFails(ref(user('x@krungthai.com').storage(), 'd/a.png').delete())
    await assertFails(ref(user('editor@arise.tech', false).storage(), 'd/a.png').delete())
    await assertFails(uploadBytes(ref(user('editor@arise.tech', false).storage(), 'd/u.png'), new Uint8Array(10), png))
    await assertSucceeds(ref(ok, 'd/a.png').delete())
  })

  it('storage objects are write-once: create ok, overwrite denied, read/delete ok', async () => {
    const png = { contentType: 'image/png' }
    const ok = user('editor@arise.tech').storage()
    const noRole = user('norole@arise.tech').storage()
    await assertSucceeds(uploadBytes(ref(ok, 'w/once.png'), new Uint8Array(10), png))
    await assertFails(uploadBytes(ref(ok, 'w/once.png'), new Uint8Array(20), png))
    await assertFails(uploadBytes(ref(noRole, 'w/once.png'), new Uint8Array(20), png))
    await assertFails(uploadBytes(ref(user('x@krungthai.com').storage(), 'w/once.png'), new Uint8Array(20), png))
    await assertSucceeds(ref(noRole, 'w/once.png').getMetadata())
    await assertSucceeds(ref(ok, 'w/once.png').delete())
    // after delete the path is free again
    await assertSucceeds(uploadBytes(ref(ok, 'w/once.png'), new Uint8Array(10), png))
  })
})
