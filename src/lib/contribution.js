// Contribution (moved out of the AI Package SDLC stages, 2026-12-15): per team, how many items it contributed per stage.
// Section doc current/contribution = { stages, teams: [{ id, name, order, totals: { [stage]: number|null } }] }
export const CONTRIB_STAGES = ['Initiation', 'Discovery', 'Design', 'Development', 'Test', 'Deployment']
export const isContributionStage = (s) => String(s ?? '').trim().toLowerCase() === 'contribution'
const n = (v) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : 0)

export function contributionVM(contribution) {
  const stages = contribution?.stages?.length ? contribution.stages : CONTRIB_STAGES
  const teams = [...(contribution?.teams || [])].sort((a, b) => (a.order ?? 0) - (b.order ?? 0)).map((t) => {
    const totals = Object.fromEntries(stages.map((s) => [s, n(t.totals?.[s])]))
    return { id: t.id, name: t.name, totals, total: stages.reduce((a, s) => a + totals[s], 0) }
  })
  const stageTotals = Object.fromEntries(stages.map((s) => [s, teams.reduce((a, t) => a + t.totals[s], 0)]))
  const total = teams.reduce((a, t) => a + t.total, 0)
  return { stages, teams, stageTotals, total, teamCount: teams.filter((t) => t.total > 0).length }
}
