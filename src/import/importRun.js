// Pure helpers for ImportPage: optimistic-concurrency bookkeeping and the save loop.
// `expected` is captured at PARSE time from the same data the preview was computed from, so a
// colleague's edit saved after that point makes the write fail as stale instead of being overwritten.
export const expectedFor = (section, meta) => ({ expectedUpdatedAt: meta?.[section]?.updatedAt ?? null })

export const expectedMap = (sections, meta) => Object.fromEntries(sections.map((s) => [s, expectedFor(s, meta)]))

// Saves each chosen section in order. A stale section is skipped (others continue); any other
// error stops the run. Returns { done, stale, failed: {section, error} | null }.
export async function runImport({ chosen, sections, expected, save, onProgress }) {
  const done = [], stale = []
  for (let i = 0; i < chosen.length; i++) {
    const s = chosen[i]
    onProgress?.(s, i + 1, chosen.length)
    try {
      await save(s, sections[s].next, expected[s] ?? { expectedUpdatedAt: null })
      done.push(s)
    } catch (e) {
      if (e?.code === 'stale') { stale.push(s); continue }
      return { done, stale, failed: { section: s, error: e } }
    }
  }
  return { done, stale, failed: null }
}
