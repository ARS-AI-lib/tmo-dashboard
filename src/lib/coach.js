// Training programs belong to one coach line. Stored as program.coach = 'tech' | 'agile'; a missing value means Agile coach
// (the Tech coach programs are the exception: AI for Business and any program marked 'tech').
export const COACHES = [
  { key: 'tech', label: 'Tech coach' },
  { key: 'agile', label: 'Agile coach' },
]
export const coachOf = (program) => (program?.coach === 'tech' ? 'tech' : 'agile')
export const coachLabel = (key) => COACHES.find((c) => c.key === key)?.label || COACHES[1].label
export const programsOfCoach = (programs, key) => (programs || []).filter((p) => coachOf(p) === key)
// Excel cell <-> key ('Tech coach' / 'Agile coach', case-insensitive, also 'tech' / 'agile'); blank = agile
export const coachFromLabel = (v) => {
  const t = String(v ?? '').trim().toLowerCase()
  if (!t) return 'agile'
  if (t === 'tech coach' || t === 'tech') return 'tech'
  if (t === 'agile coach' || t === 'agile') return 'agile'
  return null
}
// a copy of `training` that only holds the programs of one coach (everything else, e.g. holidays, kept)
export const trainingOfCoach = (training, key) => ({ ...training, programs: programsOfCoach(training?.programs, key) })
