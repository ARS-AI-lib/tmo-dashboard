import { initializeApp } from 'firebase-admin/app'
import { getFirestore } from 'firebase-admin/firestore'
import { setGlobalOptions } from 'firebase-functions/v2'
import { onCall, HttpsError } from 'firebase-functions/v2/https'
import { onSchedule } from 'firebase-functions/v2/scheduler'
import { requireRole } from './lib/guard.js'
import { computeAiSdlc, createSnapshot, isoWeekLabel } from './lib/snapshot.js'
import { captureTechCoach } from './lib/capture.js'

setGlobalOptions({ region: 'asia-southeast1', maxInstances: 5 })

const app = initializeApp()
const db = getFirestore(app, 'tmo-dashboard')
// Read-only source of the AI-SDLC numbers; this codebase never writes to it.
const aiDb = getFirestore(app, process.env.AI_DB_ID || 'ai-agent-lib')

export const tmoAiSdlcSummary = onCall(async (request) => {
  await requireRole(request, 'viewer', db)
  return computeAiSdlc(aiDb)
})

export const tmoTakeSnapshot = onCall(async (request) => {
  const { email } = await requireRole(request, 'editor', db)
  const raw = request.data?.label
  const label = raw === undefined || raw === null ? 'Manual' : raw
  if (typeof label !== 'string') throw new HttpsError('invalid-argument', 'label must be a string.')
  const trimmed = label.trim()
  if (trimmed.length < 1 || trimmed.length > 80) throw new HttpsError('invalid-argument', 'label must be 1..80 characters.')
  const id = await createSnapshot({ db, aiDb, meta: { takenBy: email, label: trimmed, kind: 'manual' } })
  return { id }
})

export const tmoWeeklySnapshot = onSchedule({ schedule: '0 18 * * 5', timeZone: 'Asia/Bangkok' }, async () => {
  await createSnapshot({ db, aiDb, meta: { takenBy: 'system', label: `Auto ${isoWeekLabel(new Date())}`, kind: 'auto' } })
})

// Screenshots of the external Tech coach learning plan for the PPTX (content only). Heavy: headless Chromium.
export const tmoCaptureTechCoach = onCall({ memory: '2GiB', timeoutSeconds: 120, maxInstances: 2 }, async (request) => {
  await requireRole(request, 'viewer', db)
  const chromium = (await import('@sparticuz/chromium')).default
  const puppeteer = (await import('puppeteer-core')).default
  const launch = async () => puppeteer.launch({ args: chromium.args, executablePath: await chromium.executablePath(), headless: true, defaultViewport: null })
  try {
    return await captureTechCoach(launch)
  } catch (e) {
    throw new HttpsError('unavailable', `capture failed: ${e?.message || e}`)
  }
})
