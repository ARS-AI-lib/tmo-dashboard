// Ordering rules for image replace/remove inside a section form:
// upload at pick time -> save the section -> only then delete files the saved doc no longer uses.
// A failed save never deletes anything (the old image must survive).
export function collectStoragePaths(node, out = new Set()) {
  if (node == null || typeof node !== 'object') return out
  if (Array.isArray(node)) { node.forEach((n) => collectStoragePaths(n, out)); return out }
  if (typeof node.storagePath === 'string') out.add(node.storagePath)
  Object.values(node).forEach((n) => collectStoragePaths(n, out))
  return out
}

export function imagePathDiff(base, draft) {
  const b = collectStoragePaths(base)
  const d = collectStoragePaths(draft)
  return { removed: [...b].filter((p) => !d.has(p)), added: [...d].filter((p) => !b.has(p)) }
}

// save(): performs the section write. deleteFn(path): best-effort (safeDeleteImage bound to snapshots).
export async function commitWithCleanup({ base, draft, save, deleteFn }) {
  const saved = await save()
  const { removed } = imagePathDiff(base, draft)
  const cleanupFailed = []
  for (const p of removed) {
    try { await deleteFn(p) } catch { cleanupFailed.push(p) }
  }
  return { saved, cleanupFailed }
}

// Draft abandoned: remove files uploaded during this edit and never saved.
export async function discardUploads({ base, draft, deleteFn }) {
  const { added } = imagePathDiff(base, draft)
  for (const p of added) {
    try { await deleteFn(p) } catch { /* best-effort */ }
  }
}

export function moveItem(arr, index, dir) {
  const j = index + dir
  if (j < 0 || j >= arr.length || index < 0 || index >= arr.length) return arr
  const next = arr.slice()
  ;[next[index], next[j]] = [next[j], next[index]]
  return next
}
