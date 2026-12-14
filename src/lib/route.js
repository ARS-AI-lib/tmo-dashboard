import { useEffect, useRef, useState } from 'react'
import { navigationGuard } from './navigationGuard.js'

export const PAGES = ['aiSdlc', 'pilot', 'training', 'wolfy', 'tmoRoadmap', 'certificates', 'manage']

// training views: '' (ภาพรวม, all programs) | 'tech' | 'tech/schedule' | 'agile'; old links: /all -> '', /schedule -> tech/schedule
export const TRAINING_VIEWS = ['', 'tech', 'tech/schedule', 'agile']

// '#/pilot' -> {page:'pilot', sub:''}; '#/manage/downloads' -> {page:'manage', sub:'downloads'}
export function parseRoute(hash) {
  const parts = String(hash || '').replace(/^#\/?/, '').split('?')[0].split('/').filter(Boolean)
  const page = PAGES.includes(parts[0]) ? parts[0] : 'aiSdlc'
  let sub = ''
  if (page === 'manage') sub = parts.slice(1).join('/')
  else if (page === 'training') {
    if (parts[1] === 'schedule') sub = 'tech/schedule'
    else if (parts[1] === 'tech') sub = parts[2] === 'schedule' ? 'tech/schedule' : 'tech'
    else if (parts[1] === 'agile') sub = 'agile'
  }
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
