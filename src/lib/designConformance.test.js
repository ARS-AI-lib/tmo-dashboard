import { describe, it, expect } from 'vitest'
import { readFileSync, readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

// Conformance guard: src/styles/tokens.css must equal docs/design/system-spec.json (extracted from
// docs/design/canvas-v2/System.dc.html), and no CSS/JSX may bypass the tokens for radius / shadow / colour.
// Only font SIZES (--fs-*) are allowed to deviate from System.
const HERE = dirname(fileURLToPath(import.meta.url))
const ROOT = join(HERE, '..', '..')
const STYLES = join(ROOT, 'src', 'styles')
const SPEC = JSON.parse(readFileSync(join(ROOT, 'docs', 'design', 'system-spec.json'), 'utf8'))
const strip = (css) => css.replace(/\/\*[\s\S]*?\*\//g, '')
const read = (f) => readFileSync(join(STYLES, f), 'utf8')
const CSS_FILES = readdirSync(STYLES).filter((f) => f.endsWith('.css') && f !== 'tokens.css')
const norm = (v) => v.replace(/\s+/g, '').toLowerCase()

const tokenMap = () => {
  const out = {}
  const bare = strip(read('tokens.css'))
  for (const m of bare.matchAll(/(--[a-z0-9-]+)\s*:\s*([^;]+);/gi)) out[m[1]] = m[2].trim()
  return out
}

// flatten [{sel, body}] (รวมกฎใน @media/@container)
const rules = (css) => {
  const out = []
  const walk = (src) => {
    let i = 0
    while (i < src.length) {
      const open = src.indexOf('{', i)
      if (open < 0) break
      const head = src.slice(i, open).trim()
      let depth = 1
      let j = open + 1
      while (j < src.length && depth > 0) {
        if (src[j] === '{') depth++
        else if (src[j] === '}') depth--
        j++
      }
      const body = src.slice(open + 1, j - 1)
      if (head.startsWith('@')) walk(body)
      else out.push({ sel: head, body })
      i = j
    }
  }
  walk(strip(css))
  return out
}
const decls = (body, prop) => [...body.matchAll(new RegExp('(?:^|[;\\s])' + prop + '\\s*:\\s*([^;]+)', 'g'))].map((m) => m[1].trim())

// Effective spec = System tokens with the user-approved overrides applied (compact density, 2026-12-14).
// An override must name the System value it replaces (system: null = a token System does not have),
// so a silent change of System values or any other drift still fails.
export function effectiveSpec(spec) {
  const out = Object.fromEntries(Object.entries(spec.tokens).map(([n, d]) => [n, d.value]))
  const problems = []
  for (const [n, o] of Object.entries(spec.overrides?.tokens || {})) {
    if (!o.reason) problems.push(`${n}: override without reason`)
    if (spec.tokens[n] && norm(spec.tokens[n].value) !== norm(String(o.system))) problems.push(`${n}: override.system ${o.system} != System ${spec.tokens[n].value}`)
    if (!spec.tokens[n] && o.system != null && !/^--(fs|lh|fw)-|^--gap-sec$/.test(n)) problems.push(`${n}: not a System token, system must be null`)
    out[n] = o.value
  }
  return { values: out, problems }
}

describe('tokens.css equals System.dc.html (system-spec.json) + approved overrides', () => {
  const actual = tokenMap()
  const eff = effectiveSpec(SPEC)
  it('overrides are well-formed (reason, the System value they replace)', () => {
    expect(eff.problems).toEqual([])
    expect(Object.keys(SPEC.overrides.tokens).length).toBeGreaterThan(0)
  })
  it('effectiveSpec applies an override and still flags a wrong System value', () => {
    const spec = { tokens: { '--a': { value: '1px' } }, overrides: { tokens: { '--a': { value: '2px', system: '1px', reason: 'r' }, '--b': { value: '3px', system: null, reason: 'r' } } } }
    expect(effectiveSpec(spec)).toEqual({ values: { '--a': '2px', '--b': '3px' }, problems: [] })
    spec.overrides.tokens['--a'].system = '9px'
    expect(effectiveSpec(spec).problems).toHaveLength(1)
  })
  it.each(Object.entries(eff.values))('%s', (name, value) => {
    expect(actual[name], `${name} missing from tokens.css`).toBeDefined()
    expect(norm(actual[name])).toBe(norm(value))
  })

  it('tokens.css defines nothing beyond the spec + overrides + the type scale (no near-duplicate tokens)', () => {
    const allowed = SPEC.allowedExtraTokens
    const extra = Object.keys(actual).filter(
      (n) => !SPEC.tokens[n] && !SPEC.overrides.tokens[n] && !allowed.names.includes(n) && !allowed.prefixes.some((p) => n.startsWith(p)),
    )
    expect(extra).toEqual([])
  })

  it('--gap-sec is a step of the System 8px base (8 / 16 / 24)', () => {
    expect(['8px', '16px', '24px']).toContain(actual['--gap-sec'])
  })
})

describe('CSS uses tokens, never literals, for radius / shadow / colour', () => {
  const RADIUS_OK = /^(0|50%|inherit|var\(--r-(card|tile|ctl|sm|seg|xs|pill)\))$/
  it('border-radius = 0, 50%, or a var(--r-*) token', () => {
    const bad = []
    for (const f of CSS_FILES) {
      for (const r of rules(read(f))) {
        for (const v of decls(r.body, 'border-radius')) {
          const parts = v.replace(/\s*!important/, '').match(/var\([^)]*\)|\S+/g) || []
          for (const p of parts) if (!RADIUS_OK.test(p)) bad.push(`${f}: ${r.sel} { border-radius: ${v} }`)
        }
      }
    }
    expect(bad).toEqual([])
  })

  it('box-shadow = none or var(--shadow-*)', () => {
    const bad = []
    for (const f of CSS_FILES) {
      for (const r of rules(read(f))) {
        for (const v of decls(r.body, 'box-shadow')) {
          const parts = v.split(',').map((s) => s.trim())
          if (!(v === 'none' || parts.every((p) => /^var\(--shadow-[a-z-]+\)$/.test(p)))) bad.push(`${f}: ${r.sel} { box-shadow: ${v} }`)
        }
      }
    }
    expect(bad).toEqual([])
  })

  it('no rgb()/rgba()/hsl() literal outside tokens.css', () => {
    const bad = []
    for (const f of CSS_FILES) {
      const m = strip(read(f)).match(/\b(rgba?|hsla?)\(/g)
      if (m) bad.push(`${f}: ${m.length}`)
    }
    expect(bad).toEqual([])
  })

  it('cards (radius --r-card) take their border from --line2, never --line (control colour)', () => {
    const bad = []
    for (const f of CSS_FILES) {
      for (const r of rules(read(f))) {
        if (!/var\(--r-card\)/.test(r.body)) continue
        for (const v of decls(r.body, 'border')) if (/var\(--line\)/.test(v)) bad.push(`${f}: ${r.sel} { border: ${v} }`)
      }
    }
    expect(bad).toEqual([])
  })

  it('no left-edge colour stripe (border-left with a width on a coloured rule)', () => {
    const bad = []
    for (const f of CSS_FILES) {
      for (const r of rules(read(f))) {
        for (const v of decls(r.body, 'border-left')) if (/^\d+(\.\d+)?px\s+solid\s+var\(--(?!line)/.test(v)) bad.push(`${f}: ${r.sel} { border-left: ${v} }`)
      }
    }
    expect(bad).toEqual([])
  })

  it('--mu (labels colour, fails AA) is never a text colour except decorative separators', () => {
    const ALLOW = new Set(['.tmo-np-sep', '.tmo-mat .arrow', '.tmo-pair'])
    const bad = []
    for (const f of CSS_FILES) {
      for (const r of rules(read(f))) {
        for (const v of decls(r.body, 'color')) {
          if (/var\(--mu\)/.test(v) && !r.sel.split(',').every((s) => ALLOW.has(s.trim()))) bad.push(`${f}: ${r.sel}`)
        }
      }
    }
    expect(bad).toEqual([])
  })

  it('JSX/JS has no inline borderRadius / boxShadow / colour literal', () => {
    const walk = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
      const p = join(dir, e.name)
      if (e.isDirectory()) return e.name === 'export' ? [] : walk(p)
      return /\.jsx$/.test(e.name) ? [p] : []
    })
    const bad = []
    for (const p of walk(join(ROOT, 'src'))) {
      const s = readFileSync(p, 'utf8')
      if (/borderRadius|boxShadow|backgroundColor\s*:\s*['"]#|color\s*:\s*['"]#/.test(s)) bad.push(p.replace(ROOT, ''))
    }
    expect(bad).toEqual([])
  })
})
