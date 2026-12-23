// Portal downloads view-model grouped by Area (Overview card).
// items: [{ name, count, area? }] -> { total, top3, areas (top 5 by total), otherAreasCount }
// Rules: only integer counts >= 0 are counted; blank/missing area -> NO_AREA;
// ties are broken by name (Thai locale) so output is stable.
export const NO_AREA = 'ไม่ระบุ Area'

const byCountThenName = (a, b) => b.count - a.count || String(a.name).localeCompare(String(b.name), 'th')

const itemRating = (r) => (r?.n > 0 ? `★ ${r.avg.toFixed(1)} (${r.n})` : 'ยังไม่มีคะแนน')

// splitTalent (web and PPTX): Talent is who made an item, so rank it under its work area and report the Talent share apart.
export function downloadsVM(downloads, { splitTalent = false } = {}) {
  // data without the field (old snapshot, hand-entered) shows no rating at all
  const rating = downloads?.rating || null
  const withRating = (r) => (rating ? { ratingText: itemRating(r) } : {})
  const items = (downloads?.items || [])
    .filter((i) => i && Number.isInteger(i.count) && i.count >= 0)
    .map((i) => ({ name: String(i.name ?? '').trim(), count: i.count, ...(i.external && { external: true }), area: String((splitTalent && i.talent ? i.workArea : i.area) ?? '').trim(), ...(splitTalent && i.talent && { talent: true }), ...withRating(i.rating) }))
  const total = items.reduce((s, i) => s + i.count, 0)
  // External skills (registered from outside the organisation) count in the total but are never ranked
  const ranked = items.filter((i) => !i.external)
  const rankedTotal = ranked.reduce((s, i) => s + i.count, 0)
  const externalTotal = total - rankedTotal
  const talentTotal = ranked.reduce((s, i) => s + (i.talent ? i.count : 0), 0)
  const talent = talentTotal > 0 ? { total: talentTotal, share: Math.round((talentTotal / rankedTotal) * 100) } : null
  const top3 = [...ranked].sort(byCountThenName).slice(0, 3)
  const map = new Map()
  for (const i of ranked) {
    const key = i.area || NO_AREA
    if (!map.has(key)) map.set(key, [])
    map.get(key).push(i)
  }
  const all = [...map.entries()].map(([area, list]) => {
    const t = list.reduce((s, i) => s + i.count, 0)
    const best = [...list].sort(byCountThenName)[0]
    return { area, total: t, share: rankedTotal ? Math.round((t / rankedTotal) * 100) : 0, top: { name: best.name, count: best.count, ...(rating && { ratingText: best.ratingText }) }, count: list.length }
  }).sort((a, b) => b.total - a.total || a.area.localeCompare(b.area, 'th'))
  const ratingText = rating?.n > 0 ? `★ ${rating.avg.toFixed(1)} จาก ${rating.n} คะแนน` : rating ? 'ยังไม่มีคะแนน' : null
  return { total, top3, areas: all.slice(0, 5), otherAreasCount: Math.max(0, all.length - 5), ...(talent && { talent }), ...(externalTotal > 0 && { externalTotal }), ...(rating && { rating, ratingText }) }
}

// Which downloads to show: the figures derived from AI Library usage (stored in aiSdlc.downloads by the function)
// win; otherwise fall back to the hand-entered current/downloads section (older snapshots, empty library).
export function pickDownloads(view) {
  const auto = view?.aiSdlc?.downloads
  return auto?.items?.length ? auto : view?.downloads
}
