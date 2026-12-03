// Returns the normalised href for absolute http(s) URLs, else null.
export function safeHttpUrl(url) {
  if (typeof url !== 'string') return null
  const t = url.trim()
  if (!t) return null
  try {
    const u = new URL(t)
    return u.protocol === 'http:' || u.protocol === 'https:' ? u.href : null
  } catch {
    return null
  }
}
