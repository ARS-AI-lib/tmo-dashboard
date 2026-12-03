import { useEffect, useState } from 'react'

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
  useEffect(() => {
    const on = () => setRoute(parseRoute(window.location.hash))
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])
  return route
}
