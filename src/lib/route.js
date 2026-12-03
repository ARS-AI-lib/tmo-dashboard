import { useEffect, useRef, useState } from 'react'
import { navigationGuard } from './navigationGuard.js'

export const PAGES = ['aiSdlc', 'pilot', 'training', 'wolfy', 'tmoRoadmap', 'certificates', 'manage']

export const TRAINING_VIEWS = ['schedule', 'all']

// '#/pilot' -> {page:'pilot', sub:''}; '#/manage/downloads' -> {page:'manage', sub:'downloads'}
export function parseRoute(hash) {
  const parts = String(hash || '').replace(/^#\/?/, '').split('?')[0].split('/').filter(Boolean)
  const page = PAGES.includes(parts[0]) ? parts[0] : 'aiSdlc'
  let sub = ''
  if (page === 'manage') sub = parts.slice(1).join('/')
  else if (page === 'training') sub = TRAINING_VIEWS.includes(parts[1]) ? parts[1] : ''
  return { page, sub }
}

export function useHashRoute() {
  const [route, setRoute] = useState(() => parseRoute(window.location.hash))
  const prev = useRef(window.location.hash)
  useEffect(() => {
    const on = () => {
      const to = window.location.hash
      const from = prev.current
      if (navigationGuard.evaluate(from, to) === 'block') {
        // Restore the URL without a new hashchange/history entry; the route state is never touched.
        window.history.replaceState(null, '', from || window.location.pathname + window.location.search)
        navigationGuard.notifyBlocked(to)
        return
      }
      prev.current = to
      setRoute(parseRoute(to))
    }
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])
  return route
}
