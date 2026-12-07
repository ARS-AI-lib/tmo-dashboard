// Template export stamp + file name helpers (pure). Time zone is Asia/Bangkok = UTC+7 fixed.
import { TEMPLATE_PAGES } from './sheets.js'
import { MONTH_SHORT } from '../lib/thaiDate.js'
import { toMillis } from '../lib/concurrency.js'

// README rows whose column A equals STAMP_TAG are machine-readable: [STAMP_TAG, key, value]
//   exportedAt | page | section:<id> (value = ISO updatedAt at export, blank = section did not exist)
export const STAMP_TAG = 'TMO_STAMP'
const OFF = 7 * 3600 * 1000
const pad = (n) => String(n).padStart(2, '0')
const bkk = (d) => new Date(d.getTime() + OFF)

export const bangkokDate = (d = new Date()) => { const b = bkk(d); return `${b.getUTCFullYear()}-${pad(b.getUTCMonth() + 1)}-${pad(b.getUTCDate())}` }
export function formatBangkokTime(d) {
  const t = toMillis(d)
  if (t == null) return '-'
  const b = bkk(new Date(t))
  return `${b.getUTCDate()} ${MONTH_SHORT[b.getUTCMonth()]} ${b.getUTCFullYear()} ${pad(b.getUTCHours())}:${pad(b.getUTCMinutes())}`
}
export const templateFileName = (page, now = new Date()) => `TMO_${TEMPLATE_PAGES[page]?.slug || 'All'}_${bangkokDate(now)}.xlsx`

// rows to append to README
export function stampRows({ page, sections, meta, now = new Date() }) {
  return [
    [STAMP_TAG, 'exportedAt', now.toISOString()],
    [STAMP_TAG, 'page', page || 'all'],
    ...sections.map((s) => {
      const t = toMillis(meta?.[s]?.updatedAt)
      return [STAMP_TAG, `section:${s}`, t == null ? '' : new Date(t).toISOString()]
    }),
  ]
}

// array-of-arrays of the README sheet -> { exportedAt, page, sections: {id: Date|null} } | null
export function readStampRows(aoa) {
  const rows = (aoa || []).filter((r) => r && String(r[0] ?? '').trim() === STAMP_TAG)
  if (!rows.length) return null
  const date = (v) => {
    if (v instanceof Date) return v
    const d = new Date(String(v ?? '').trim())
    return String(v ?? '').trim() && !Number.isNaN(d.getTime()) ? d : null
  }
  const out = { exportedAt: null, page: null, sections: {} }
  for (const [, k, v] of rows) {
    const key = String(k ?? '').trim()
    if (key === 'exportedAt') out.exportedAt = date(v)
    else if (key === 'page') out.page = String(v ?? '').trim() || null
    else if (key.startsWith('section:')) out.sections[key.slice(8)] = date(v)
  }
  return out.exportedAt ? out : null
}

// sections whose live updatedAt is newer than the stamp -> { id: {updatedAt, updatedBy} }
export function staleSections(stamp, meta) {
  const out = {}
  if (!stamp) return out
  for (const [s, at] of Object.entries(stamp.sections || {})) {
    const live = toMillis(meta?.[s]?.updatedAt)
    if (live == null) continue
    const was = toMillis(at)
    if (was == null || live > was) out[s] = { updatedAt: meta[s].updatedAt, updatedBy: meta[s].updatedBy ?? null }
  }
  return out
}

const hasChanges = (s) => s.added.length + s.changed.length + s.removed.length > 0
// default checkbox state of a section in the import preview
export const defaultPicked = (k, sections, stale = {}) => !stale[k] && hasChanges(sections[k]) && sections[k].removed.length === 0

export const staleMessage = (info) => `ข้อมูลหน้านี้บนเว็บถูกแก้หลังจากดาวน์โหลดไฟล์ (เมื่อ ${formatBangkokTime(info.updatedAt)} โดย ${info.updatedBy || '-'}) การนำเข้าจะเขียนทับ`
