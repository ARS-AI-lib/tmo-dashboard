import { adoptionPct, heatBin, satisfactionLevel } from './scores.js'
import { diffNumber } from './compare.js'
import { DEFAULT_STAGES, pilotStages } from '../import/sheets.js'
import { bangkokDate } from '../import/stamp.js'
import { thaiShort } from './thaiDate.js'

const round1 = (n) => Math.round(n * 10) / 10
const PHASES = ['DISCOVERY', 'DEVELOPMENT', 'POST DEV']
const STATUS = [['ru', 'Ready to Use'], ['pilot', 'Pilot'], ['ip', 'In Progress'], ['td', 'To Do']]
const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null)

// Display order of SDLC stages (user-approved 2026-12-14). Unknown stage names keep their data order after the known ones.
export const STAGE_ORDER = ['Initiation', 'Discovery', 'Design', 'Build', 'Test', 'Deployment', 'Post Development']
export const stageRank = (stage) => {
  const i = STAGE_ORDER.findIndex((s) => s.toLowerCase() === String(stage || '').trim().toLowerCase())
  return i < 0 ? STAGE_ORDER.length : i
}
export const sortByStage = (items, get = (x) => x) => items.map((x, i) => [x, i]).sort((a, b) => stageRank(get(a[0])) - stageRank(get(b[0])) || a[1] - b[1]).map(([x]) => x)

const optNum = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null)

export function overviewVM(aiSdlc, downloads) {
  const a = aiSdlc || {}
  const st = a.status || {}
  const total = a.total ?? STATUS.reduce((s, [k]) => s + (st[k] || 0), 0)
  const pilotUpCount = (st.ru || 0) + (st.pilot || 0)
  const pct = (n) => (total ? round1((n / total) * 100) : 0)
  const phases = PHASES.map((phase) => ({
    phase,
    items: sortByStage((a.stages || []).filter((s) => s.phase === phase), (s) => s.stage).map(({ stage, sampleProcess, ru, pilot }) => ({ stage, sampleProcess, ru: ru || 0, pilot: pilot || 0 })),
  })).filter((p) => p.items.length)
  const items = (downloads?.items || []).filter((i) => i && num(i.count) != null)
  const sorted = [...items].sort((x, y) => y.count - x.count)
  const max = sorted[0]?.count || 0
  return {
    kpis: {
      agents: a.agents || 0, skills: a.skills || 0, processes: a.processes || 0,
      pilotUpPct: total ? Math.round((pilotUpCount / total) * 100) : 0, pilotUpCount, total,
      // fields added 2026-12-14: null on older snapshots (the page then shows nothing / no %)
      readyAgents: optNum(a.readyAgents), readySkills: optNum(a.readySkills), totalProcesses: optNum(a.totalProcesses),
      coveragePct: a.totalProcesses > 0 ? Math.round(((a.processes || 0) / a.totalProcesses) * 100) : null,
      inProgress: st.ip || 0, todo: st.td || 0,
    },
    statusBar: STATUS.map(([key, label]) => ({ key, label, count: st[key] || 0, pct: pct(st[key] || 0) })),
    phases,
    downloads: {
      total: items.reduce((s, i) => s + i.count, 0),
      top: sorted.slice(0, 5).map((i) => ({ name: i.name, count: i.count, pct: max ? (i.count / max) * 100 : 0 })),
    },
  }
}

const findTeam = (prev, t) => (prev?.teams || []).find((p) => p.id === t.id) || (prev?.teams || []).find((p) => p.name === t.name)

export function pilotVM(pilot, prevPilot) {
  const p = pilot || {}
  const rawTeams = [...(p.teams || [])].sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
  const stages = pilotStages(p.stages)
  const comparing = !!prevPilot
  const prevPct = (pt, stage) => {
    const r = (pt?.stages || []).find((s) => s.stage === stage)
    return r ? adoptionPct(num(r.using) == null ? null : r.using, r.committed) : null
  }
  // Adoption is computed from the stage rows (nothing is typed in any more):
  //   Package adoption = sum of Committed / sum of Total skills over the stages
  //   Actual adoption  = sum of Using / sum of Committed over the stages that have both numbers (same rule as the heatmap totals)
  const adoptionOf = (t) => {
    let committedAll = 0, totalAll = 0, using = 0, committedUsed = 0
    for (const stage of stages) {
      const r = (t?.stages || []).find((x) => x.stage === stage)
      const c = num(r?.committed), tot = num(r?.totalSkills), u = num(r?.using)
      if (c != null && tot != null && tot > 0) { committedAll += c; totalAll += tot }
      if (c != null && c > 0 && u != null) { using += u; committedUsed += c }
    }
    return {
      package: totalAll > 0 ? { committed: committedAll, total: totalAll } : null,
      actual: committedUsed > 0 ? { pct: Math.round((using / committedUsed) * 100), used: using, total: committedUsed } : null,
      packagePct: totalAll > 0 ? Math.round((committedAll / totalAll) * 100) : null,
    }
  }

  const teams = rawTeams.map((t) => {
    const pt = comparing ? findTeam(prevPilot, t) : null
    const isNew = comparing && !pt
    const { actual: a, packagePct, package: pkg } = adoptionOf(t)
    const { actual: pa, packagePct: prevPackage } = adoptionOf(pt)
    const sat = t.satisfaction && num(t.satisfaction.score) != null && t.satisfaction.max
    return {
      id: t.id, name: t.name, isNew,
      maturityBefore: t.maturityBefore, maturityAfter: t.maturityAfter,
      maturityUp: t.maturityBefore === 'Individual uses' && t.maturityAfter === 'Team uses',
      actual: a && { ...a, delta: pa ? diffNumber(a.pct, pa.pct)?.delta ?? null : null },
      packagePct, packageCounts: pkg,
      packageDelta: pt ? diffNumber(packagePct, prevPackage)?.delta ?? null : null,
      satisfaction: sat ? {
        score: t.satisfaction.score, max: t.satisfaction.max, level: satisfactionLevel(t.satisfaction),
        delta: pt?.satisfaction ? diffNumber(t.satisfaction.score, num(pt.satisfaction.score))?.delta ?? null : null,
      } : null,
    }
  })

  const heat = stages.map((stage) => ({
    stage,
    totalSkills: Math.max(0, ...rawTeams.map((t) => (t.stages || []).find((s) => s.stage === stage)?.totalSkills || 0)),
    cells: rawTeams.map((t) => {
      const r = (t.stages || []).find((s) => s.stage === stage)
      const committed = num(r?.committed)
      const using = num(r?.using)
      const pct = using == null ? null : adoptionPct(using, committed)
      const reason = pct != null ? null : committed > 0 ? 'no-data' : 'no-commit'
      const pt = comparing ? findTeam(prevPilot, t) : null
      return {
        teamId: t.id, pct, using, committed, bin: heatBin(pct), reason,
        delta: pt ? diffNumber(pct, prevPct(pt, stage))?.delta ?? null : null,
      }
    }),
  }))

  const totals = rawTeams.map((t, i) => {
    let using = 0, committed = 0
    for (const row of heat) {
      const c = row.cells[i]
      if (c.pct == null) continue // no data / no commit: excluded from both sums
      committed += c.committed
      using += c.using
    }
    const pct = adoptionPct(using, committed)
    return { teamId: t.id, pct, using, committed, bin: heatBin(pct), reason: pct == null ? 'no-commit' : null }
  })

  let leader = null, watch = null
  totals.forEach((tt, i) => {
    if (!tt.committed) return
    const name = teams[i].name
    if (!leader || tt.pct > leader.pct) leader = { name, ...tt }
    if (!watch || tt.pct <= watch.pct) watch = { name, ...tt }
  })
  const empty = heat.find((r) => r.cells.every((c) => !c.committed))
  return {
    teams, heat, totals,
    summary: {
      leader,
      emptyStage: rawTeams.length && empty ? { stage: empty.stage } : null,
      watch: watch ? { name: watch.name, using: watch.using, committed: watch.committed, pct: watch.pct } : null,
    },
  }
}

// Pilot page summary line: Agents + Skills in use for Pilot (summed by team) + the Bangkok date of the section's last update.
// updatedAt may be a Firestore Timestamp, a {seconds} object (snapshot copy) or a Date.
const asDate = (v) => (v?.toDate ? v.toDate() : v instanceof Date ? v : typeof v?.seconds === 'number' ? new Date(v.seconds * 1000) : null)
// total = sum of each team's actualAdoption.total (combined Agents + Skills in use, not split); null when no team has it.
export function pilotCommon(pilot) {
  const d = asDate(pilot?.updatedAt)
  const counted = (pilot?.teams || []).map((t) => num(t?.actualAdoption?.total)).filter((n) => n != null)
  return { total: counted.length ? counted.reduce((a, b) => a + b, 0) : null, teams: counted.length, asOf: d && !Number.isNaN(d.getTime()) ? thaiShort(bangkokDate(d)) : null }
}
