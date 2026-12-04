// Merge the Deployment phase into Development for display.
// Deployment is a stage of Development, so it is not shown as its own first-column
// group when Development is present. Items keep their original order, Deployment last.
//
// phases: [{ phase, items:[{ stage, sampleProcess, ru, pilot }] }]
// returns: [{ group, items, note? }]  — note === 'deployment' when folded in.
export function mergeDeployment(phases) {
  const hasDev = phases.some((p) => p.phase === 'Development')
  const dep = phases.find((p) => p.phase === 'Deployment')
  const out = []
  for (const p of phases) {
    if (p.phase === 'Deployment') {
      if (!hasDev) out.push({ group: 'Deployment', items: [...p.items] })
      continue
    }
    if (p.phase === 'Development' && dep) {
      out.push({ group: 'Development', items: [...p.items, ...dep.items], note: 'deployment' })
      continue
    }
    out.push({ group: p.phase, items: [...p.items] })
  }
  return out
}
