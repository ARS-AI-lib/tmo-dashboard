// Overview "ความคืบหน้าตาม SDLC stage" view helper (design: canvas-v2 Main.dc.html Row B).
// phases: overviewVM(...).phases = [{ phase, items:[{ stage, sampleProcess, ru, pilot }] }]
// Rules (match the design's own numbers):
//  - a stage named "Deployment" is shown under DEVELOPMENT (footnote) when that phase exists
//  - N รายการ of a phase = sum of ready + pilot of its stages
//  - every row's bar is its OWN 100%: ready/(ready+pilot) then pilot/(ready+pilot) (no shared scale);
//    readyRound + pilotRound = 100 (largest remainder) for labels; rows with ready+pilot = 0 are `empty`
import { sortByStage } from './viewModels.js'
const isDeployment = (s) => String(s || '').trim().toLowerCase() === 'deployment'
const DEV = 'DEVELOPMENT'

// ready's whole-number share of sum, with pilot = 100 - ready; ties at .5 go to ready (largest remainder, so 7:1 -> 88:12)
function roundShare(ready, sum) {
  const exact = (ready / sum) * 100
  const fl = Math.floor(exact)
  const pilotExact = 100 - exact
  const pilotFl = Math.floor(pilotExact)
  const remR = exact - fl
  const remP = pilotExact - pilotFl
  return fl + pilotFl === 99 ? (remR >= remP ? fl + 1 : fl) : fl
}

export function sdlcBars(phases) {
  const list = (phases || []).map((p) => ({ phase: p.phase, items: [...(p.items || [])] }))
  const dev = list.find((p) => p.phase === DEV)
  let deploymentNote = false
  if (dev) {
    for (const p of list) {
      if (p === dev) continue
      const moved = p.items.filter((i) => isDeployment(i.stage))
      if (!moved.length) continue
      p.items = p.items.filter((i) => !isDeployment(i.stage))
      dev.items.push(...moved)
    }
    deploymentNote = dev.items.some((i) => isDeployment(i.stage))
  }
  for (const p of list) p.items = sortByStage(p.items, (i) => i.stage)
  const kept = list.filter((p) => p.items.length)
  const groups = kept.map((p, gi) => {
    const rows = p.items.map((i) => {
      const ready = i.ru || 0
      const pilot = i.pilot || 0
      const sum = ready + pilot
      const readyPct = sum ? (ready / sum) * 100 : 0
      const pilotPct = sum ? (pilot / sum) * 100 : 0
      const readyRound = sum ? roundShare(ready, sum) : 0
      const pilotRound = sum ? 100 - readyRound : 0
      const label = sum ? `Ready ${ready} จาก ${sum} (${readyRound}%) · Pilot ${pilot} (${pilotRound}%)` : 'ยังไม่มี'
      return { stage: i.stage, process: i.sampleProcess || '', ready, pilot, readyPct, pilotPct, readyRound, pilotRound, label, empty: sum === 0 }
    })
    return { code: String(gi + 1).padStart(2, '0'), phase: p.phase, total: rows.reduce((s, r) => s + r.ready + r.pilot, 0), rows }
  })
  const rows = groups.flatMap((g) => g.rows)
  const totals = { ready: rows.reduce((a, r) => a + r.ready, 0), pilot: rows.reduce((a, r) => a + r.pilot, 0) }
  return { groups, deploymentNote, totals }
}
