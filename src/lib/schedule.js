// Training schedule generator. Pure; all dates are 'yyyy-mm-dd' strings.
const EMPTY = () => ({ batches: [], skipped: [], byMonth: {} });
const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

function parse(s) {
  const m = DATE_RE.exec(s || '');
  if (!m) return null;
  const t = Date.UTC(+m[1], +m[2] - 1, +m[3]);
  const d = new Date(t);
  if (d.getUTCMonth() !== +m[2] - 1 || d.getUTCDate() !== +m[3]) return null;
  return t;
}

function fmt(t) {
  return new Date(t).toISOString().slice(0, 10);
}

function isoWeekday(t) {
  const d = new Date(t).getUTCDay();
  return d === 0 ? 7 : d;
}

export function generateSchedule(schedule, globalHolidays) {
  const rule = schedule && schedule.rule;
  if (!rule) return EMPTY();
  const start = parse(rule.startDate);
  const end = parse(rule.endDate);
  if (start === null || end === null) return EMPTY();
  const total = Number(rule.totalBatches) || 0;
  if (total <= 0) return EMPTY();
  const perDay = Math.max(1, Number(rule.batchesPerDay) || 1);
  const weekdays = rule.weekdays || [];

  const hols = [...(schedule.holidays || []), ...(globalHolidays || [])];
  const holSet = new Set(hols.map((h) => h.date));
  const skipped = hols
    .filter((h) => {
      const t = parse(h.date);
      return t !== null && t >= start && t <= end;
    })
    .map((h) => ({ date: h.date, type: h.type, label: h.label }))
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));

  const batches = [];
  const DAY = 86400000;
  for (let t = start; t <= end && batches.length < total; t += DAY) {
    const date = fmt(t);
    if (!weekdays.includes(isoWeekday(t)) || holSet.has(date)) continue;
    for (let i = 0; i < perDay && batches.length < total; i++) {
      batches.push({
        code: `B${batches.length + 1}`, date, seats: rule.seatsPerBatch,
        status: 'Scheduled', overridden: false, conflict: false, note: '',
      });
    }
  }

  const overrides = schedule.overrides || {};
  for (const b of batches) {
    const o = overrides[b.code];
    if (!o) continue;
    if (o.date !== undefined) b.date = o.date;
    if (o.seats !== undefined) b.seats = o.seats;
    if (o.status !== undefined) b.status = o.status;
    if (o.note !== undefined) b.note = o.note;
    b.overridden = true;
    b.conflict = holSet.has(b.date);
  }

  const num = (c) => parseInt(c.slice(1), 10);
  batches.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : num(a.code) - num(b.code)));

  const byMonth = {};
  for (const b of batches) {
    if (b.status === 'Cancelled') continue;
    const k = b.date.slice(0, 7);
    byMonth[k] = (byMonth[k] || 0) + 1;
  }
  return { batches, skipped, byMonth };
}
