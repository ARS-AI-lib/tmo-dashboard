// Pure helpers for editing schedule.overrides from the form. All dates are 'yyyy-mm-dd'.
import { isIsoDate, orphanOverrides, BATCH_STATUS, HOLIDAY_TYPES } from './validators.js'

const isCount = (v) => Number.isInteger(v) && v >= 0

// Returns a NEW overrides object. Only fields that differ from the generated `base` batch are kept.
// Empty text / null / the generated value remove the field; garbage is kept so the validator can flag it.
export function applyOverrideField(overrides, code, field, value, base) {
  const next = { ...(overrides || {}) }
  const o = { ...(next[code] || {}) }
  let same
  if (field === 'date') same = value === '' || value == null || value === base.date
  else if (field === 'seats') same = value == null || value === base.seats
  else if (field === 'note') same = value === '' || value == null
  else same = value === base.status
  if (same) delete o[field]
  else o[field] = value
  if (Object.keys(o).length) next[code] = o
  else delete next[code]
  return next
}

// Copy safe to feed generateSchedule while the draft still holds invalid input (the generator does not guard garbage).
export function sanitizeSchedule(schedule) {
  const overrides = {}
  for (const [code, o] of Object.entries(schedule?.overrides || {})) {
    const c = {}
    if (isIsoDate(o?.date)) c.date = o.date
    if (isCount(o?.seats)) c.seats = o.seats
    if (BATCH_STATUS.includes(o?.status)) c.status = o.status
    if (typeof o?.note === 'string' && o.note !== '') c.note = o.note
    if (Object.keys(c).length) overrides[code] = c
  }
  const holidays = (schedule?.holidays || []).filter((h) => isIsoDate(h?.date) && HOLIDAY_TYPES.includes(h?.type))
  return { ...schedule, holidays, overrides }
}

export function removeOrphanOverrides(schedule, globalHolidays) {
  const orphans = new Set(orphanOverrides(schedule, globalHolidays))
  return Object.fromEntries(Object.entries(schedule?.overrides || {}).filter(([c]) => !orphans.has(c)))
}
