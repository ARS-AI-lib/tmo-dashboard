// Pure validators for the manage forms. Each returns an error map plus hasError.
import { safeHttpUrl } from './safeUrl.js'
import { WOLFY_STATUS, PROVIDERS } from '../import/sheets.js'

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
  const e = { stages: [] }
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
    if (!se.using && !se.committed && !isNil(r.using) && !isNil(r.committed) && r.using > r.committed) se.using = 'Using มากกว่า Committed'
    e.stages[i] = se
  })
  e.hasError = Object.keys(e).some((k) => k !== 'stages' && k !== 'hasError') || e.stages.some((x) => Object.keys(x).length > 0)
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

export function validateDownloads(d) {
  const items = d?.items || []
  const dups = dupFlags(items.map((i) => i.name))
  const rows = items.map((it, i) => {
    const r = {}
    if (!norm(it.name)) r.name = 'ต้องระบุชื่อ'
    else if (dups[i]) r.name = 'ชื่อซ้ำ'
    if (!isCount(it.count)) r.count = COUNT_MSG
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
