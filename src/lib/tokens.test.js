import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const HERE = dirname(fileURLToPath(import.meta.url))
const STYLES = join(HERE, '..', 'styles')
const read = (f) => readFileSync(join(STYLES, f), 'utf8')

const TOKENS = 'tokens.css'
// ไฟล์ CSS ที่ใช้ token + ต้องตามกฎ class prefix (ยกเว้น tokens.css เอง)
const CLASS_FILES = ['base', 'pages', 'report', 'training', 'manage']

// var ที่ถูก set จาก inline style ใน JSX (ไม่ได้ประกาศใน tokens.css) — ยกเว้นจาก test 1
const INLINE_VARS = new Set(['--c', '--c2', '--cs'])

// class เก่าที่ไม่ขึ้นต้น .tmo- และ JSX ยังใช้อยู่ — baseline แช่แข็ง (ห้าม rename)
// class ใหม่ทุกตัวต้องขึ้นต้น .tmo- (เพิ่มเข้า allowlist ไม่ได้)
export const CLASS_ALLOW = {
  base: ['.on'],
  pages: [
    '.acc', '.arrow', '.b0', '.b1', '.b2', '.b3', '.b4', '.big', '.c', '.chip',
    '.dl', '.dn', '.frac', '.good', '.hb', '.hero', '.i', '.ind', '.lv', '.m',
    '.mat', '.meter', '.mini', '.n', '.na', '.note', '.off', '.ok', '.p', '.ph',
    '.proc', '.r', '.rank', '.rl', '.s', '.sat', '.sep', '.sum', '.t', '.team',
    '.tot', '.up', '.v', '.w', '.warn',
  ],
  report: ['.on'],
  training: [
    '.b', '.badge', '.big', '.cal', '.cals', '.cg', '.cgh', '.d', '.day', '.e',
    '.ft', '.gate', '.grow', '.h', '.hd', '.hl', '.holders', '.k', '.lg', '.n',
    '.nm', '.no', '.none', '.on', '.pic', '.pm', '.prog', '.proof', '.rel',
    '.rmh', '.sfoot', '.st', '.sub', '.top', '.ttl', '.tx', '.v', '.ver', '.wide', '.x',
  ],
  manage: [
    '.bad', '.ct', '.danger', '.dl', '.has-err', '.i', '.jf', '.link', '.n',
    '.off', '.on', '.ov', '.pri', '.sm', '.sub', '.two', '.wf',
  ],
}

// hex ที่ยังอนุญาตต่อไฟล์ — เริ่มต้น = hex เดิมทั้งหมด (baseline แช่แข็ง)
// แต่ละ task ที่ restyle ไฟล์นั้นต้องหดรายการของไฟล์นั้นจนว่าง; hex ใหม่ห้ามเข้า allowlist
export const HEX_ALLOW = {
  base: ['#fff'],
  pages: ['#c2413a', '#fff', '#eef3ff', '#8a5a0c', '#e6f4ec', '#14613f', '#2a54b3', '#fbf1de', '#7a520f'],
  report: ['#fff', '#2e7d32', '#c62828'],
  training: ['#fff', '#c3cbe0', '#26304d', '#9aa6c4', '#fbf6ea', '#6d4d0e', '#e9c9c5', '#c2413a'],
  manage: ['#fff', '#c2413a', '#c9d8f8', '#fdf3f2', '#8a6516', '#fdf5f4', '#d9b25a', '#fbf6ea', '#fbfaf4'],
}

const definitions = (css) => {
  const names = new Set()
  for (const m of css.matchAll(/--([a-z0-9-]+)\s*:/gi)) names.add('--' + m[1])
  return names
}

// var(--x) ที่ไม่มี fallback เท่านั้น (var ที่มี fallback = self-sufficient)
const usedWithoutFallback = (css) => {
  const names = new Set()
  for (const m of css.matchAll(/var\(\s*--([a-z0-9-]+)\s*\)/gi)) names.add('--' + m[1])
  return names
}

const classTokens = (css) => {
  const bare = css.replace(/\/\*[\s\S]*?\*\//g, '')
  const tokens = new Set()
  for (const m of bare.matchAll(/([^{}]+)\{/g)) {
    const selector = m[1]
    if (selector.trim().startsWith('@')) continue
    for (const m2 of selector.matchAll(/\.[A-Za-z_][\w-]*/g)) tokens.add(m2[0])
  }
  return tokens
}

const hexes = (css) =>
  [...new Set([...css.matchAll(/#[0-9a-fA-F]{3,8}\b/g)].map((m) => m[0].toLowerCase()))]

describe('design tokens + css hygiene', () => {
  it('every var() without fallback has a definition in tokens.css', () => {
    const defined = definitions(read(TOKENS))
    const missing = []
    for (const f of [TOKENS, ...CLASS_FILES.map((n) => n + '.css')]) {
      for (const name of usedWithoutFallback(read(f))) {
        if (!defined.has(name) && !INLINE_VARS.has(name)) missing.push(`${f}: ${name}`)
      }
    }
    expect(missing).toEqual([])
  })

  it('no letter-spacing in tokens/base/report/training/manage (pages allowed until restyled)', () => {
    const offenders = []
    for (const f of [TOKENS, 'base.css', 'report.css', 'training.css', 'manage.css']) {
      if (/letter-spacing/i.test(read(f))) offenders.push(f)
    }
    expect(offenders).toEqual([])
  })

  it('all new class selectors use the .tmo- prefix', () => {
    const offenders = []
    for (const f of CLASS_FILES) {
      const allow = new Set(CLASS_ALLOW[f])
      for (const tok of classTokens(read(f + '.css'))) {
        if (!tok.startsWith('.tmo-') && !allow.has(tok)) offenders.push(`${f}.css: ${tok}`)
      }
    }
    expect(offenders).toEqual([])
  })

  it('hardcoded hex colours stay inside the per-file allowlist', () => {
    const offenders = []
    for (const f of CLASS_FILES) {
      const allow = new Set(HEX_ALLOW[f].map((h) => h.toLowerCase()))
      for (const h of hexes(read(f + '.css'))) {
        if (!allow.has(h)) offenders.push(`${f}.css: ${h}`)
      }
    }
    expect(offenders).toEqual([])
  })
})
