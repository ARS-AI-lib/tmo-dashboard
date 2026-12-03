import { describe, it, expect } from 'vitest'
import { parseRoute } from './route.js'

describe('parseRoute', () => {
  it('defaults to aiSdlc', () => {
    expect(parseRoute('')).toEqual({ page: 'aiSdlc', sub: '' })
    expect(parseRoute('#/nope')).toEqual({ page: 'aiSdlc', sub: '' })
    expect(parseRoute(undefined)).toEqual({ page: 'aiSdlc', sub: '' })
  })
  it('parses pages', () => {
    expect(parseRoute('#/pilot')).toEqual({ page: 'pilot', sub: '' })
    expect(parseRoute('#/certificates')).toEqual({ page: 'certificates', sub: '' })
    expect(parseRoute('#tmoRoadmap')).toEqual({ page: 'tmoRoadmap', sub: '' })
  })
  it('parses manage sub route', () => {
    expect(parseRoute('#/manage/downloads')).toEqual({ page: 'manage', sub: 'downloads' })
    expect(parseRoute('#/manage')).toEqual({ page: 'manage', sub: '' })
  })
})
