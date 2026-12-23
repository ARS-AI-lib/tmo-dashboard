import { getType } from '../shared/tier.js'
import { phaseForProgress } from '../shared/status.js'
import { agentProcessIds, normalizeProgress } from '../shared/agentUtils.js'

// Counting rules mirror agent-library DashboardTab: working set = approved && archived !== true,
// progress via normalizeProgress -> phaseForProgress, type via getType, process coverage via
// agentProcessIds (a paired sub-skill is counted like any other item, as DashboardTab does).
// SDLC stage -> dashboard phase (stage values from agent-library sdlc-migrate.cjs).
const STAGE_PHASE = {
  initiation: 'DISCOVERY',
  discovery: 'DISCOVERY',
  design: 'DEVELOPMENT',
  build: 'DEVELOPMENT',
  test: 'DEVELOPMENT',
  deployment: 'POST DEV',
  'post development': 'POST DEV',
  'post dev': 'POST DEV',
}
const PHASE_ORDER = ['DISCOVERY', 'DEVELOPMENT', 'POST DEV']
const phaseOf = (stage) => STAGE_PHASE[String(stage || '').trim().toLowerCase()] || 'DEVELOPMENT'

const idKey = (id) => String(id).split('.').map((p) => parseInt(p, 10) || 0)
const byId = (a, b) => {
  const x = idKey(a.id), y = idKey(b.id)
  return x[0] - y[0] || x[1] - y[1] || String(a.id).localeCompare(String(b.id))
}

export function summarizeAiSdlc(allAgents, processes) {
  const agents = (allAgents || []).filter((a) => a?.approvalStatus === 'approved' && a.archived !== true)
  const status = { ru: 0, pilot: 0, ip: 0, td: 0 }
  let nSkills = 0
  let readyAgents = 0
  let readySkills = 0
  const perProc = new Map() // pid -> {ru, pilot, n}
  for (const a of agents) {
    const ph = phaseForProgress(normalizeProgress(a.devProgress))
    status[ph] += 1
    const isSkill = getType(a) === 'skill'
    if (isSkill) nSkills += 1
    if (ph === 'ru') { if (isSkill) readySkills += 1; else readyAgents += 1 }
    for (const pid of new Set(agentProcessIds(a))) {
      const e = perProc.get(pid) || { ru: 0, pilot: 0, n: 0 }
      e.n += 1
      if (ph === 'ru') e.ru += 1
      if (ph === 'pilot') e.pilot += 1
      perProc.set(pid, e)
    }
  }
  const procs = [...(processes || [])].sort(byId)
  // covered = the process has at least one item that is Pilot or Ready to Use (2026-12-15; before: any item)
  const processesCovered = procs.filter((p) => { const e = perProc.get(p.id); return !!e && e.ru + e.pilot > 0 }).length

  const stageMap = new Map() // stage -> {phase, stage, best, ru, pilot}
  for (const p of procs) {
    const stage = String(p.stage || '').trim()
    if (!stage) continue
    if (!stageMap.has(stage)) stageMap.set(stage, { phase: phaseOf(stage), stage, sampleProcess: null, ru: 0, pilot: 0, score: -1 })
    const e = perProc.get(p.id)
    const s = stageMap.get(stage)
    const score = e ? e.ru + e.pilot : 0
    if (e && score > s.score) Object.assign(s, { sampleProcess: p.name || p.processName || p.id, ru: e.ru, pilot: e.pilot, score })
  }
  const stages = [...stageMap.values()]
    .sort((a, b) => PHASE_ORDER.indexOf(a.phase) - PHASE_ORDER.indexOf(b.phase)) // stable: keeps id order inside a phase
    .map(({ phase, stage, sampleProcess, ru, pilot }) => ({ phase, stage, sampleProcess, ru, pilot }))

  return {
    agents: agents.length - nSkills,
    skills: nSkills,
    processes: processesCovered,
    total: agents.length,
    status,
    stages,
    // additive (2026-12-14): older snapshots lack these, the web shows nothing then
    readyAgents,
    readySkills,
    totalProcesses: procs.length,
  }
}

// Portal downloads auto-derived from AI Library usage: agentStats.endpointClicks ("Used" in the library UI,
// includes Portfolio task adoption) per approved, non-archived item. Area = first approveArea of the item.
// Returns {items:[{name,count,area}], source}; items with no usage are left out.
// rating = 1-5 stars from agentStats r1..r5; overall covers every approved item, used or not.
const starsOf = (s) => [1, 2, 3, 4, 5].reduce((t, i) => { const c = Number(s?.[`r${i}`]); return c > 0 ? { n: t.n + c, sum: t.sum + i * c } : t }, { n: 0, sum: 0 })
const avg1 = ({ n, sum }) => (n ? Math.round((sum / n) * 10) / 10 : null)

export function summarizeDownloads(allAgents, statsById) {
  const items = []
  const all = { n: 0, sum: 0 }
  for (const a of allAgents || []) {
    if (a?.approvalStatus !== 'approved' || a.archived === true) continue
    const stat = statsById?.get ? statsById.get(a.id) : statsById?.[a.id]
    const stars = starsOf(stat)
    all.n += stars.n
    all.sum += stars.sum
    const n = stat?.endpointClicks
    if (!Number.isInteger(n) || n <= 0) continue
    const areas = (Array.isArray(a.approveArea) ? a.approveArea : []).map((x) => String(x).trim()).filter(Boolean)
    const area = areas[0] || ''
    // 'Talent' says who made the item, not where it works: keep the first other area beside it
    const talent = areas.includes('Talent') ? { talent: true, workArea: areas.find((x) => x !== 'Talent') || '' } : {}
    items.push({ name: String(a.agentName || a.name || a.id).trim(), count: n, area, ...talent, ...(a.externalSource === true && { external: true }), rating: stars.n ? { avg: avg1(stars), n: stars.n } : null })
  }
  return { items, source: 'ai-library', rating: { avg: avg1(all), n: all.n } }
}
