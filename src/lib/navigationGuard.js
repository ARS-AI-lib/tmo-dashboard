// Router-level navigation guard (no imports: route.js depends on it). evaluate() is consulted by
// useHashRoute BEFORE the route state changes, so a blocked navigation never renders.
export function createNavigationGuard() {
  let fn = null
  let onBlocked = null
  let bypass = false
  return {
    set(f) { fn = f },
    setOnBlocked(f) { onBlocked = f },
    clear() { fn = null; onBlocked = null; bypass = false },
    allowOnce() { bypass = true },
    evaluate(from, to) {
      if (bypass) { bypass = false; return 'allow' }
      return fn && fn(from, to) ? 'block' : 'allow'
    },
    notifyBlocked(to) { onBlocked?.(to) },
  }
}
export const navigationGuard = createNavigationGuard()
