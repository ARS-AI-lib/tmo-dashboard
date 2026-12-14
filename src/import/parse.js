import { safeHttpUrl } from '../lib/safeUrl.js'
// Pure Excel -> section data parser. See src/import/sheets.js for the sheet layout.
import * as XLSX from 'xlsx'
import { nanoid } from 'nanoid'
import { parseScore } from '../lib/scores.js'
import {
  ALL_SHEETS, SECTION_OF, LEGACY_SHEETS, NO_KNOWN_SHEET_MESSAGE, DEFAULT_STAGES, MATURITY, WOLFY_STATUS, HOLIDAY_TYPES, OVERRIDE_STATUS, WEEKDAY_NAMES,
  PILOT_METRIC_ROWS, VALUE_ALIASES, TEMPLATE_PAGES, pageImportSheets,
} from './sheets.js'
import { readStampRows } from './stamp.js'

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
const squash = (v) => (isBlank(v) ? '' : String(v).replace(/\s+/g, ' ').trim()) // one line, single spaces
const compact = (s) => norm(s).replace(/\s+/g, '') // 'Up coming' == 'Upcoming'

// a sheet by its name or one of its accepted aliases (e.g. the user's Template_SDLC_Pilot)
const getWs = (wb, def) => [def.name, ...(def.aliases || [])].map((n) => wb.Sheets[n]).find(Boolean) || null

function grid(ws) {
  const aoa = XLSX.utils.sheet_to_json(ws, { header: 1, raw: true, defval: null, blankrows: true })
  const rng = ws['!ref'] ? XLSX.utils.decode_range(ws['!ref']) : { s: { r: 0, c: 0 } }
  return { aoa, r0: rng.s.r, c0: rng.s.c }
}

function readSheet(wb, def, errors) {
  const ws = getWs(wb, def)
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

// Pilot_Teams: header row = the row whose column A says 'Metric' (title rows above it are skipped);
// columns with a header = teams; rows = metrics matched by label (PILOT_METRIC_ROWS).
// Returns one virtual row per team shaped like a long-format row, so the same cell helpers apply.
function readPilotTeamsMatrix(wb, def, errors, warnings) {
  const ws = getWs(wb, def)
  if (!ws) return { state: 'absent', rows: [] }
  const { aoa, r0, c0 } = grid(ws)
  const h = aoa.findIndex((row) => /^metrics?$/.test(norm(squash(row?.[0]))))
  if (h < 0) {
    errors.push({ sheet: def.name, row: r0 + 1, message: "หัวตารางไม่ถูกต้อง ไม่พบคำว่า Metric ในคอลัมน์ A (แถวหัวตาราง: Metric, ชื่อทีม 1, ชื่อทีม 2, ...)" })
    return { state: 'bad', rows: [] }
  }
  const head = aoa[h] || []
  const cols = []
  for (let c = 1; c < head.length; c++) if (squash(head[c])) cols.push({ c, name: squash(head[c]) })
  const rowOf = {}
  for (let r = h + 1; r < aoa.length; r++) {
    const label = squash(aoa[r]?.[0])
    if (!label) continue
    const l = norm(label)
    const m = PILOT_METRIC_ROWS.find((x) => norm(x.label) === l || norm(x.key) === l) || PILOT_METRIC_ROWS.find((x) => x.match(l))
    if (!m) { warnings.push({ sheet: def.name, message: `แถว ${r0 + r + 1} "${label}" ไม่ใช่ metric ที่ระบบรู้จัก ข้ามแถวนี้` }); continue }
    if (rowOf[m.key] != null) { errors.push({ sheet: def.name, row: r0 + r + 1, message: `แถว ${m.label} ซ้ำกับแถวก่อนหน้า` }); return { state: 'bad', rows: [] } }
    rowOf[m.key] = r
  }
  const names = Object.fromEntries(PILOT_METRIC_ROWS.map((m) => [m.key, m.label]))
  const rows = cols.map(({ c, name }) => {
    const v = { Team: name }, z = {}, nOf = { Team: r0 + h + 1 }
    for (const [k, r] of Object.entries(rowOf)) {
      v[k] = aoa[r]?.[c] ?? null
      nOf[k] = r0 + r + 1
      const cellObj = ws[XLSX.utils.encode_cell({ r: r0 + r, c: c0 + c })]
      if (cellObj?.z) z[k] = cellObj.z
    }
    return { n: r0 + h + 1, v, z, nOf, names, label: `ทีม ${name}` }
  })
  return { state: 'ok', rows, headerRow: r0 + h + 1 }
}

// SDLC_Pilot: column A = stage, a 'Total ...' column shared by all teams, then a Committed/Using pair per team.
// Header = the first row holding Committed/Using cells; team names come from that cell ('VA Committed')
// or from the row above (merged team name over its pair). Title rows above, a blank or 'รวม'/'Total'
// stage cell (totals row) below are ignored.
const CU = /^(.*?)[\s·:|\-]*\b(committed|using)$/i
function readStageMatrix(wb, def, errors) {
  const ws = getWs(wb, def)
  if (!ws) return { state: 'absent', rows: [] }
  const { aoa, r0 } = grid(ws)
  const bad = (row, message) => { errors.push({ sheet: def.name, row, message }); return { state: 'bad', rows: [] } }
  const h = aoa.findIndex((row) => (row || []).slice(1).some((x) => CU.test(squash(x))))
  if (h < 0) return bad(r0 + 1, 'หัวตารางไม่ถูกต้อง ไม่พบคอลัมน์ Committed / Using ของแต่ละทีม')
  const head = aoa[h] || [], above = h > 0 ? aoa[h - 1] || [] : []
  const width = Math.max(head.length, above.length)
  let totalCol = -1, carry = ''
  const teams = new Map()
  for (let c = 1; c < width; c++) {
    const t = squash(head[c]), up = squash(above[c])
    if (up) carry = up
    const m = t.match(CU)
    if (!m) {
      if (totalCol < 0 && (/total/i.test(t) || (!t && /total/i.test(up)))) totalCol = c
      continue
    }
    const name = squash(m[1]) || carry
    if (!name || /total/i.test(name)) return bad(r0 + h + 1, `คอลัมน์ ${XLSX.utils.encode_col(c)} ไม่มีชื่อทีม (ใส่ชื่อทีมในแถวบน หรือหัวคอลัมน์แบบ "ชื่อทีม Committed")`)
    const key = norm(name)
    const e = teams.get(key) || { name }
    const kind = m[2].toLowerCase() === 'committed' ? 'c' : 'u'
    if (e[kind] != null) return bad(r0 + h + 1, `ทีม "${name}" มีคอลัมน์ ${m[2]} ซ้ำ`)
    e[kind] = c
    teams.set(key, e)
  }
  for (const e of teams.values()) {
    if (e.c == null || e.u == null) return bad(r0 + h + 1, `ทีม "${e.name}" ต้องมีทั้งคอลัมน์ Committed และ Using`)
  }
  if (totalCol < 0) return bad(r0 + h + 1, 'ไม่พบคอลัมน์ Total skills')
  const list = [...teams.values()].map((e) => ({ ...e, cKey: `${e.name} Committed`, uKey: `${e.name} Using` }))
  const rows = []
  for (let r = h + 1; r < aoa.length; r++) {
    const cells = aoa[r] || []
    const stage = squash(cells[0])
    if (!stage || /^(รวม|total|grand total|sum)(?![a-z])/i.test(stage)) continue // blank / totals row
    const v = { Stage: stage, 'Total skills': cells[totalCol] ?? null }
    for (const e of list) { v[e.cKey] = cells[e.c] ?? null; v[e.uKey] = cells[e.u] ?? null }
    rows.push({ n: r0 + r + 1, v, z: {} })
  }
  return { state: 'ok', rows, teams: list, headerRow: r0 + h + 1 }
}

const pad = (n) => String(n).padStart(2, '0')

function makeCell(sheet, errors) {
  // matrix rows carry the real row per field (nOf), display names (names) and a team label
  const err = (r, message, k) => errors.push({ sheet, row: (k && r.nOf?.[k]) || r.n, message: r.label ? `${r.label}: ${message}` : message })
  const nm = (r, k) => r.names?.[k] ?? k
  const str = (r, k) => (isBlank(r.v[k]) ? '' : String(r.v[k]).trim())
  // names: single-spaced ('User story  Curator' -> 'User story Curator')
  const req = (r, k) => {
    const s = squash(r.v[k])
    if (!s) err(r, `ต้องระบุ ${nm(r, k)}`, k)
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
    if (typeof x !== 'number' || !Number.isFinite(x)) { err(r, `${nm(r, k)} ต้องเป็นตัวเลข (พบ "${raw}")`, k); return undefined }
    if (x < 0) { err(r, `${nm(r, k)} ต้องไม่ติดลบ`, k); return undefined }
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
    if (!s) { if (required) err(r, `ต้องระบุ ${nm(r, k)}`, k); return '' }
    const alias = VALUE_ALIASES[compact(s)]
    const hit = list.find((x) => compact(x) === compact(s)) || (alias && list.includes(alias) ? alias : null)
    if (!hit) { err(r, `${nm(r, k)} ต้องเป็นหนึ่งใน ${list.join(' | ')} (พบ "${s}")`, k); return undefined }
    return hit
  }
  // score with explicit/implicit max; range-checked against max
  const score = (r, k, max, strict = false) => {
    const raw = r.v[k]
    if (isBlank(raw)) return null
    const p = parseScore(raw, max || 4)
    if (!p) { err(r, `${nm(r, k)} อ่านเป็นคะแนนไม่ได้ (พบ "${raw}")`, k); return undefined }
    const useMax = typeof raw === 'string' && raw.includes('/') ? p.max : max || 4
    if (strict && useMax !== (max || 4)) { err(r, `${k} ระบุคะแนนเต็ม ${useMax} ไม่ตรงกับ ScoreMax ของหลักสูตร (${max || 4})`); return undefined }
    if (strict && p.score > useMax) { err(r, `${k} ${p.score} เกิน ScoreMax ${useMax}`); return undefined }
    if (![4, 5].includes(useMax)) { err(r, `คะแนนเต็มต้องเป็น 4 หรือ 5 (พบ ${useMax})`, k); return undefined }
    if (p.score < 0 || p.score > useMax) { err(r, `${nm(r, k)} ${p.score} เกินคะแนนเต็ม ${useMax}`, k); return undefined }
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
  // v2 matrix sheets win; the previous long-format sheets still import (older downloaded templates)
  const useNewT = !!getWs(wb, SHEETS_BY.Pilot_Teams), useNewS = !!getWs(wb, SHEETS_BY.SDLC_Pilot)
  if (useNewT && wb.Sheets.PilotTeams) warnings.push({ sheet: 'Pilot_Teams', message: 'ไฟล์มีทั้ง Pilot_Teams และ PilotTeams (แบบเดิม) ระบบใช้ Pilot_Teams และข้าม PilotTeams' })
  if (useNewS && wb.Sheets.TeamStages) warnings.push({ sheet: 'SDLC_Pilot', message: 'ไฟล์มีทั้ง SDLC_Pilot และ TeamStages (แบบเดิม) ระบบใช้ SDLC_Pilot และข้าม TeamStages' })
  const tName = useNewT ? 'Pilot_Teams' : 'PilotTeams', sName = useNewS ? 'SDLC_Pilot' : 'TeamStages'
  const tSheet = useNewT ? readPilotTeamsMatrix(wb, SHEETS_BY.Pilot_Teams, errors, warnings) : readSheet(wb, SHEETS_BY.PilotTeams, errors)
  const sSheet = useNewS ? readStageMatrix(wb, SHEETS_BY.SDLC_Pilot, errors) : readSheet(wb, SHEETS_BY.TeamStages, errors)
  const cSheet = readSheet(wb, SHEETS_BY.Pilot_Common, errors)
  if (tSheet.state === 'bad' || sSheet.state === 'bad' || cSheet.state === 'bad') return null
  const startErrors = errors.length
  // common settings (shared by every team): absent sheet = keep the current values
  const COMMON = [['PilotAgents', 'pilotAgents', 'Agents ที่ใช้ Pilot'], ['PilotSkills', 'pilotSkills', 'Skills ที่ใช้ Pilot']]
  const common = Object.fromEntries(COMMON.map(([, f]) => [f, old[f] ?? null]))
  if (cSheet.state === 'ok') {
    const cell = makeCell('Pilot_Common', errors)
    if (cSheet.rows.length > 1) warnings.push({ sheet: 'Pilot_Common', message: `มี ${cSheet.rows.length} แถว ระบบใช้แถวแรกเท่านั้น` })
    const r = cSheet.rows[0]
    for (const [k, f] of COMMON) {
      const v = r ? cell.num(r, k) : null
      if (v === undefined) continue
      if (v != null && !(Number.isInteger(v) && v >= 0)) { cell.err(r, `${k} ต้องเป็นจำนวนเต็มไม่ติดลบ (พบ ${v})`, k); continue }
      common[f] = v ?? null
    }
  }
  const usingWarn = (where, using, committed) => `${where}: Using ${using} มากกว่า Committed ${committed} (นำเข้าได้ adoption แสดงสูงสุด 100%)`

  let teams = oldTeams.map((t) => ({ ...t, stages: [...(t.stages || [])] }))
  if (tSheet.state === 'ok') {
    const cell = makeCell(tName, errors)
    const seen = new Set()
    teams = []
    if (useNewT && !tSheet.rows.length && oldTeams.length) warnings.push({ sheet: tName, message: `sheet ${tName} ไม่มีคอลัมน์ทีมเลย การนำเข้าจะลบทีมเดิมทั้งหมด (${oldTeams.length} ทีม) ถ้าไม่ต้องการ ให้ลบ sheet นี้ออกจากไฟล์` })
    tSheet.rows.forEach((r) => {
      const name = cell.req(r, 'Team')
      if (name && cell.dup(r, seen, norm(name), `ทีม "${name}"`)) return
      const mb = cell.oneOf(r, 'MaturityBefore', MATURITY)
      const ma = cell.oneOf(r, 'MaturityAfter', MATURITY)
      const used = cell.num(r, 'AdoptionUsed'), total = cell.num(r, 'AdoptionTotal')
      const U = r.names?.AdoptionUsed || 'AdoptionUsed', T = r.names?.AdoptionTotal || 'AdoptionTotal'
      if (used != null && total != null && used > total) cell.err(r, `${U} ${used} มากกว่า ${T} ${total}`, 'AdoptionUsed')
      if ((used == null) !== (total == null)) cell.err(r, `${U} และ ${T} ต้องกรอกคู่กัน`, 'AdoptionUsed')
      const pkg = cell.num(r, 'PackageAdoptionPct', { pct: true })
      const smaxRaw = cell.num(r, 'SatisfactionMax')
      if (smaxRaw != null && ![4, 5].includes(smaxRaw)) cell.err(r, `SatisfactionMax ต้องเป็น 4 หรือ 5 (พบ ${smaxRaw})`, 'SatisfactionMax')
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
  if (sSheet.state === 'ok' && useNewS) {
    const cell = makeCell(sName, errors)
    const byName = new Map(teams.map((t) => [norm(t.name), t]))
    const inFile = new Set(sSheet.teams.map((e) => norm(e.name)))
    const cols = []
    for (const e of sSheet.teams) {
      let t = byName.get(norm(e.name))
      if (!t) {
        if (tSheet.state === 'ok') { errors.push({ sheet: sName, row: sSheet.headerRow, message: `ไม่พบทีม "${e.name}" ใน ${tName} (เพิ่มคอลัมน์ทีมนี้ใน ${tName} ก่อน)` }); continue }
        // no team sheet in the file: a new column creates the team (metrics left blank)
        t = { id: nanoid(), name: e.name, order: teams.length, maturityBefore: null, maturityAfter: null, actualAdoption: null, packageAdoptionPct: null, satisfaction: null, stages: [] }
        teams.push(t); byName.set(norm(t.name), t)
        const near = teams.find((o) => o !== t && !inFile.has(norm(o.name)) && levenshtein(norm(o.name), norm(t.name)) <= 2)
        warnings.push({ sheet: sName, message: `ทีม "${t.name}" ยังไม่มีในระบบ จะสร้างเป็นทีมใหม่` + (near ? ` ชื่อคล้ายกับ "${near.name}" ที่มีอยู่มาก ถ้าเป็นทีมเดียวกัน ให้แก้ชื่อในไฟล์ให้ตรงกัน หรือแก้ชื่อทีมผ่านฟอร์มในเว็บก่อน` : '') })
      }
      cols.push({ ...e, t })
    }
    if (!sSheet.rows.length && teams.some((t) => t.stages.length)) warnings.push({ sheet: sName, message: `sheet ${sName} ไม่มีแถว stage เลย การนำเข้าจะลบข้อมูล stage เดิมทั้งหมด ถ้าไม่ต้องการ ให้ลบ sheet นี้ออกจากไฟล์` })
    const next = new Map(teams.map((t) => [t, []])) // teams not in the matrix end with no stage rows
    const seen = new Set()
    sSheet.rows.forEach((r) => {
      const stage = cell.oneOf(r, 'Stage', stages, { required: true })
      const total = cell.num(r, 'Total skills')
      const counts = cols.map((c) => [c, cell.num(r, c.cKey), cell.num(r, c.uKey)])
      if (!stage || total === undefined) return
      if (cell.dup(r, seen, norm(stage), `Stage "${stage}"`)) return
      for (const [c, committed, using] of counts) {
        if (committed === undefined || using === undefined) continue
        if (using != null && committed != null && using > committed) warnings.push({ sheet: sName, message: usingWarn(`แถว ${r.n} ทีม ${c.t.name} · ${stage}`, using, committed) })
        const prev = (c.t.stages || []).find((s) => norm(s.stage) === norm(stage))
        if (committed == null && using == null && !prev) continue // blank pair = team has no row for this stage
        // Evidence / Notes / Owner are edited on the web form; keep the existing text
        next.get(c.t).push({
          stage, totalSkills: total ?? null, committed: committed ?? null, using: using ?? null,
          evidence: prev?.evidence || '', notes: prev?.notes || '', owner: prev?.owner || '',
        })
      }
    })
    teams = teams.map((t) => ({ ...t, stages: next.get(t) }))
  } else if (sSheet.state === 'ok') {
    const cell = makeCell(sName, errors)
    const byTeam = new Map(teams.map((t) => [norm(t.name), []]))
    const seen = new Set()
    sSheet.rows.forEach((r) => {
      const tn = cell.req(r, 'Team')
      const list = byTeam.get(norm(tn))
      if (tn && !list) cell.err(r, `ไม่พบทีม "${tn}"`)
      const stage = cell.oneOf(r, 'Stage', stages, { required: true })
      const totalSkills = cell.num(r, 'TotalSkills'), committed = cell.num(r, 'Committed'), using = cell.num(r, 'Using')
      if (using != null && committed != null && using > committed) warnings.push({ sheet: sName, message: usingWarn(`แถว ${r.n} ทีม ${tn} · ${stage}`, using, committed) })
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
    sheet: tName, oldArr: oldTeams, newArr: teams, key: (t) => norm(t.name), label: (t) => t.name, warnings,
    fields: [
      ['Maturity ก่อน', (t) => t.maturityBefore], ['Maturity หลัง', (t) => t.maturityAfter],
      ['Adoption', (t) => (t.actualAdoption ? `${t.actualAdoption.used}/${t.actualAdoption.total}` : null)],
      ['Adoption package', (t) => (t.packageAdoptionPct == null ? null : `${t.packageAdoptionPct}%`)],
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
  const cd = fieldDiffs(old, common, COMMON.map(([, f, label]) => [label, (x) => x?.[f] ?? null]))
  if (cd.length) out.changed.push(`ค่าร่วมทุกทีม: ${cd.join(' · ')}`)
  return { next: { ...withoutMeta(old), stages, teams, ...common }, ...out }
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
      // 'Name\n- description' in one cell (the team's original sheet) -> name + description
      const rawF = typeof r.v.Feature === 'string' ? r.v.Feature : null
      const split = rawF && isBlank(r.v.Description) ? rawF.match(/^([\s\S]*?)\n\s*-\s*([\s\S]+)$/) : null
      if (split) r = { ...r, v: { ...r.v, Feature: split[1], Description: split[2].trim() } }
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

const SHEETS_BY = Object.fromEntries(ALL_SHEETS.map((s) => [s.name, s]))
const BUILDERS = { pilot: buildPilot, training: buildTraining, wolfy: buildWolfy, certificates: buildCertificates, downloads: buildDownloads }

// opts.page (a TEMPLATE_PAGES key): scoped import, sheets of other pages are dropped and listed in `ignored`.
// Result also carries `stamp` (export stamp from README or null) and `touched` (sections the file updates).
export function parseWorkbook(buf, current = {}, opts = {}) {
  const wb = XLSX.read(buf, { type: 'array', cellDates: true, cellNF: true })
  const errors = [], warnings = [], notices = []
  const stamp = wb.Sheets.README ? readStampRows(XLSX.utils.sheet_to_json(wb.Sheets.README, { header: 1, raw: true, defval: null })) : null
  const ignored = []
  const page = opts.page ? TEMPLATE_PAGES[opts.page] : null
  if (page) {
    const keep = new Set(pageImportSheets(opts.page))
    const known = new Set(ALL_SHEETS.flatMap((d) => [d.name, ...(d.aliases || [])]).filter((n) => n !== 'README'))
    for (const n of [...wb.SheetNames]) {
      if (!known.has(n) || keep.has(n)) continue
      ignored.push(n)
      delete wb.Sheets[n]
      wb.SheetNames = wb.SheetNames.filter((x) => x !== n)
    }
  }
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
  if (!ALL_SHEETS.some((s) => s.name !== 'README' && getWs(wb, s))) {
    notices.push({ level: 'warn', message: page
      ? `ไฟล์นี้ไม่มี sheet ของหน้า ${page.label} (${page.sheets.join(', ')}) กด Download Template ในหน้านี้เพื่อรับไฟล์ที่ถูกต้อง`
      : NO_KNOWN_SHEET_MESSAGE })
  }
  const found = LEGACY_SHEETS.filter((l) => present.has(norm(l.name)))
  if (found.length) {
    notices.push({ level: 'info', message: 'พบ sheet จากไฟล์เดิม (ระบบไม่อ่าน sheet เหล่านี้) ให้ย้ายข้อมูลตามนี้: ' + found.map((l) => `${l.name} → ${l.to}`).join(' · ') })
  }
  for (const [name, fn] of Object.entries(count)) {
    if (name === 'PilotTeams' && getWs(wb, SHEETS_BY.Pilot_Teams)) continue // matrix wins; it warns itself
    if (name === 'TeamStages' && getWs(wb, SHEETS_BY.SDLC_Pilot)) continue
    const probe = readSheet(wb, SHEETS_BY[name], [])
    if (probe.state === 'ok' && probe.rows.length === 0 && fn(cur) > 0) {
      warnings.push({ sheet: name, message: `sheet ${name} ไม่มีข้อมูลเลย การนำเข้าจะลบรายการเดิมทั้งหมดของส่วนนี้ (${fn(cur)} รายการ) ถ้าไม่ต้องการ ให้ลบ sheet นี้ออกจากไฟล์` })
    }
  }
  for (const [section, build] of Object.entries(BUILDERS)) {
    const mine = ALL_SHEETS.filter((s) => s.section === section)
    if (!mine.some((s) => getWs(wb, s))) continue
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
  const touched = Object.keys(BUILDERS).filter((k) => sections[k] || blocked.includes(k))
  return { sections, errors, warnings, notices, blocked, stamp, ignored, touched }
}
