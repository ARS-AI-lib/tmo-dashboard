import { describe, it, expect } from 'vitest'
import { chunkRects, captureTechCoach, SECTIONS } from './capture.js'

describe('chunkRects', () => {
  it('splits a tall section into slide-sized chunks that cover it exactly', () => {
    const r = chunkRects({ x: 0, y: 100, width: 1000, height: 1200 }, 0.45)
    expect(r.map((c) => c.height)).toEqual([450, 450, 300])
    expect(r[0].y).toBe(100); expect(r[2].y).toBe(1000)
    expect(r.reduce((a, c) => a + c.height, 0)).toBe(1200)
  })
  it('merges a thin last sliver into the chunk before it', () => {
    const r = chunkRects({ x: 0, y: 0, width: 1000, height: 950 }, 0.45)
    expect(r.map((c) => c.height)).toEqual([450, 500])
  })
  it('a short section is one chunk; an empty box gives none', () => {
    expect(chunkRects({ x: 0, y: 0, width: 1000, height: 300 })).toHaveLength(1)
    expect(chunkRects({ x: 0, y: 0, width: 0, height: 300 })).toEqual([])
  })
})

describe('captureTechCoach (fake browser)', () => {
  it('hides the header, screenshots each section in chunks and always closes the browser', async () => {
    const calls = { style: null, shots: [], closed: false }
    const page = {
      setViewport: async () => {}, goto: async () => {},
      addStyleTag: async (o) => { calls.style = o.content },
      $: async (sel) => (sel === '#missing' ? null : { sel }),
      evaluate: async (fn, el) => (el.sel === '#overview' ? { box: { x: 0, y: 0, width: 1000, height: 400 }, breaks: [] } : { box: { x: 0, y: 500, width: 1000, height: 1000 }, breaks: [] }),
      screenshot: async (o) => { calls.shots.push(o.clip); return Buffer.from('png') },
    }
    const launch = async () => ({ newPage: async () => page, close: async () => { calls.closed = true } })
    const r = await captureTechCoach(launch, { now: () => new Date('2026-12-15T05:00:00Z') })
    expect(calls.style).toMatch(/\.masthead/)
    expect(Object.keys(r.sections)).toEqual(SECTIONS)
    expect(r.sections.overview).toHaveLength(1)
    expect(r.sections.schedule).toHaveLength(2)
    expect(r.sections.overview[0]).toBe(Buffer.from('png').toString('base64'))
    expect(r.capturedAt).toBe('2026-12-15T05:00:00.000Z')
    expect(calls.closed).toBe(true)
  })
  it('closes the browser when navigation fails', async () => {
    let closed = false
    const launch = async () => ({ newPage: async () => ({ setViewport: async () => {}, goto: async () => { throw new Error('timeout') } }), close: async () => { closed = true } })
    await expect(captureTechCoach(launch)).rejects.toThrow('timeout')
    expect(closed).toBe(true)
  })
})

describe('chunkRects with safe cut lines', () => {
  it('cuts at the last safe line in the back half of a chunk instead of mid-row', () => {
    const r = chunkRects({ x: 0, y: 0, width: 1000, height: 1100 }, 0.45, [120, 300, 420, 610, 800])
    expect(r.map((c) => [c.y, c.height])).toEqual([[0, 420], [420, 380], [800, 300]])
  })
  it('falls back to the chunk height when no safe line is in the back half', () => {
    const r = chunkRects({ x: 0, y: 0, width: 1000, height: 900 }, 0.45, [50])
    expect(r[0].height).toBe(450)
  })
})
