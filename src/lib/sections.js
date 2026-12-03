export const SECTIONS = ['pilot', 'training', 'wolfy', 'tmoRoadmap', 'certificates', 'downloads']

export function assertSection(section) {
  if (!SECTIONS.includes(section)) throw new Error(`Unknown section: ${section}`)
}
