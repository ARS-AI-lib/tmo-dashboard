import { parseRoute } from './route.js'

const ALIAS = { roadmap: 'tmoRoadmap', '': 'pilot' }
const key = (hash) => {
  const { page, sub } = parseRoute(hash)
  return page === 'manage' ? `manage/${ALIAS[sub] ?? sub}` : page
}

// Block in-app navigation only when a form is dirty and the target is a different form/page.
export function shouldBlockNavigation({ dirty, fromHash, toHash }) {
  return !!dirty && key(fromHash) !== key(toHash)
}
