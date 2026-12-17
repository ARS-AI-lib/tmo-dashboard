// View-models for Training, Wolfy roadmap and Certificate pages. Pure.
import { generateSchedule } from './schedule.js'
import { avgNormalized } from './scores.js'
import { MONTH_SHORT, thaiMonthFullBE, thaiMonthShortBE } from './thaiDate.js'

const DAY = 86400000
const r2 = (n) => Math.round((n + 1e-9) * 100) / 100
const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null)
const utc = (s) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || ''); return m ? Date.UTC(+m[1], +m[2] - 1, +m[3]) : null }
const sum = (xs) => xs.reduce((a, b) => a + b, 0)
const mean2 = (xs) => (xs.length ? r2(sum(xs) / xs.length) : null)

function monthRange(fromKey, toKey) {
  const keys = []
  let [y, m] = fromKey.split('-').map(Number)
  const [ty, tm] = toKey.split('-').map(Number)
  while (y < ty || (y === ty && m <= tm)) {
    keys.push(`${y}-${String(m).padStart(2, '0')}`)
    if (++m > 12) { m = 1; y++ }
  }
  return keys
}

function buildMonth(key, byDate, holByDate) {
  const [y, m] = key.split('-').map(Number)
  const first = Date.UTC(y, m - 1, 1)
  const days = new Date(Date.UTC(y, m, 0)).getUTCDate()
  const offset = (new Date(first).getUTCDay() + 6) % 7 // Monday-first grid
  const cells = Array(offset).fill(null)
  let count = 0
  for (let d = 1; d <= days; d++) {
    const date = `${key}-${String(d).padStart(2, '0')}`
    const batches = (byDate[date] || []).map(({ code, seats, status, conflict }) => ({ code, seats, status, conflict }))
    count += batches.filter((b) => b.status !== 'Cancelled').length
    const h = holByDate[date]
    cells.push({ day: d, date, batches, holiday: h ? { type: h.type, label: h.label } : null })
  }
  return { key, label: `${MONTH_SHORT[m - 1]} ${y}`, labelBE: thaiMonthFullBE(key), count, offset, cells }
}

const EMPTY_FOOTER = { done: 0, busiestMonth: null, seatsBooked: 0, seatsTotal: 0, holidays: 0, noClass: 0 }

// targetLearners is a non-negative integer; legacy free-text values keep working (first number in the text).
export function learnersCount(v) {
  if (typeof v === 'number') return Number.isInteger(v) && v >= 0 ? v : null
  const lm = /\d[\d,]*/.exec(String(v ?? ''))
  return lm ? parseInt(lm[0].replace(/,/g, ''), 10) : null
}
export function targetLearnersText(v) {
  if (typeof v === 'number') return Number.isInteger(v) && v >= 0 ? `${v.toLocaleString('en-US')} คน` : ''
  return String(v ?? '').trim()
}

export function trainingVM(program, globalHolidays) {
  const p = program || {}
  const sch = p.schedule || null
  const rule = sch?.rule || null
  const schedule = generateSchedule(sch, globalHolidays)
  const { batches, skipped, byMonth } = schedule

  const start = rule ? utc(rule.startDate) : null
  const end = rule ? utc(rule.endDate) : null
  const total = batches.length
  const durationWeeks = start != null && end != null && end >= start && total ? Math.ceil(((end - start) / DAY + 1) / 7) : null
  const done = batches.filter((b) => b.status === 'Done').length

  const sessions = (p.sessions || []).filter(Boolean)
  const scores = sessions.map((s) => num(s.score)).filter((x) => x != null)
  const satisfaction = scores.length
    ? {
      score: mean2(scores), max: num(p.scoreMax) || 4,
      respondents: sum(sessions.map((s) => num(s.respondents) || 0)),
      attendees: sum(sessions.map((s) => num(s.attendees) || 0)),
    }
    : null
  const learners = learnersCount(p.targetLearners)
  // ผู้เรียนเป้าหมาย (targetLearners) vs เรียนแล้ว (sum of session attendees); bar capped at 100%
  const attended = sum(sessions.map((s) => num(s.attendees) || 0))
  const progress = { attended, target: learners, pct: learners > 0 ? Math.min(100, Math.round((attended / learners) * 100)) : null }

  const journeyAll = [...(p.journey || [])].sort((a, b) => (a.stepNo ?? 0) - (b.stepNo ?? 0))
  const isGate = (j) => /decision/i.test(`${j.phase || ''} ${j.title || ''}`)
  const gateStep = journeyAll.find(isGate) || null
  const journey = journeyAll.filter((j) => !isGate(j)).map(({ id, stepNo, phase, title, description, duration, format, image }) => ({ id, stepNo, phase, title, description, duration, format, image: image || null }))

  let months = [], pages = [], footer = EMPTY_FOOTER
  if (rule && start != null && end != null && total > 0) {
    const dates = [rule.startDate, rule.endDate, ...batches.map((b) => b.date), ...skipped.map((h) => h.date)].filter((d) => utc(d) != null).sort()
    const keys = monthRange(dates[0].slice(0, 7), dates[dates.length - 1].slice(0, 7))
    const byDate = {}
    for (const b of batches) (byDate[b.date] ||= []).push(b)
    const holByDate = {}
    for (const h of [...(sch.holidays || []), ...(globalHolidays || [])]) holByDate[h.date] ||= h
    // Holidays/no-class days are painted on every displayed month (a no-class block may follow the last batch).
    // holidays = Holiday days inside the rule that displaced a batch; noClass = NoClass days in displayed months.
    const shown = Object.values(holByDate).filter((h) => keys.includes(h.date.slice(0, 7)))
    const wd = new Set(rule.weekdays || [])
    const displaced = (d) => { const t = utc(d); return t != null && t >= start && t <= end && wd.has(new Date(t).getUTCDay() || 7) }
    months = keys.map((k) => buildMonth(k, byDate, holByDate))
    for (let i = 0; i < months.length; i += 6) pages.push(months.slice(i, i + 6))
    let busiest = null
    for (const [k, c] of Object.entries(byMonth)) if (!busiest || c > busiest.count) busiest = { key: k, count: c }
    const active = batches.filter((b) => b.status !== 'Cancelled')
    footer = {
      done,
      busiestMonth: busiest && { label: thaiMonthShortBE(busiest.key), count: busiest.count },
      seatsBooked: sum(active.map((b) => num(b.seats) || 0)),
      seatsTotal: (Number(rule.totalBatches) || 0) * (Number(rule.seatsPerBatch) || 0),
      holidays: shown.filter((h) => h.type === 'Holiday' && displaced(h.date)).length,
      noClass: shown.filter((h) => h.type === 'NoClass').length,
    }
  }
  return {
    kpis: { learners, progress, durationWeeks, batches: { total, done, remaining: total - done }, satisfaction },
    journey, gate: gateStep && { id: gateStep.id, title: gateStep.title, description: gateStep.description },
    schedule, pages, months, footer,
  }
}

// 'Training & Community' deck slide: programs, sessions (rows), attendees, avg satisfaction on /4.
const isCount = (v) => Number.isInteger(v) && v >= 0

export function trainingSummaryVM(training) {
  const programs = training?.programs || []
  const cards = programs.map((p) => {
    const ss = (p.sessions || []).filter(Boolean)
    const att = ss.map((s) => num(s.attendees)).filter((x) => x != null)
    const resp = ss.map((s) => num(s.respondents)).filter((x) => x != null)
    const sc = ss.map((s) => num(s.score)).filter((x) => x != null)
    return {
      id: p.id, name: p.name, subtitle: p.subtitle || '', dateText: p.dateText || '',
      sessionCount: isCount(p.sessionsOverride) ? p.sessionsOverride : ss.length,
      attendees: att.length ? sum(att) : null,
      respondents: resp.length ? sum(resp) : null,
      score: sc.length ? { value: mean2(sc), max: num(p.scoreMax) || 4 } : null,
      sessionScores: sc,
    }
  })
  const items = programs.flatMap((p) => (p.sessions || []).filter((s) => num(s?.score) != null).map((s) => ({ score: s.score, max: num(p.scoreMax) || 4 })))
  // target learners across ALL programs: only programs with a target count on both sides (like for like)
  const withGoal = programs.map((p, i) => ({ goal: num(p.targetLearners), att: cards[i].attendees || 0 })).filter((x) => x.goal != null && x.goal > 0)
  const goal = sum(withGoal.map((x) => x.goal))
  const goalAtt = sum(withGoal.map((x) => x.att))
  return {
    kpis: {
      programs: programs.length,
      sessions: sum(cards.map((c) => c.sessionCount)),
      attendees: sum(cards.map((c) => c.attendees || 0)),
      target: { goal, attended: goalAtt, pct: goal > 0 ? Math.min(100, Math.round((goalAtt / goal) * 100)) : null, programsWithGoal: withGoal.length, programs: programs.length },
      avgScore4: avgNormalized(items),
    },
    cards,
  }
}

const STATUSES = ['Released', 'Developing', 'Upcoming']
const releaseKey = (r) => { const t = String(r ?? '').trim(); return /^(n\/a|-)?$/i.test(t) ? '' : t }
const norm = (s) => String(s ?? '').trim().toLowerCase()

export function wolfyVM(wolfy, prevWolfy) {
  const w = wolfy || {}
  const feats = w.features || []
  const prevNames = prevWolfy ? new Set((prevWolfy.features || []).map((f) => norm(f.name))) : null
  const columns = STATUSES.map((status) => {
    const fs = feats.filter((f) => f.status === status)
    const releases = []
    for (const f of fs) {
      const key = releaseKey(f.release)
      let g = releases.find((r) => r.release === key)
      if (!g) releases.push((g = { release: key, features: [] }))
      g.features.push({ id: f.id, name: f.name, description: f.description || '', quarter: f.quarter || '', isNew: prevNames ? !prevNames.has(norm(f.name)) : false })
    }
    return { status, count: fs.length, releases, target: status === 'Developing' ? fs.find((f) => f.quarter)?.quarter || null : null }
  })
  const progress = { total: 0 }
  for (const c of columns) { progress[c.status] = c.count; progress.total += c.count }
  return { current: { version: w.currentVersion || '', highlight: w.highlight || '' }, columns, progress }
}

export function certVM(certs, prevCerts) {
  const types = certs?.types || []
  const holders = certs?.holders || []
  const prevKeys = prevCerts ? new Set((prevCerts.holders || []).map((h) => `${h.typeId}|${norm(h.holder)}`)) : null
  const groups = types.map((type) => ({
    type: { id: type.id, name: type.name, provider: type.provider || '', logo: type.logo || null },
    holders: holders.filter((h) => h.typeId === type.id).map((h, i) => [h, i]).sort((a, b) => (a[0].date || '9999').localeCompare(b[0].date || '9999') || a[1] - b[1]).map(([h]) => h).map((h) => ({
      id: h.id, holder: h.holder, date: h.date || '', photo: h.photo || null, proof: h.proof || null, credentialUrl: h.credentialUrl || '',
      isNew: prevKeys ? !prevKeys.has(`${h.typeId}|${norm(h.holder)}`) : false,
    })),
  })).filter((g) => g.holders.length)
    .sort((a, b) => b.holders.length - a.holders.length || a.type.name.localeCompare(b.type.name))
  const all = groups.flatMap((g) => g.holders)
  const prov = []
  for (const g of groups) {
    let e = prov.find((x) => x.provider === g.type.provider)
    if (!e) prov.push((e = { provider: g.type.provider, count: 0, typeNames: [] }))
    e.count += g.holders.length
    e.typeNames.push(g.type.name)
  }
  prov.sort((a, b) => b.count - a.count || a.provider.localeCompare(b.provider))
  return { total: all.length, byProvider: prov, withProof: { have: all.filter((h) => h.proof?.storagePath).length, total: all.length }, groups }
}
