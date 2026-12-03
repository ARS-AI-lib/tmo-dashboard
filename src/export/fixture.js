// Sample report view for the export smoke script and tests (no DOM, no Firebase).
import { SAMPLE } from '../import/template.js'
import { DEFAULT_STAGES } from '../import/sheets.js'

const stages = DEFAULT_STAGES
export const AI_SDLC = {
  agents: 120, skills: 85, processes: 41, total: 144,
  status: { ru: 60, pilot: 30, ip: 34, td: 20 },
  stages: stages.map((stage, i) => ({ phase: i < 2 ? 'DISCOVERY' : i < 4 ? 'DEVELOPMENT' : 'POST DEV', stage, sampleProcess: `2.${i + 1} Sample process for ${stage}`, ru: 8 - i, pilot: 4 + i })),
}

export const sampleView = () => ({ ...structuredClone(SAMPLE), aiSdlc: structuredClone(AI_SDLC), tmoRoadmap: null })

// a plausible earlier snapshot: smaller numbers so compare mode shows positive deltas
export function samplePrev() {
  const v = sampleView()
  v.aiSdlc.agents -= 15
  v.aiSdlc.status.ru -= 10
  v.pilot.teams[0].actualAdoption = { used: 2, total: 6 }
  v.pilot.teams = v.pilot.teams.slice(0, 4)
  v.downloads.items = v.downloads.items.map((i) => ({ ...i, count: i.count - 20 }))
  v.wolfy.features = v.wolfy.features.slice(0, 3)
  v.certificates.holders = v.certificates.holders.slice(0, 1)
  return v
}

// 1x1 PNG
export const PNG_1PX = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=='
