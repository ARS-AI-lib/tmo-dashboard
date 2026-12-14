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
  it('parses training view sub route', () => {
    expect(parseRoute('#/training')).toEqual({ page: 'training', sub: '' })
    expect(parseRoute('#/training/tech')).toEqual({ page: 'training', sub: 'tech' })
    expect(parseRoute('#/training/tech/schedule')).toEqual({ page: 'training', sub: 'tech/schedule' })
    expect(parseRoute('#/training/agile')).toEqual({ page: 'training', sub: 'agile' })
    expect(parseRoute('#/training/schedule')).toEqual({ page: 'training', sub: 'tech/schedule' }) // old link
    expect(parseRoute('#/training/all')).toEqual({ page: 'training', sub: '' }) // old link
    expect(parseRoute('#/training/bogus')).toEqual({ page: 'training', sub: '' })
    expect(parseRoute('#/pilot/schedule')).toEqual({ page: 'pilot', sub: '' })
  })
})
