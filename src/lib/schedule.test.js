import { describe, it, expect } from 'vitest';
import { generateSchedule } from './schedule.js';

const rule = {
  startDate: '2026-11-30', endDate: '2027-03-08', weekdays: [1, 2, 3],
  batchesPerDay: 1, totalBatches: 38, seatsPerBatch: 12,
};
const holidays = [
  { date: '2026-12-07', type: 'Holiday', label: 'H1' },
  { date: '2026-12-10', type: 'NoClass', label: 'H2' },
  { date: '2026-12-31', type: 'Holiday', label: 'H3' },
];
const mk = (over = {}, extra = {}) => ({ rule: { ...rule, ...extra }, holidays, overrides: over });

describe('generateSchedule', () => {
  it('generates 38 batches skipping holidays', () => {
    const r = generateSchedule(mk(), []);
    expect(r.batches.length).toBe(38);
    expect(r.batches[0]).toMatchObject({ code: 'B1', date: '2026-11-30', seats: 12, status: 'Scheduled', overridden: false, conflict: false, note: '' });
    expect(r.batches.some((b) => b.date === '2026-12-07')).toBe(false);
    expect(r.batches[37].date).toBe('2027-02-24');
  });
  it('stops at endDate when totalBatches not reached', () => {
    const r = generateSchedule(mk({}, { endDate: '2026-12-09' }), []);
    expect(r.batches.map((b) => b.date)).toEqual(['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-08', '2026-12-09']);
  });
  it('override moves B5 and keeps code', () => {
    const r = generateSchedule(mk({ B5: { date: '2027-01-02', seats: 5, note: 'x' } }), []);
    const b = r.batches.find((x) => x.code === 'B5');
    expect(b).toMatchObject({ date: '2027-01-02', seats: 5, note: 'x', overridden: true, conflict: false });
  });
  it('override onto holiday sets conflict', () => {
    const r = generateSchedule(mk({ B5: { date: '2026-12-10' } }), []);
    expect(r.batches.find((x) => x.code === 'B5')).toMatchObject({ date: '2026-12-10', conflict: true });
  });
  it('Cancelled batch still counted but status Cancelled', () => {
    const r = generateSchedule(mk({ B2: { status: 'Cancelled' } }), []);
    expect(r.batches.length).toBe(38);
    expect(r.batches.find((x) => x.code === 'B2').status).toBe('Cancelled');
  });
  it('byMonth excludes Cancelled', () => {
    const r = generateSchedule(mk({ B2: { status: 'Cancelled' } }, { endDate: '2026-12-02', totalBatches: 3 }), []);
    expect(r.byMonth).toEqual({ '2026-11': 1, '2026-12': 1 });
  });
  it('null rule returns empty batches', () => {
    expect(generateSchedule({ rule: null, holidays: [], overrides: {} }, [])).toEqual({ batches: [], skipped: [], byMonth: {} });
    expect(generateSchedule(null, [])).toEqual({ batches: [], skipped: [], byMonth: {} });
  });
  it('global holiday applies', () => {
    const r = generateSchedule(mk({}, { endDate: '2026-12-02' }), [{ date: '2026-12-01', type: 'Holiday', label: 'G' }]);
    expect(r.batches.map((b) => b.date)).toEqual(['2026-11-30', '2026-12-02']);
    expect(r.skipped).toContainEqual({ date: '2026-12-01', type: 'Holiday', label: 'G' });
  });
  it('batchesPerDay 2 gives shared dates', () => {
    const r = generateSchedule(mk({}, { batchesPerDay: 2, totalBatches: 3 }), []);
    expect(r.batches.map((b) => [b.code, b.date])).toEqual([['B1', '2026-11-30'], ['B2', '2026-11-30'], ['B3', '2026-12-01']]);
  });
  it('skipped lists holidays within range, sorted', () => {
    const r = generateSchedule({ rule, holidays: [holidays[2], holidays[0], { date: '2030-01-01', type: 'Holiday', label: 'far' }], overrides: {} }, [{ date: '2026-12-10', type: 'NoClass', label: 'H2' }]);
    expect(r.skipped.map((s) => s.date)).toEqual(['2026-12-07', '2026-12-10', '2026-12-31']);
  });
  it('does not mutate input', () => {
    const s = mk({ B1: { seats: 3 } });
    const copy = JSON.stringify(s);
    generateSchedule(s, []);
    expect(JSON.stringify(s)).toBe(copy);
  });
  it('ignores override for unknown code', () => {
    const r = generateSchedule(mk({ B99: { seats: 1 } }), []);
    expect(r.batches.length).toBe(38);
    expect(r.batches.every((b) => !b.overridden)).toBe(true);
  });
});
