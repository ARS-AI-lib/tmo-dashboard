import { describe, it, expect } from 'vitest'
import { applyOverrideField, sanitizeSchedule, removeOrphanOverrides } from './scheduleEdit.js'
import { generateSchedule } from './schedule.js'

const base = { code: 'B1', date: '2026-12-01', seats: 12, status: 'Scheduled', note: '' }

describe('applyOverrideField', () => {
  it('stores only fields that differ from the generated value', () => {
    let o = applyOverrideField({}, 'B1', 'date', '2026-12-02', base)
    expect(o).toEqual({ B1: { date: '2026-12-02' } })
    o = applyOverrideField(o, 'B1', 'seats', 5, base)
    expect(o.B1).toEqual({ date: '2026-12-02', seats: 5 })
    o = applyOverrideField(o, 'B1', 'status', 'Done', base)
    o = applyOverrideField(o, 'B1', 'note', 'ย้ายห้อง', base)
    expect(o.B1).toEqual({ date: '2026-12-02', seats: 5, status: 'Done', note: 'ย้ายห้อง' })
  })
  it('removes a field when set back to the generated value or empty, and the code when nothing is left', () => {
    let o = { B1: { date: '2026-12-02', status: 'Done' } }
    o = applyOverrideField(o, 'B1', 'date', '2026-12-01', base)
    expect(o).toEqual({ B1: { status: 'Done' } })
    o = applyOverrideField(o, 'B1', 'status', 'Scheduled', base)
    expect(o).toEqual({})
    expect(applyOverrideField({ B1: { date: 'x' } }, 'B1', 'date', '', base)).toEqual({})
    expect(applyOverrideField({ B1: { seats: 3 } }, 'B1', 'seats', null, base)).toEqual({})
    expect(applyOverrideField({ B1: { note: 'a' } }, 'B1', 'note', '', base)).toEqual({})
  })
  it('keeps garbage so the validator can flag it, never mutates the input', () => {
    const input = { B1: { status: 'Done' } }
    const o = applyOverrideField(input, 'B1', 'date', '2026-13-45', base)
    expect(o.B1.date).toBe('2026-13-45')
    expect(input).toEqual({ B1: { status: 'Done' } })
    expect(Number.isNaN(applyOverrideField({}, 'B1', 'seats', NaN, base).B1.seats)).toBe(true)
  })
})

describe('sanitizeSchedule', () => {
  it('drops override date/seats/status values the generator cannot use', () => {
    const s = sanitizeSchedule({ rule: null, holidays: [{ date: 'x', type: 'Holiday', label: '' }, { date: '2026-12-07', type: 'Holiday', label: '' }], overrides: { B1: { date: 'zz', seats: NaN, status: 'Weird', note: 'n' }, B2: { date: '2026-12-02' } } })
    expect(s.overrides).toEqual({ B1: { note: 'n' }, B2: { date: '2026-12-02' } })
    expect(s.holidays).toEqual([{ date: '2026-12-07', type: 'Holiday', label: '' }])
  })
  it('generator is safe on sanitised garbage', () => {
    const sch = { rule: { startDate: '2026-11-30', endDate: '2026-12-31', weekdays: [1], batchesPerDay: 1, totalBatches: 3, seatsPerBatch: 10 }, holidays: [], overrides: { B1: { date: null, seats: NaN } } }
    expect(() => generateSchedule(sanitizeSchedule(sch), [])).not.toThrow()
  })
})

describe('removeOrphanOverrides', () => {
  it('removes override codes the rule no longer generates', () => {
    const sch = { rule: { startDate: '2026-11-30', endDate: '2026-12-31', weekdays: [1], batchesPerDay: 1, totalBatches: 2, seatsPerBatch: 10 }, holidays: [], overrides: { B1: { status: 'Done' }, B5: { status: 'Done' } } }
    expect(removeOrphanOverrides(sch, [])).toEqual({ B1: { status: 'Done' } })
  })
})
