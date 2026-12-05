import { safeHttpUrl } from '../lib/safeUrl.js'
// Pure Excel -> section data parser. See src/import/sheets.js for the sheet layout.
import * as XLSX from 'xlsx'
import { nanoid } from 'nanoid'
import { parseScore } from '../lib/scores.js'
import {
  SHEETS, SECTION_OF, LEGACY_SHEETS, NO_KNOWN_SHEET_MESSAGE, DEFAULT_STAGES, MATURITY, WOLFY_STATUS, HOLIDAY_TYPES, OVERRIDE_STATUS, WEEKDAY_NAMES,
} from './sheets.js'

const norm = (s) => String(s ?? '').trim().toLowerCase()
const show = (v) => (v == null || v === '' ? '-' : String(v))
const withoutMeta = ({ updatedAt, updatedBy, ...rest } = {}) => rest // eslint-disable-line no-unused-vars

export function levenshtein(a, b) {
  const m = a.length, n = b.length
  let prev = Array.from({ length: n + 1 }, (_, j) => j)
  for (let i = 1; i <= m; i++) {
    const cur = [i]
    for (let j = 1; j <= n; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
    }
    prev = cur
  }
  return prev[n]
}

// ---------- reading ----------
const isBlank = (v) => v == null || (typeof v === 'string' && v.trim() === '')

function readSheet(wb, def, errors) {
  const ws = wb.Sheets[def.name]
  if (!ws) return { state: 'absent', rows: [] }
  const aoa = XLSX.utils.sheet_to_json(ws, { header: 1, raw: true, defval: null, blankrows: true })
  const rng = ws['!ref'] ? XLSX.utils.decode_range(ws['!ref']) : { s: { r: 0, c: 0 } }
  const r0 = rng.s.r, c0 = rng.s.c
  const header = (aoa[0] || []).map((h) => (h == null ? '' : String(h).trim()))
  const idx = {}
  const missing = []
  for (const col of def.columns) {
    const i = header.indexOf(col.header)
    if (i >= 0) idx[col.key] = i
    else if (!col.optional) missing.push(col.header)
  }
  if (missing.length) {
    errors.push({ sheet: def.name, row: r0 + 1, message: `หัวคอลัมน์ไม่ถูกต้อง ไม่พบ: ${missing.join(', ')}` })
    return { state: 'bad', rows: [] }
  }
  const rows = []
  for (let r = 1; r < aoa.length; r++) {
    const cells = aoa[r] || []
    if (cells.every(isBlank)) continue
    const v = {}
    const z = {}
    for (const k of Object.keys(idx)) {
      v[k] = cells[idx[k]] ?? null
      const c = ws[XLSX.utils.encode_cell({ r: r0 + r, c: c0 + idx[k] })]
      if (c && c.z) z[k] = c.z
    }
    rows.push({ n: r0 + r + 1, v, z }) // real Excel row (range may not start at A1)
  }
  return { state: 'ok', rows }
}

const pad = (n) => String(n).padStart(2, '0')

function makeCell(sheet, errors) {
  const err = (r, message) => errors.push({ sheet, row: r.n, message })
  const str = (r, k) => (isBlank(r.v[k]) ? '' : String(r.v[k]).trim())
  const req = (r, k) => {
    const s = str(r, k)
    if (!s) err(r, `ต้องระบุ ${k}`)
    return s
  }
  const num = (r, k, { pct = false } = {}) => {
    const raw = r.v[k]
    if (isBlank(raw)) return null
    let x = raw
    if (typeof raw === 'string') {
      let s = raw.trim().replace(/,/g, '')
      if (pct) s = s.replace(/%$/, '').trim()
      x = /^-?\d+(\.\d+)?$/.test(s) ? parseFloat(s) : NaN
    }
    if (pct && typeof raw === 'number' && String(r.z?.[k] || '').includes('%')) x = Math.round(raw * 100 * 1e6) / 1e6
    if (typeof x !== 'number' || !Number.isFinite(x)) { err(r, `${k} ต้องเป็นตัวเลข (พบ "${raw}")`); return undefined }
    if (x < 0) { err(r, `${k} ต้องไม่ติดลบ`); return undefined }
    return x
  }
  const date = (r, k, { required = false } = {}) => {
    const raw = r.v[k]
    if (isBlank(raw)) { if (required) err(r, `ต้องระบุ ${k}`); return '' }
    let y, m, d
    if (raw instanceof Date && !Number.isNaN(raw.getTime())) {
      y = raw.getUTCFullYear(); m = raw.getUTCMonth() + 1; d = raw.getUTCDate()
    } else if (typeof raw === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.trim())) {
      ;[y, m, d] = raw.trim().split('-').map(Number)
    } else { err(r, `${k} ต้องเป็นวันที่รูปแบบ yyyy-mm-dd (พบ "${raw}")`); return undefined }
    const t = new Date(Date.UTC(y, m - 1, d))
    if (t.getUTCFullYear() !== y || t.getUTCMonth() !== m - 1 || t.getUTCDate() !== d) {
      err(r, `${k} ไม่ใช่วันที่จริง (พบ "${raw}")`); return undefined
    }
    return `${y}-${pad(m)}-${pad(d)}`
  }
  const oneOf = (r, k, list, { required = false } = {}) => {
    const s = str(r, k)
    if (!s) { if (required) err(r, `ต้องระบุ ${k}`); return '' }
    const hit = list.find((x) => norm(x) === norm(s))
    if (!hit) { err(r, `${k} ต้องเป็นหนึ่งใน ${list.join(' | ')} (พบ "${s}")`); return undefined }
    return hit
  }
  // score with explicit/implicit max; range-checked against max
  const score = (r, k, max, strict = false) => {
    const raw = r.v[k]
    if (isBlank(raw)) return null
    const p = parseScore(raw, max || 4)
    if (!p) { err(r, `${k} อ่านเป็นคะแนนไม่ได้ (พบ "${raw}")`); return undefined }
    const useMax = typeof raw === 'string' && raw.includes('/') ? p.max : max || 4
    if (strict && useMax !== (max || 4)) { err(r, `${k} ระบุคะแนนเต็ม ${useMax} ไม่ตรงกับ ScoreMax ของหลักสูตร (${max || 4})`); return undefined }
    if (strict && p.score > useMax) { err(r, `${k} ${p.score} เกิน ScoreMax ${useMax}`); return undefined }
    if (![4, 5].includes(useMax)) { err(r, `คะแนนเต็มต้องเป็น 4 หรือ 5 (พบ ${useMax})`); return undefined }
    if (p.score < 0 || p.score > useMax) { err(r, `${k} ${p.score} เกินคะแนนเต็ม ${useMax}`); return undefined }
    return { score: p.score, max: useMax }
  }
  const weekdays = (r, k) => {
    const s = str(r, k)
    if (!s) { err(r, `ต้องระบุ ${k}`); return undefined }
    const out = new Set()
    for (const tok of s.split(/[,\s;/]+/).filter(Boolean)) {
      const i = WEEKDAY_NAMES.findIndex((w) => tok.length >= 3 && norm(tok).startsWith(w.toLowerCase()))
      if (i < 0) { err(r, `${k} ไม่รู้จักวัน "${tok}" (ใช้ Mon,Tue,Wed,Thu,Fri,Sat,Sun)`); return undefined }
      out.add(i + 1)
    }
    return [...out].sort((a, b) => a - b)
  }
  const dup = (r, seen, key, label) => {
    if (seen.has(key)) { err(r, `${label} ซ้ำกับแถวก่อนหน้า`); return true }
    seen.add(key)
    return false
  }
  return { err, str, req, num, date, oneOf, score, weekdays, dup }
}

// ---------- diffing ----------
function fieldDiffs(a, b, fields) {
  const out = []
  for (const [label, fn] of fields) {
    const x = fn(a), y = fn(b)
    if (show(x) !== show(y)) out.push(`${label} ${show(x)} → ${show(y)}`)
  }
  return out
}

// Compares two arrays by key; pushes human strings into out + similar-name warnings.
function diffCollection({ sheet, oldArr = [], newArr = [], key, label, fields, warnings }, out) {
  const oldMap = new Map(oldArr.map((o) => [key(o), o]))
  const newMap = new Map(newArr.map((o) => [key(o), o]))
  const added = [], removed = []
  for (const [k, item] of newMap) {
    const old = oldMap.get(k)
    if (!old) { added.push(label(item)); continue }
    const d = fieldDiffs(old, item, fields)
    if (d.length) out.changed.push(`${label(item)}: ${d.join(' · ')}`)
  }
  for (const [k, item] of oldMap) if (!newMap.has(k)) removed.push(label(item))
  out.added.push(...added.map((s) => s))
  out.removed.push(...removed)
  if (warnings && sheet) {
    for (const r of removed) for (const a of added) {
      if (levenshtein(norm(r), norm(a)) <= 2) {
        warnings.push({ sheet, message: `"${a}" (เพิ่มใหม่) กับ "${r}" (จะถูกลบ) ชื่อคล้ายกันมาก ถ้าเป็นการแก้คำผิด ให้แก้ผ่านฟอร์มในเว็บแทน เพื่อไม่ให้นับเป็นรายการใหม่` })
      }
    }
  }
}

const newOut = () => ({ added: [], changed: [], removed: [] })

// ---------- sections ----------
function buildPilot(ctx, cur) {
  const { wb, errors, warnings } = ctx
  const stages = cur.pilot?.stages?.length ? cur.pilot.stages : DEFAULT_STAGES
  const old = cur.pilot || { stages, teams: [] }
  const oldTeams = old.teams || []
  const tSheet = readSheet(wb, SHEETS_BY.PilotTeams, errors)
  const sSheet = readSheet(wb, SHEETS_BY.TeamStages, errors)
  if (tSheet.state === 'bad' || sSheet.state === 'bad') return null
  const startErrors = errors.length

  let teams = oldTeams.map((t) => ({ ...t, stages: [...(t.stages || [])] }))
  if (tSheet.state === 'ok') {
    const cell = makeCell('PilotTeams', errors)
    const seen = new Set()
    teams = []
    tSheet.rows.forEach((r) => {
      const name = cell.req(r, 'Team')
      if (name && cell.dup(r, seen, norm(name), `ทีม "${name}"`)) return
      const mb = cell.oneOf(r, 'MaturityBefore', MATURITY)
      const ma = cell.oneOf(r, 'MaturityAfter', MATURITY)
      const used = cell.num(r, 'AdoptionUsed'), total = cell.num(r, 'AdoptionTotal')
      if (used != null && total != null && used > total) cell.err(r, `AdoptionUsed ${used} มากกว่า AdoptionTotal ${total}`)
      if ((used == null) !== (total == null)) cell.err(r, 'AdoptionUsed และ AdoptionTotal ต้องกรอกคู่กัน')
      const pkg = cell.num(r, 'PackageAdoptionPct', { pct: true })
      const smaxRaw = cell.num(r, 'SatisfactionMax')
      if (smaxRaw != null && ![4, 5].includes(smaxRaw)) cell.err(r, `SatisfactionMax ต้องเป็น 4 หรือ 5 (พบ ${smaxRaw})`)
      const sat = cell.score(r, 'Satisfaction', smaxRaw || 4)
      const prev = oldTeams.find((t) => norm(t.name) === norm(name))
      teams.push({
        ...(prev || { id: nanoid(), stages: [] }),
        name, order: teams.length,
        maturityBefore: mb || null, maturityAfter: ma || null,
        actualAdoption: used != null && total != null ? { used, total } : null,
        packageAdoptionPct: pkg ?? null,
        satisfaction: sat || null,
        stages: prev ? [...(prev.stages || [])] : [],
      })
    })
  }
  if (sSheet.state === 'ok') {
    const cell = makeCell('TeamStages', errors)
    const byTeam = new Map(teams.map((t) => [norm(t.name), []]))
    const seen = new Set()
    sSheet.rows.forEach((r) => {
      const tn = cell.req(r, 'Team')
      const list = byTeam.get(norm(tn))
      if (tn && !list) cell.err(r, `ไม่พบทีม "${tn}"`)
      const stage = cell.oneOf(r, 'Stage', stages, { required: true })
      const totalSkills = cell.num(r, 'TotalSkills'), committed = cell.num(r, 'Committed'), using = cell.num(r, 'Using')
      if (using != null && committed != null && using > committed) cell.err(r, `Using ${using} มากกว่า Committed ${committed}`)
      if (!list || !stage) return
      if (cell.dup(r, seen, `${norm(tn)}|${norm(stage)}`, `Stage "${stage}" ของทีม "${tn}"`)) return
      list.push({
        stage, totalSkills: totalSkills ?? null, committed: committed ?? null, using: using ?? null,
        evidence: cell.str(r, 'Evidence'), notes: cell.str(r, 'Notes'), owner: cell.str(r, 'Owner'),
      })
    })
    teams = teams.map((t) => ({ ...t, stages: byTeam.get(norm(t.name)) || [] }))
  }
  if (errors.length > startErrors) return null

  const out = newOut()
  diffCollection({
    sheet: 'PilotTeams', oldArr: oldTeams, newArr: teams, key: (t) => norm(t.name), label: (t) => t.name, warnings,
    fields: [
      ['Maturity ก่อน', (t) => t.maturityBefore], ['Maturity หลัง', (t) => t.maturityAfter],
      ['Adoption', (t) => (t.actualAdoption ? `${t.actualAdoption.used}/${t.actualAdoption.total}` : null)],
      ['Package adoption', (t) => (t.packageAdoptionPct == null ? null : `${t.packageAdoptionPct}%`)],
      ['Satisfaction', (t) => (t.satisfaction ? `${t.satisfaction.score}/${t.satisfaction.max}` : null)],
    ],
  }, out)
  const oldByName = new Map(oldTeams.map((t) => [norm(t.name), t]))
  for (const t of teams) {
    const o = oldByName.get(norm(t.name))
    diffCollection({
      oldArr: o?.stages || [], newArr: t.stages, key: (s) => norm(s.stage), label: (s) => `${t.name} · ${s.stage}`,
      fields: [['Total', (s) => s.totalSkills], ['Committed', (s) => s.committed], ['Using', (s) => s.using],
        ['Evidence', (s) => s.evidence], ['Notes', (s) => s.notes], ['Owner', (s) => s.owner]],
    }, out)
  }
  return { next: { ...withoutMeta(old), stages, teams }, ...out }
}

function buildTraining(ctx, cur) {
  const { wb, errors, warnings } = ctx
  const old = cur.training || { programs: [], globalHolidays: [] }
  const oldPrograms = old.programs || []
  const S = Object.fromEntries(['TrainingPrograms', 'TrainingSessions', 'JourneySteps', 'ScheduleRules', 'ScheduleHolidays', 'ScheduleOverrides']
    .map((n) => [n, readSheet(wb, SHEETS_BY[n], errors)]))
  if (Object.values(S).some((x) => x.state === 'bad')) return null
  const startErrors = errors.length
  const cloneP = (p) => ({ ...p, sessions: [...(p.sessions || [])], journey: [...(p.journey || [])],
    schedule: { rule: p.schedule?.rule || null, holidays: [...(p.schedule?.holidays || [])], overrides: { ...(p.schedule?.overrides || {}) } } })
  let programs = oldPrograms.map(cloneP)

  if (S.TrainingPrograms.state === 'ok') {
    const cell = makeCell('TrainingPrograms', errors)
    const seen = new Set()
    programs = []
    S.TrainingPrograms.rows.forEach((r) => {
      const name = cell.req(r, 'Program')
      if (name && cell.dup(r, seen, norm(name), `Program "${name}"`)) return
      const sm = cell.num(r, 'ScoreMax')
      const tl = cell.num(r, 'TargetLearners')
      if (typeof tl === 'number' && !Number.isInteger(tl)) cell.err(r, `TargetLearners ต้องเป็นจำนวนเต็ม (พบ ${tl})`)
      if (sm != null && ![4, 5].includes(sm)) cell.err(r, `ScoreMax ต้องเป็น 4 หรือ 5 (พบ ${sm})`)
      const prev = oldPrograms.find((p) => norm(p.name) === norm(name))
      programs.push({
        ...cloneP(prev || { id: nanoid(), cover: null }),
        name, order: programs.length,
        subtitle: cell.str(r, 'Subtitle'), dateText: cell.str(r, 'DateText'), scoreMax: sm ?? 4,
        headline: cell.str(r, 'Headline'), targetLearners: Number.isInteger(tl) ? tl : null,
        cover: prev?.cover ?? null,
      })
    })
  }
  const progByName = new Map(programs.map((p) => [norm(p.name), p]))
  const progOf = (cell, r) => {
    const name = cell.req(r, 'Program')
    const p = progByName.get(norm(name))
    if (name && !p) cell.err(r, `ไม่พบ Program "${name}"`)
    return p
  }
  const oldP = new Map(oldPrograms.map((p) => [norm(p.name), p]))

  if (S.TrainingSessions.state === 'ok') {
    const cell = makeCell('TrainingSessions', errors)
    const groups = new Map(programs.map((p) => [p, []]))
    const seen = new Set()
    S.TrainingSessions.rows.forEach((r) => {
      const p = progOf(cell, r)
      const date = cell.date(r, 'Date', { required: true })
      const att = cell.num(r, 'Attendees'), resp = cell.num(r, 'Respondents')
      const sc = cell.score(r, 'Score', p?.scoreMax || 4, true)
      if (att != null && resp != null && resp > att) cell.err(r, `Respondents ${resp} มากกว่า Attendees ${att}`)
      if (!p || !date) return
      if (cell.dup(r, seen, `${norm(p.name)}|${date}`, `Session ${date}`)) return
      const prev = (oldP.get(norm(p.name))?.sessions || []).find((s) => s.date === date)
      groups.get(p).push({ ...(prev || { id: nanoid() }), date, attendees: att ?? null, respondents: resp ?? null, score: sc ? sc.score : null })
    })
    for (const [p, list] of groups) p.sessions = list
  }
  if (S.JourneySteps.state === 'ok') {
    const cell = makeCell('JourneySteps', errors)
    const groups = new Map(programs.map((p) => [p, []]))
    const seen = new Set()
    S.JourneySteps.rows.forEach((r) => {
      const p = progOf(cell, r)
      const stepNo = cell.num(r, 'StepNo')
      if (stepNo == null) cell.err(r, 'ต้องระบุ StepNo')
      if (!p || stepNo == null) return
      if (cell.dup(r, seen, `${norm(p.name)}|${stepNo}`, `StepNo ${stepNo}`)) return
      const prev = (oldP.get(norm(p.name))?.journey || []).find((j) => j.stepNo === stepNo)
      groups.get(p).push({
        ...(prev || { id: nanoid(), image: null }), stepNo,
        phase: cell.str(r, 'Phase'), title: cell.str(r, 'Title'), description: cell.str(r, 'Description'),
        duration: cell.str(r, 'Duration'), format: cell.str(r, 'Format'), image: prev?.image ?? null,
      })
    })
    for (const [p, list] of groups) p.journey = list
  }
  if (S.ScheduleRules.state === 'ok') {
    const cell = makeCell('ScheduleRules', errors)
    for (const p of programs) p.schedule.rule = null
    const seen = new Set()
    S.ScheduleRules.rows.forEach((r) => {
      const p = progOf(cell, r)
      const startDate = cell.date(r, 'StartDate', { required: true })
      const endDate = cell.date(r, 'EndDate', { required: true })
      const weekdays = cell.weekdays(r, 'Weekdays')
      const bpd = cell.num(r, 'BatchesPerDay'), tb = cell.num(r, 'TotalBatches'), seats = cell.num(r, 'SeatsPerBatch')
      if (startDate && endDate && endDate < startDate) cell.err(r, 'EndDate ต้องไม่อยู่ก่อน StartDate')
      if (!p || !startDate || !endDate || !weekdays) return
      if (cell.dup(r, seen, norm(p.name), `Rule ของ "${p.name}"`)) return
      p.schedule.rule = { startDate, endDate, weekdays, batchesPerDay: bpd ?? 1, totalBatches: tb ?? null, seatsPerBatch: seats ?? null }
    })
  }
  let globalHolidays = [...(old.globalHolidays || [])]
  if (S.ScheduleHolidays.state === 'ok') {
    const cell = makeCell('ScheduleHolidays', errors)
    for (const p of programs) p.schedule.holidays = []
    globalHolidays = []
    const seen = new Set()
    S.ScheduleHolidays.rows.forEach((r) => {
      const prog = cell.req(r, 'Program')
      const date = cell.date(r, 'Date', { required: true })
      const type = cell.oneOf(r, 'Type', HOLIDAY_TYPES, { required: true })
      const h = { date, type, label: cell.str(r, 'Label') }
      const global = prog === '*'
      const p = global ? null : progByName.get(norm(prog))
      if (prog && !global && !p) cell.err(r, `ไม่พบ Program "${prog}"`)
      if (!prog || !date || !type || (!global && !p)) return
      if (cell.dup(r, seen, `${global ? '*' : norm(prog)}|${date}`, `วันที่ ${date}`)) return
      ;(global ? globalHolidays : p.schedule.holidays).push(h)
    })
  }
  if (S.ScheduleOverrides.state === 'ok') {
    const cell = makeCell('ScheduleOverrides', errors)
    for (const p of programs) p.schedule.overrides = {}
    const seen = new Set()
    S.ScheduleOverrides.rows.forEach((r) => {
      const p = progOf(cell, r)
      const code = cell.req(r, 'Batch')
      const date = cell.date(r, 'Date')
      const seats = cell.num(r, 'Seats')
      const status = cell.oneOf(r, 'Status', OVERRIDE_STATUS)
      if (['__proto__', 'constructor', 'prototype'].includes(norm(code))) { cell.err(r, `Batch "${code}" ใช้ไม่ได้`); return }
      if (!p || !code) return
      if (cell.dup(r, seen, `${norm(p.name)}|${norm(code)}`, `Batch ${code}`)) return
      const o = {}
      if (date) o.date = date
      if (seats != null) o.seats = seats
      if (status) o.status = status
      const note = cell.str(r, 'Note')
      if (note) o.note = note
      p.schedule.overrides[code] = o
    })
  }
  if (errors.length > startErrors) return null

  const out = newOut()
  diffCollection({
    sheet: 'TrainingPrograms', oldArr: oldPrograms, newArr: programs, key: (p) => norm(p.name), label: (p) => p.name, warnings,
    fields: [['Subtitle', (p) => p.subtitle], ['DateText', (p) => p.dateText], ['ScoreMax', (p) => p.scoreMax],
      ['Headline', (p) => p.headline], ['TargetLearners', (p) => p.targetLearners]],
  }, out)
  for (const p of programs) {
    const o = oldP.get(norm(p.name))
    if (!o) continue
    diffCollection({
      oldArr: o.sessions || [], newArr: p.sessions, key: (s) => s.date, label: (s) => `${p.name} · Session ${s.date}`,
      fields: [['Attendees', (s) => s.attendees], ['Respondents', (s) => s.respondents], ['Score', (s) => s.score]],
    }, out)
    diffCollection({
      oldArr: o.journey || [], newArr: p.journey, key: (j) => String(j.stepNo), label: (j) => `${p.name} · Step ${j.stepNo}`,
      fields: [['Phase', (j) => j.phase], ['Title', (j) => j.title], ['Description', (j) => j.description],
        ['Duration', (j) => j.duration], ['Format', (j) => j.format]],
    }, out)
    diffCollection({
      oldArr: o.schedule?.holidays || [], newArr: p.schedule.holidays, key: (h) => h.date, label: (h) => `${p.name} · วันหยุด ${h.date}`,
      fields: [['Type', (h) => h.type], ['Label', (h) => h.label]],
    }, out)
    const ov = (m) => Object.entries(m || {}).map(([code, v]) => ({ code, ...v }))
    diffCollection({
      oldArr: ov(o.schedule?.overrides), newArr: ov(p.schedule.overrides), key: (x) => norm(x.code), label: (x) => `${p.name} · Batch ${x.code}`,
      fields: [['Date', (x) => x.date], ['Seats', (x) => x.seats], ['Status', (x) => x.status], ['Note', (x) => x.note]],
    }, out)
    const ro = o.schedule?.rule, rn = p.schedule.rule
    const rf = [['Start', (x) => x.startDate], ['End', (x) => x.endDate], ['Weekdays', (x) => (x.weekdays || []).join(',')],
      ['BatchesPerDay', (x) => x.batchesPerDay], ['TotalBatches', (x) => x.totalBatches], ['SeatsPerBatch', (x) => x.seatsPerBatch]]
    if (!ro && rn) out.added.push(`${p.name} · Schedule rule`)
    else if (ro && !rn) out.removed.push(`${p.name} · Schedule rule`)
    else if (ro && rn) {
      const d = fieldDiffs(ro, rn, rf)
      if (d.length) out.changed.push(`${p.name} · Schedule rule: ${d.join(' · ')}`)
    }
  }
  diffCollection({
    oldArr: old.globalHolidays || [], newArr: globalHolidays, key: (h) => h.date, label: (h) => `วันหยุดทุกหลักสูตร ${h.date}`,
    fields: [['Type', (h) => h.type], ['Label', (h) => h.label]],
  }, out)
  return { next: { ...withoutMeta(old), programs, globalHolidays }, ...out }
}

function buildWolfy(ctx, cur) {
  const { wb, errors, warnings } = ctx
  const old = cur.wolfy || { currentVersion: '', highlight: '', features: [] }
  const iSheet = readSheet(wb, SHEETS_BY.WolfyInfo, errors)
  const fSheet = readSheet(wb, SHEETS_BY.WolfyFeatures, errors)
  if (iSheet.state === 'bad' || fSheet.state === 'bad') return null
  const startErrors = errors.length
  let { currentVersion = '', highlight = '' } = old
  let features = [...(old.features || [])]
  if (iSheet.state === 'ok') {
    const cell = makeCell('WolfyInfo', errors)
    currentVersion = ''; highlight = ''
    iSheet.rows.forEach((r) => {
      const k = norm(cell.req(r, 'Key'))
      const v = cell.str(r, 'Value')
      if (k === 'currentversion') currentVersion = v
      else if (k === 'highlight') highlight = v
      else if (k) cell.err(r, `Key "${r.v.Key}" ไม่รู้จัก (ใช้ CurrentVersion หรือ Highlight)`)
    })
  }
  if (fSheet.state === 'ok') {
    const cell = makeCell('WolfyFeatures', errors)
    const seen = new Set()
    features = []
    fSheet.rows.forEach((r) => {
      const name = cell.req(r, 'Feature')
      const status = cell.oneOf(r, 'Status', WOLFY_STATUS, { required: true })
      if (name && cell.dup(r, seen, norm(name), `Feature "${name}"`)) return
      const prev = (old.features || []).find((f) => norm(f.name) === norm(name))
      features.push({ ...(prev || { id: nanoid() }), name, release: cell.str(r, 'Release'), description: cell.str(r, 'Description'), status, quarter: cell.str(r, 'Quarter') })
    })
  }
  if (errors.length > startErrors) return null
  const out = newOut()
  const info = fieldDiffs(old, { currentVersion, highlight }, [['CurrentVersion', (x) => x.currentVersion], ['Highlight', (x) => x.highlight]])
  if (info.length) out.changed.push(`Wolfy info: ${info.join(' · ')}`)
  diffCollection({
    sheet: 'WolfyFeatures', oldArr: old.features || [], newArr: features, key: (f) => norm(f.name), label: (f) => f.name, warnings,
    fields: [['Release', (f) => f.release], ['Description', (f) => f.description], ['Status', (f) => f.status], ['Quarter', (f) => f.quarter]],
  }, out)
  return { next: { ...withoutMeta(old), currentVersion, highlight, features }, ...out }
}

function buildCertificates(ctx, cur) {
  const { wb, errors, warnings } = ctx
  const old = cur.certificates || { types: [], holders: [] }
  const sh = readSheet(wb, SHEETS_BY.Certificates, errors)
  if (sh.state !== 'ok') return null
  const startErrors = errors.length
  const cell = makeCell('Certificates', errors)
  const types = new Map()
  const holders = []
  const seen = new Set()
  sh.rows.forEach((r) => {
    const tn = cell.req(r, 'Certificate')
    if (!tn) return
    const provider = cell.str(r, 'Provider')
    let t = types.get(norm(tn))
    if (!t) {
      const prev = (old.types || []).find((x) => norm(x.name) === norm(tn))
      t = { ...(prev || { id: nanoid(), logo: null }), name: tn, provider: '' }
      types.set(norm(tn), t)
    }
    if (!t.provider && provider) t.provider = provider
    const holder = cell.str(r, 'Holder')
    const date = cell.date(r, 'Date')
    if (!holder) return
    if (cell.dup(r, seen, `${norm(tn)}|${norm(holder)}`, `"${holder}" ใน ${tn}`)) return
    const prev = (old.holders || []).find((h) => h.typeId === t.id && norm(h.holder) === norm(holder))
    const credentialUrl = cell.str(r, 'CredentialUrl')
    if (credentialUrl && !safeHttpUrl(credentialUrl)) {
      errors.push({ sheet: 'Certificates', row: r.n, message: 'CredentialUrl ต้องเป็นลิงก์ที่ขึ้นต้นด้วย http:// หรือ https://' })
      return
    }
    holders.push({ ...(prev || { id: nanoid(), photo: null, proof: null }), typeId: t.id, holder, date: date || '', credentialUrl })
  })
  if (errors.length > startErrors) return null
  const typeList = [...types.values()]
  const out = newOut()
  const typeName = (id, list) => list.find((t) => t.id === id)?.name || ''
  diffCollection({
    sheet: 'Certificates', oldArr: old.types || [], newArr: typeList, key: (t) => norm(t.name), label: (t) => t.name, warnings,
    fields: [['Provider', (t) => t.provider]],
  }, out)
  const oh = (old.holders || []).map((h) => ({ ...h, typeName: typeName(h.typeId, old.types || []) }))
  const nh = holders.map((h) => ({ ...h, typeName: typeName(h.typeId, typeList) }))
  diffCollection({
    sheet: 'Certificates', oldArr: oh, newArr: nh, key: (h) => `${norm(h.typeName)}|${norm(h.holder)}`, label: (h) => `${h.typeName} · ${h.holder}`, warnings,
    fields: [['Date', (h) => h.date], ['CredentialUrl', (h) => h.credentialUrl]],
  }, out)
  return { next: { ...withoutMeta(old), types: typeList, holders }, ...out }
}

function buildDownloads(ctx, cur) {
  const { wb, errors } = ctx
  const old = cur.downloads || { items: [] }
  const sh = readSheet(wb, SHEETS_BY.Downloads, errors)
  if (sh.state !== 'ok') return null
  const startErrors = errors.length
  const cell = makeCell('Downloads', errors)
  const seen = new Set()
  const items = []
  sh.rows.forEach((r) => {
    const name = cell.req(r, 'Name')
    const count = cell.num(r, 'Count')
    const area = cell.str(r, 'Area')
    if (count == null) cell.err(r, 'ต้องระบุ Count')
    if (area.length > 60) cell.err(r, 'Area ยาวเกิน 60 ตัวอักษร')
    if (!name || count == null || area.length > 60) return
    if (cell.dup(r, seen, norm(name), `"${name}"`)) return
    items.push(area ? { name, count, area } : { name, count })
  })
  if (errors.length > startErrors) return null
  const out = newOut()
  diffCollection({
    sheet: 'Downloads', oldArr: old.items || [], newArr: items, key: (i) => norm(i.name), label: (i) => i.name, warnings: ctx.warnings,
    fields: [['Count', (i) => i.count], ['Area', (i) => i.area || '']],
  }, out)
  return { next: { ...withoutMeta(old), items }, ...out }
}

const SHEETS_BY = Object.fromEntries(SHEETS.map((s) => [s.name, s]))
const BUILDERS = { pilot: buildPilot, training: buildTraining, wolfy: buildWolfy, certificates: buildCertificates, downloads: buildDownloads }

export function parseWorkbook(buf, current = {}) {
  const wb = XLSX.read(buf, { type: 'array', cellDates: true, cellNF: true })
  const errors = [], warnings = [], notices = []
  const sections = {}
  const blocked = []
  const cur = current || {}
  const count = {
    PilotTeams: (c) => c.pilot?.teams?.length,
    TeamStages: (c) => (c.pilot?.teams || []).reduce((a, t) => a + (t.stages?.length || 0), 0),
    TrainingPrograms: (c) => c.training?.programs?.length,
    TrainingSessions: (c) => (c.training?.programs || []).reduce((a, p) => a + (p.sessions?.length || 0), 0),
    JourneySteps: (c) => (c.training?.programs || []).reduce((a, p) => a + (p.journey?.length || 0), 0),
    ScheduleRules: (c) => (c.training?.programs || []).filter((p) => p.schedule?.rule).length,
    ScheduleHolidays: (c) => (c.training?.globalHolidays?.length || 0) + (c.training?.programs || []).reduce((a, p) => a + (p.schedule?.holidays?.length || 0), 0),
    ScheduleOverrides: (c) => (c.training?.programs || []).reduce((a, p) => a + Object.keys(p.schedule?.overrides || {}).length, 0),
    WolfyFeatures: (c) => c.wolfy?.features?.length,
    Certificates: (c) => c.certificates?.types?.length,
    Downloads: (c) => c.downloads?.items?.length,
  }
  // guidance when the file has none of the template's sheets (e.g. the team's original workbook)
  const present = new Set(wb.SheetNames.map(norm))
  if (!SHEETS.some((s) => s.name !== 'README' && wb.Sheets[s.name])) {
    notices.push({ level: 'warn', message: NO_KNOWN_SHEET_MESSAGE })
    const found = LEGACY_SHEETS.filter((l) => present.has(norm(l.name)))
    if (found.length) {
      notices.push({ level: 'info', message: 'พบ sheet จากไฟล์เดิม ให้ย้ายข้อมูลตามนี้: ' + found.map((l) => `${l.name} → ${l.to}`).join(' · ') })
    }
  }
  for (const [name, fn] of Object.entries(count)) {
    const probe = readSheet(wb, SHEETS_BY[name], [])
    if (probe.state === 'ok' && probe.rows.length === 0 && fn(cur) > 0) {
      warnings.push({ sheet: name, message: `sheet ${name} ไม่มีข้อมูลเลย การนำเข้าจะลบรายการเดิมทั้งหมดของส่วนนี้ (${fn(cur)} รายการ) ถ้าไม่ต้องการ ให้ลบ sheet นี้ออกจากไฟล์` })
    }
  }
  for (const [section, build] of Object.entries(BUILDERS)) {
    const mine = SHEETS.filter((s) => s.section === section)
    if (!mine.some((s) => wb.Sheets[s.name])) continue
    const before = errors.length
    const res = build({ wb, errors, warnings }, cur)
    if (res && errors.length === before) sections[section] = res
    else blocked.push(section)
  }
  // sheets blocked by a bad header are reported by readSheet; make sure blocked reflects them
  for (const e of errors) {
    const s = SECTION_OF[e.sheet]
    if (s && !blocked.includes(s)) blocked.push(s)
  }
  for (const b of blocked) delete sections[b]
  return { sections, errors, warnings, notices, blocked }
}
