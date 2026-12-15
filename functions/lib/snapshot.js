import { FieldValue } from 'firebase-admin/firestore'
import { summarizeAiSdlc, summarizeDownloads } from './aiSdlc.js'

const SECTIONS = ['pilot', 'training', 'wolfy', 'tmoRoadmap', 'certificates', 'downloads', 'contribution']

// ISO week label in Asia/Bangkok (UTC+7 fixed). Logic copied from
// ../src/lib/periods.js periodRange('week') (2026-12-03) — functions stay self-contained.
export function isoWeekLabel(anchor) {
  const OFF = 7 * 3600 * 1000, DAY = 86400000
  const s = new Date(anchor.getTime() + OFF)
  const dow = (s.getUTCDay() + 6) % 7
  const mon = Date.UTC(s.getUTCFullYear(), s.getUTCMonth(), s.getUTCDate() - dow)
  const thu = new Date(mon + 3 * DAY)
  const wy = thu.getUTCFullYear()
  const wn = Math.floor((thu.getTime() - Date.UTC(wy, 0, 1)) / (7 * DAY)) + 1
  return `W${wn} ${wy}`
}

const clone = (v) => (v === undefined || v === null ? null : JSON.parse(JSON.stringify(v)))

// Pure: never mutates or aliases inputs. currentDocs = { [section]: data }.
export function buildSnapshot(currentDocs, aiSdlc, meta) {
  const data = {}
  for (const k of SECTIONS) data[k] = clone(currentDocs?.[k])
  data.aiSdlc = clone(aiSdlc)
  return { takenBy: meta.takenBy, label: meta.label, kind: meta.kind, data }
}

// Reads agent-library (read-only) and computes the AI-SDLC summary.
export async function computeAiSdlc(aiDb) {
  const [ag, pr, st] = await Promise.all([
    aiDb.collection('agents').where('approvalStatus', '==', 'approved').get(),
    aiDb.collection('sdlcProcesses').get(),
    aiDb.collection('agentStats').get(),
  ])
  const agents = ag.docs.map((d) => ({ id: d.id, ...d.data() }))
  const stats = new Map(st.docs.map((d) => [d.id, d.data() || {}]))
  return {
    ...summarizeAiSdlc(agents, pr.docs.map((d) => ({ ...d.data(), id: d.data().id ?? d.id }))),
    asOf: new Date().toISOString(), // when this was read from AI Library (shown as the data stamp on the web and the PPTX)
    downloads: summarizeDownloads(agents, stats), // additive: older snapshots lack it, the web then uses current/downloads
  }
}

// Shared by tmoTakeSnapshot and tmoWeeklySnapshot. `now` injectable for tests.
export async function createSnapshot({ db, aiDb, meta, now = () => FieldValue.serverTimestamp() }) {
  const cur = await db.collection('current').get()
  const currentDocs = {}
  cur.docs.forEach((d) => { currentDocs[d.id] = d.data() })
  const aiSdlc = await computeAiSdlc(aiDb)
  const snap = buildSnapshot(currentDocs, aiSdlc, meta)
  const ref = await db.collection('snapshots').add({ takenAt: now(), ...snap })
  return ref.id
}
