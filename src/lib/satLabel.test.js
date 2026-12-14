import { describe, it, expect } from 'vitest'
import { satChip, ratioPct, SAT_WORD } from './satLabel.js'

describe('satChip', () => {
  it('maps score/max to the shared satisfaction level and Thai word', () => {
    expect(satChip(3.7, 4)).toEqual({ level: 'good', word: SAT_WORD.good })
    expect(satChip(3.3, 4)).toEqual({ level: 'ok', word: 'ดี' })
    expect(satChip(2.5, 4)).toEqual({ level: 'warn', word: 'ควรปรับ' })
  })
  it('returns null without a usable score or max', () => {
    expect(satChip(null, 4)).toBeNull()
    expect(satChip('x', 4)).toBeNull()
    expect(satChip(3, 0)).toBeNull()
  })
})

describe('ratioPct', () => {
  it('rounds to one decimal', () => {
    expect(ratioPct(1, 3)).toBe(33.3)
    expect(ratioPct(30, 40)).toBe(75)
  })
  it('null when whole is missing or zero', () => {
    expect(ratioPct(3, 0)).toBeNull()
    expect(ratioPct(null, 10)).toBeNull()
  })
})

import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { satTone } from './satLabel.js'

describe('satTone (colour class of a satisfaction number)', () => {
  it('maps each level to its tone class, null otherwise', () => {
    expect(satTone('good')).toBe('tmo-sat-num good')
    expect(satTone('ok')).toBe('tmo-sat-num ok')
    expect(satTone('warn')).toBe('tmo-sat-num warn')
    expect(satTone(undefined)).toBe('tmo-sat-num tmo-sat-none')
    expect(satTone('bogus')).toBe('tmo-sat-num tmo-sat-none')
  })
})

describe('every place that renders a satisfaction value uses the shared helper', () => {
  const root = join(dirname(fileURLToPath(import.meta.url)), '..')
  const src = (f) => readFileSync(join(root, f), 'utf8')
  it('Pilot, Training all-programs card/KPI and KpiRow call satTone', () => {
    expect(src('pages/PilotPage.jsx')).toMatch(/satTone\(t\.satisfaction\.level\)/)
    expect(src('pages/TrainingAll.jsx')).toMatch(/satTone\(chip\?\.level\)/)
    expect(src('pages/TrainingAll.jsx')).toMatch(/sat: true/)
    expect(src('pages/TrainingOverview.jsx')).toMatch(/sat: true/)
    expect(src('components/KpiRow.jsx')).toMatch(/satTone\(k\.chip\?\.level\)/)
  })
  it('no stale ink-coloured satisfaction number class remains', () => {
    expect(src('styles/pages.css')).not.toMatch(/tmo-sat-score/)
    expect(src('pages/PilotPage.jsx')).not.toMatch(/tmo-sat-score/)
  })
  it('tone colours: good = --st-ready, ok = --accent, warn = --watch-fg, none = --tx2, all bold', () => {
    const css = src('styles/pages.css')
    expect(css).toMatch(/\.tmo-sat-num\s*\{[^}]*font-weight:\s*var\(--fw-bold\)/)
    expect(css).toMatch(/\.tmo-sat-num\.good\s*\{[^}]*color:\s*var\(--st-ready\)/)
    expect(css).toMatch(/\.tmo-sat-num\.ok\s*\{[^}]*color:\s*var\(--accent\)/)
    expect(css).toMatch(/\.tmo-sat-num\.warn\s*\{[^}]*color:\s*var\(--watch-fg\)/)
    expect(css).toMatch(/\.tmo-sat-num\.tmo-sat-none\s*\{[^}]*color:\s*var\(--tx2\)/)
  })
})
