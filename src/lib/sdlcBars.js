// Overview "ความคืบหน้าตาม SDLC stage" view helper (design: canvas-v2 Main.dc.html Row B).
// phases: overviewVM(...).phases = [{ phase, items:[{ stage, sampleProcess, ru, pilot }] }]
// Rules (match the design's own numbers):
//  - a stage named "Deployment" is shown under DEVELOPMENT (footnote) when that phase exists
//  - N รายการ of a phase = sum of ready + pilot of its stages
//  - bar widths = ready / max and pilot / max, max = largest ready+pilot over all shown stages
//    (ONE shared count scale for every row; no background track, so length always means count)
const isDeployment = (s) => String(s || '').trim().toLowerCase() === 'deployment'
const DEV = 'DEVELOPMENT'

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
  const kept = list.filter((p) => p.items.length)
  const max = Math.max(0, ...kept.flatMap((p) => p.items.map((i) => (i.ru || 0) + (i.pilot || 0))))
  const pct = (n) => (max ? (n / max) * 100 : 0)
  const groups = kept.map((p, gi) => {
    const rows = p.items.map((i) => {
      const ready = i.ru || 0
      const pilot = i.pilot || 0
      return { stage: i.stage, process: i.sampleProcess || '', ready, pilot, readyPct: pct(ready), pilotPct: pct(pilot), label: `Ready ${ready} · Pilot ${pilot}`, empty: ready + pilot === 0 }
    })
    return { code: String(gi + 1).padStart(2, '0'), phase: p.phase, total: rows.reduce((s, r) => s + r.ready + r.pilot, 0), rows }
  })
  const rows = groups.flatMap((g) => g.rows)
  const totals = { ready: rows.reduce((a, r) => a + r.ready, 0), pilot: rows.reduce((a, r) => a + r.pilot, 0) }
  return { groups, deploymentNote, max, totals }
}
