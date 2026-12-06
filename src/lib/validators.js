// Pure validators for the manage forms. Each returns an error map plus hasError.
import { safeHttpUrl } from './safeUrl.js'
import { WOLFY_STATUS, PROVIDERS } from '../import/sheets.js'
import { generateSchedule } from './schedule.js'
import { ROLES, isAllowedEmail } from './auth.js'

export const CERT_PROVIDERS = [...PROVIDERS, 'Other']

// '' -> null (never 0); invalid text -> NaN so validators can flag it.
export function parseIntOrNull(s) {
  if (s == null || String(s).trim() === '') return null
  const n = Number(s)
  return Number.isInteger(n) ? n : NaN
}
export function parseNumOrNull(s) {
  if (s == null || String(s).trim() === '') return null
  return Number(s)
}

const isNil = (v) => v == null
const isCount = (v) => Number.isInteger(v) && v >= 0
const norm = (s) => String(s ?? '').trim().toLowerCase()
const COUNT_MSG = 'ต้องเป็นจำนวนเต็มตั้งแต่ 0'

export function isIsoDate(s) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || ''))
  if (!m) return false
  const [y, mo, d] = [+m[1], +m[2], +m[3]]
  const t = new Date(Date.UTC(y, mo - 1, d))
  return t.getUTCFullYear() === y && t.getUTCMonth() === mo - 1 && t.getUTCDate() === d
}

function dupFlags(names) {
  const seen = new Map()
  return names.map((n, i) => {
    const k = norm(n)
    if (!k) return false
    if (seen.has(k)) return true
    seen.set(k, i)
    return false
  })
}

export function validatePilotTeam(team, allTeams = []) {
  const e = { stages: [], stageWarnings: [] }
  const name = norm(team.name)
  if (!name) e.name = 'ต้องระบุชื่อทีม'
  else if (allTeams.some((t) => t.id !== team.id && norm(t.name) === name)) e.name = 'ชื่อทีมซ้ำ'

  const a = team.actualAdoption
  if (a && !(isNil(a.used) && isNil(a.total))) {
    if (isNil(a.used) || isNil(a.total)) e.adoption = 'กรอกให้ครบทั้งสองช่อง'
    else if (!isCount(a.used) || !isCount(a.total)) e.adoption = COUNT_MSG
    else if (a.used > a.total) e.adoption = 'Used ต้องไม่มากกว่า Total'
  }
  const p = team.packageAdoptionPct
  if (!isNil(p) && !(Number.isFinite(p) && p >= 0 && p <= 100)) e.pkg = 'ต้องอยู่ระหว่าง 0 ถึง 100'

  const s = team.satisfaction
  if (s) {
    if (!(s.max === 4 || s.max === 5)) e.max = 'Max ต้องเป็น 4 หรือ 5'
    if (!isNil(s.score)) {
      const top = s.max === 5 ? 5 : 4
      if (!Number.isFinite(s.score) || s.score < 0 || s.score > top) e.score = `คะแนนต้องอยู่ระหว่าง 0 ถึง ${top}`
    }
  }

  ;(team.stages || []).forEach((r, i) => {
    const se = {}
    for (const k of ['totalSkills', 'committed', 'using']) {
      if (!isNil(r[k]) && !isCount(r[k])) se[k] = COUNT_MSG
    }
    // allowed (team uses skills it did not commit): warn only, saving stays possible
    const sw = {}
    if (!se.using && !se.committed && !isNil(r.using) && !isNil(r.committed) && r.using > r.committed) sw.using = 'Using มากกว่า Committed (บันทึกได้ adoption แสดงสูงสุด 100%)'
    e.stages[i] = se
    e.stageWarnings[i] = sw
  })
  e.hasError = Object.keys(e).some((k) => !['stages', 'stageWarnings', 'hasError'].includes(k)) || e.stages.some((x) => Object.keys(x).length > 0)
  return e
}

export function validateWolfy(w) {
  const feats = w?.features || []
  const dups = dupFlags(feats.map((f) => f.name))
  const rows = feats.map((f, i) => {
    const r = {}
    if (!norm(f.name)) r.name = 'ต้องระบุชื่อ feature'
    else if (dups[i]) r.name = 'ชื่อ feature ซ้ำ'
    if (!WOLFY_STATUS.includes(f.status)) r.status = 'สถานะไม่ถูกต้อง'
    return r
  })
  return { features: rows, hasError: rows.some((r) => Object.keys(r).length > 0) }
}

export const AREA_MAX = 60

export function validateDownloads(d) {
  const items = d?.items || []
  const dups = dupFlags(items.map((i) => i.name))
  const rows = items.map((it, i) => {
    const r = {}
    if (!norm(it.name)) r.name = 'ต้องระบุชื่อ'
    else if (dups[i]) r.name = 'ชื่อซ้ำ'
    if (!isCount(it.count)) r.count = COUNT_MSG
    if (it.area != null && typeof it.area !== 'string') r.area = 'Area ต้องเป็นข้อความ'
    else if ((it.area || '').trim().length > AREA_MAX) r.area = `Area ยาวได้ไม่เกิน ${AREA_MAX} ตัวอักษร`
    return r
  })
  return { items: rows, hasError: rows.some((r) => Object.keys(r).length > 0) }
}

export function validateCerts(c) {
  const types = c?.types || []
  const holders = c?.holders || []
  const tdups = dupFlags(types.map((t) => t.name))
  const typeRows = types.map((t, i) => {
    const r = {}
    if (!norm(t.name)) r.name = 'ต้องระบุชื่อประเภท'
    else if (tdups[i]) r.name = 'ชื่อประเภทซ้ำ'
    return r
  })
  const typeIds = new Set(types.map((t) => t.id))
  const seen = new Set()
  const holderRows = holders.map((h) => {
    const r = {}
    if (!norm(h.holder)) r.holder = 'ต้องระบุชื่อผู้ได้รับ'
    if (!typeIds.has(h.typeId)) r.typeId = 'ต้องเลือกประเภท'
    if (!r.holder && !r.typeId) {
      const k = `${h.typeId}|${norm(h.holder)}`
      if (seen.has(k)) r.holder = 'ผู้ได้รับซ้ำในประเภทนี้'
      seen.add(k)
    }
    if (h.date && !isIsoDate(h.date)) r.date = 'รูปแบบวันที่ต้องเป็น yyyy-mm-dd'
    if (h.credentialUrl && !safeHttpUrl(h.credentialUrl)) r.credentialUrl = 'ต้องเป็นลิงก์ที่ขึ้นต้นด้วย http:// หรือ https://'
    return r
  })
  const any = (rows) => rows.some((r) => Object.keys(r).length > 0)
  return { types: typeRows, holders: holderRows, hasError: any(typeRows) || any(holderRows) }
}

export function canRemoveType(typeId, holders) {
  const count = (holders || []).filter((h) => h.typeId === typeId).length
  return { ok: count === 0, count }
}

// ---------------- Training / schedule ----------------
const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k)
const nonEmpty = (o) => Object.keys(o).length > 0
export const BATCH_STATUS = ['Scheduled', 'Done', 'Cancelled']
export const HOLIDAY_TYPES = ['Holiday', 'NoClass']

export const legacyTargetLearnersText = (v) => (typeof v === 'string' && v.trim() !== '' ? v : '')
// Only called on user input: number/null/NaN replaces any legacy text.
export const setTargetLearners = (program, input) => ({ ...program, targetLearners: input === undefined ? null : input })

// Fill every field the forms and generator expect; legacy free-text targetLearners -> number|null.
export function normalizeTraining(t) {
  const programs = (t?.programs || []).map((p, i) => ({
    ...p,
    order: p.order ?? i,
    scoreMax: p.scoreMax ?? 4,
    targetLearners: p.targetLearners ?? null, // legacy free text is kept untouched until the user edits the field
    cover: p.cover || null,
    sessions: p.sessions || [],
    journey: p.journey || [],
    schedule: { rule: p.schedule?.rule || null, holidays: p.schedule?.holidays || [], overrides: p.schedule?.overrides || {} },
  }))
  return { ...t, programs, globalHolidays: t?.globalHolidays || [] }
}

// Sort by stepNo (stable) then renumber 1..n.
export function renumberJourney(journey) {
  return [...(journey || [])]
    .map((j, i) => [j, i])
    .sort((a, b) => ((a[0].stepNo ?? 0) - (b[0].stepNo ?? 0)) || (a[1] - b[1]))
    .map(([j], i) => ({ ...j, stepNo: i + 1 }))
}

export function validateProgram(p, all = []) {
  const e = { sessions: [], journey: [] }
  const name = norm(p.name)
  if (!name) e.name = 'ต้องระบุชื่อ program'
  else if (all.some((x) => x.id !== p.id && norm(x.name) === name)) e.name = 'ชื่อ program ซ้ำ'
  if (!(p.scoreMax === 4 || p.scoreMax === 5)) e.scoreMax = 'คะแนนเต็มต้องเป็น 4 หรือ 5'
  if (!legacyTargetLearnersText(p.targetLearners) && !isNil(p.targetLearners) && !isCount(p.targetLearners)) e.targetLearners = COUNT_MSG
  const top = p.scoreMax === 5 ? 5 : 4

  ;(p.sessions || []).forEach((s, i) => {
    const r = {}
    if (s.date && !isIsoDate(s.date)) r.date = 'ต้องเป็นวันที่จริง รูปแบบ yyyy-mm-dd'
    if (!isNil(s.attendees) && !isCount(s.attendees)) r.attendees = COUNT_MSG
    if (!isNil(s.respondents) && !isCount(s.respondents)) r.respondents = COUNT_MSG
    if (!r.attendees && !r.respondents && !isNil(s.attendees) && !isNil(s.respondents) && s.respondents > s.attendees) r.respondents = 'Respondents มากกว่า Attendees'
    if (!isNil(s.score) && !(Number.isFinite(s.score) && s.score >= 0 && s.score <= top)) r.score = `คะแนนต้องอยู่ระหว่าง 0 ถึง ${top}`
    e.sessions[i] = r
  })

  const seen = new Set()
  ;(p.journey || []).forEach((j, i) => {
    const r = {}
    if (!(Number.isInteger(j.stepNo) && j.stepNo > 0)) r.stepNo = 'ลำดับขั้นต้องเป็นจำนวนเต็มตั้งแต่ 1'
    else if (seen.has(j.stepNo)) r.stepNo = 'ลำดับขั้นซ้ำ'
    else seen.add(j.stepNo)
    if (!norm(j.title)) r.title = 'ต้องระบุชื่อขั้น'
    e.journey[i] = r
  })
  e.hasError = ['name', 'scoreMax', 'targetLearners'].some((k) => e[k]) || e.sessions.some(nonEmpty) || e.journey.some(nonEmpty)
  return e
}

export function validateTraining(t) {
  const programs = t?.programs || []
  const rows = programs.map((p) => validateProgram(p, programs))
  const gh = validateHolidays(t?.globalHolidays || [])
  return { programs: rows, globalHolidays: gh, hasError: rows.some((r) => r.hasError) || gh.hasError }
}

// rows[i] = {date?, type?, warn?}. Duplicate dates only warn. `other` = the list this one overlaps with.
export function validateHolidays(list, other = null) {
  const seen = new Set()
  const otherDates = new Set((other || []).map((h) => h.date))
  const rows = (list || []).map((h) => {
    const r = {}
    if (!isIsoDate(h.date)) r.date = 'ต้องเป็นวันที่จริง รูปแบบ yyyy-mm-dd'
    if (!HOLIDAY_TYPES.includes(h.type)) r.type = 'ประเภทไม่ถูกต้อง'
    if (!r.date) {
      if (seen.has(h.date)) r.warn = 'วันที่ซ้ำ'
      else if (otherDates.has(h.date)) r.warn = 'ซ้ำกับวันหยุดรวมของทุก program'
      seen.add(h.date)
    }
    return r
  })
  return { rows, hasError: rows.some((r) => r.date || r.type) }
}

// Override codes that the current rule does not generate (e.g. after totalBatches shrank).
export function orphanOverrides(schedule, globalHolidays) {
  const codes = new Set(generateSchedule({ ...schedule, overrides: {} }, globalHolidays).batches.map((b) => b.code))
  return Object.keys(schedule?.overrides || {}).filter((c) => !codes.has(c))
}

const posInt = (v) => Number.isInteger(v) && v >= 1

export function validateSchedule(schedule, globalHolidays = []) {
  const sch = schedule || {}
  const rule = {}
  const R = sch.rule
  if (R) {
    if (!isIsoDate(R.startDate)) rule.startDate = 'ต้องเป็นวันที่จริง รูปแบบ yyyy-mm-dd'
    if (!isIsoDate(R.endDate)) rule.endDate = 'ต้องเป็นวันที่จริง รูปแบบ yyyy-mm-dd'
    else if (!rule.startDate && R.endDate < R.startDate) rule.endDate = 'วันสิ้นสุดต้องไม่อยู่ก่อนวันเริ่ม'
    const wd = R.weekdays
    if (!Array.isArray(wd) || wd.length === 0) rule.weekdays = 'เลือกอย่างน้อย 1 วัน'
    else if (!wd.every((d) => Number.isInteger(d) && d >= 1 && d <= 7)) rule.weekdays = 'วันในสัปดาห์ไม่ถูกต้อง'
    if (!posInt(R.batchesPerDay)) rule.batchesPerDay = 'ต้องเป็นจำนวนเต็มตั้งแต่ 1'
    if (!posInt(R.totalBatches)) rule.totalBatches = 'ต้องเป็นจำนวนเต็มตั้งแต่ 1'
    if (!isCount(R.seatsPerBatch)) rule.seatsPerBatch = COUNT_MSG
  }
  const holidays = validateHolidays(sch.holidays || [], globalHolidays)
  const overrides = {}
  for (const [code, o] of Object.entries(sch.overrides || {})) {
    const r = {}
    if (has(o, 'date') && o.date !== '' && !isIsoDate(o.date)) r.date = 'ต้องเป็นวันที่จริง รูปแบบ yyyy-mm-dd หรือเว้นว่าง'
    if (has(o, 'seats') && !isCount(o.seats)) r.seats = COUNT_MSG
    if (has(o, 'status') && !BATCH_STATUS.includes(o.status)) r.status = 'สถานะไม่ถูกต้อง'
    if (nonEmpty(r)) overrides[code] = r
  }
  const orphans = R && !nonEmpty(rule) ? orphanOverrides(sch, globalHolidays) : []
  return { rule, holidays, overrides, orphans, hasError: nonEmpty(rule) || holidays.hasError || nonEmpty(overrides) }
}

// ---------------- Admin ----------------
export function validateSnapshotLabel(label) {
  const t = typeof label === 'string' ? label.trim() : ''
  if (t.length < 1) return 'ต้องระบุชื่อรอบ'
  if (t.length > 80) return 'ชื่อรอบยาวเกิน 80 ตัวอักษร'
  return null
}

// users: [{email, role}]. newRole === null means delete. Returns {ok, reason?}.
export function canChangeUser({ users, targetEmail, newRole, actingEmail }) {
  const t = String(targetEmail || '').trim().toLowerCase()
  const me = String(actingEmail || '').trim().toLowerCase()
  if (newRole !== null && !ROLES.includes(newRole)) return { ok: false, reason: 'สิทธิ์ไม่ถูกต้อง' }
  const target = (users || []).find((u) => String(u.email).toLowerCase() === t)
  const current = target?.role
  const demoting = newRole === null || (current === 'admin' && newRole !== 'admin') || (current && ROLES.indexOf(newRole) < ROLES.indexOf(current))
  if (t === me && demoting) return { ok: false, reason: newRole === null ? 'ลบบัญชีของตัวเองไม่ได้' : 'ลดสิทธิ์ของตัวเองไม่ได้' }
  if (current === 'admin' && (newRole === null || newRole !== 'admin')) {
    const admins = (users || []).filter((u) => u.role === 'admin').length
    if (admins <= 1) return { ok: false, reason: 'ต้องมีผู้ดูแลระบบอย่างน้อย 1 คน' }
  }
  return { ok: true }
}

export function validateNewUser(email, users) {
  if (!Array.isArray(users)) return 'กำลังโหลดรายชื่อผู้ใช้ กรุณารอสักครู่'
  const e = String(email || '').trim().toLowerCase()
  if (!e) return 'ต้องระบุอีเมล'
  if (!/^[^\s@]+@[^\s@]+$/.test(e) || !isAllowedEmail(e)) return 'อีเมลต้องเป็นโดเมน arise.tech หรือ infinitaskt.com'
  if ((users || []).some((u) => String(u.email).toLowerCase() === e)) return 'มีผู้ใช้นี้อยู่แล้ว'
  return null
}
