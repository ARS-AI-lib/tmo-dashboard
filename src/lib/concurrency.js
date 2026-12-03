// Optimistic-concurrency helpers (pure).
export function toMillis(v) {
  if (v == null) return null
  if (typeof v === 'number') return Number.isFinite(v) ? v : null
  if (typeof v.toMillis === 'function') return v.toMillis()
  if (v instanceof Date) { const t = v.getTime(); return Number.isNaN(t) ? null : t }
  return null
}

// expected: updatedAt the form loaded (Date|null); stored: updatedAt now in Firestore.
export function isStale(expected, stored) {
  const s = toMillis(stored)
  if (s == null) return false
  const e = toMillis(expected)
  if (e == null) return true
  return e !== s
}

export const STALE_MESSAGE = 'ข้อมูลถูกแก้ไขโดยผู้อื่นแล้ว กรุณาโหลดใหม่'
export function staleError() {
  const e = new Error(STALE_MESSAGE)
  e.code = 'stale'
  return e
}
