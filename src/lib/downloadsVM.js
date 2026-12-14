// Portal downloads view-model grouped by Area (Overview card).
// items: [{ name, count, area? }] -> { total, top3, areas (top 5 by total), otherAreasCount }
// Rules: only integer counts >= 0 are counted; blank/missing area -> NO_AREA;
// ties are broken by name (Thai locale) so output is stable.
export const NO_AREA = 'ไม่ระบุ Area'

const byCountThenName = (a, b) => b.count - a.count || String(a.name).localeCompare(String(b.name), 'th')

export function downloadsVM(downloads) {
  const items = (downloads?.items || [])
    .filter((i) => i && Number.isInteger(i.count) && i.count >= 0)
    .map((i) => ({ name: String(i.name ?? '').trim(), count: i.count, area: String(i.area ?? '').trim() }))
  const total = items.reduce((s, i) => s + i.count, 0)
  const top3 = [...items].sort(byCountThenName).slice(0, 3)
  const map = new Map()
  for (const i of items) {
    const key = i.area || NO_AREA
    if (!map.has(key)) map.set(key, [])
    map.get(key).push(i)
  }
  const all = [...map.entries()].map(([area, list]) => {
    const t = list.reduce((s, i) => s + i.count, 0)
    const best = [...list].sort(byCountThenName)[0]
    return { area, total: t, share: total ? Math.round((t / total) * 100) : 0, top: { name: best.name, count: best.count }, count: list.length }
  }).sort((a, b) => b.total - a.total || a.area.localeCompare(b.area, 'th'))
  return { total, top3, areas: all.slice(0, 5), otherAreasCount: Math.max(0, all.length - 5) }
}

// Which downloads to show: the figures derived from AI Library usage (stored in aiSdlc.downloads by the function)
// win; otherwise fall back to the hand-entered current/downloads section (older snapshots, empty library).
export function pickDownloads(view) {
  const auto = view?.aiSdlc?.downloads
  return auto?.items?.length ? auto : view?.downloads
}
