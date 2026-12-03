import { useEffect, useState } from 'react'

export const PAGES = ['aiSdlc', 'pilot', 'training', 'wolfy', 'tmoRoadmap', 'certificates', 'manage']

// '#/pilot' -> {page:'pilot', sub:''}; '#/manage/downloads' -> {page:'manage', sub:'downloads'}
export function parseRoute(hash) {
  const parts = String(hash || '').replace(/^#\/?/, '').split('?')[0].split('/').filter(Boolean)
  const page = PAGES.includes(parts[0]) ? parts[0] : 'aiSdlc'
  return { page, sub: page === 'manage' ? parts.slice(1).join('/') : '' }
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
