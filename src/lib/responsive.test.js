import { describe, it, expect } from 'vitest'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

// Guard ของ type scale + responsive: ดู "RESPONSIVE SYSTEM" ใน src/styles/base.css และ --fs-* ใน tokens.css
const HERE = dirname(fileURLToPath(import.meta.url))
const STYLES = join(HERE, '..', 'styles')
const read = (f) => readFileSync(join(STYLES, f), 'utf8')
const strip = (css) => css.replace(/\/\*[\s\S]*?\*\//g, '')
const ALL = readdirSync(STYLES).filter((f) => f.endsWith('.css'))
const NON_TOKEN = ALL.filter((f) => f !== 'tokens.css')

// breakpoint ที่ใช้ได้ (ตรงกับตารางใน base.css)
export const VIEWPORT_BP = [1100, 860, 560]
export const CONTAINER_BP = [900, 600, 599, 899] // min-width 900/600 และ max-width = ค่าก่อนหน้าหนึ่งพิกเซล

// font-size ที่ไม่ใช้ var(--fs-*) ได้ (ว่างเสมอ ถ้าจำเป็นต้องเพิ่มให้ใส่เหตุผลกำกับ)
export const FONT_SIZE_ALLOW = new Set([])

// selector ที่ min-width > 600px ได้ เพราะอยู่ใน scroll container (เลื่อนแนวนอน) โดยเจตนา
export const MIN_WIDTH_ALLOW = new Set(['.tmo-tscroll .tmo-mtable', '.tmo-hmwrap'])

// กฎที่มี width ตายตัวเกิน 600px ได้ (ว่างเสมอ)
export const WIDTH_ALLOW = new Set([])

const rules = (css) => {
  // flatten: คืน [{sel, body, at}] รวมกฎที่อยู่ใน @media/@container
  const out = []
  const bare = strip(css)
  const walk = (src, at) => {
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
      if (head.startsWith('@media') || head.startsWith('@container') || head.startsWith('@supports')) walk(body, head)
      else if (!head.startsWith('@')) out.push({ sel: head, body, at })
      i = j
    }
  }
  walk(bare, '')
  return out
}

describe('type scale', () => {
  it('tokens.css defines the whole --fs-* scale with the agreed fluid ranges', () => {
    const t = read('tokens.css')
    for (const n of ['2xs', 'xs', 'sm', 'base', 'md', 'lg', 'xl', '2xl', 'h1', 'num', 'display']) {
      expect(t, `--fs-${n}`).toMatch(new RegExp(`--fs-${n}\\s*:`))
    }
    // compact density (docs/design/system-spec.json overrides, user feedback 2026-12-14)
    expect(t).toMatch(/--fs-base:\s*13px/)
    expect(t).toMatch(/--fs-h1:\s*clamp\(20px,[^,]+,\s*24px\)/)
    expect(t).toMatch(/--fs-num:\s*clamp\(22px,[^,]+,\s*28px\)/)
    expect(t).toMatch(/--fs-display:\s*clamp\(24px,/)
    // ขนาดเล็กสุดห้ามต่ำกว่า 11px
    for (const m of t.matchAll(/--fs-(?:2xs|xs|sm|base|md|lg|xl|2xl):\s*(\d+(?:\.\d+)?)px/g)) {
      expect(Number(m[1])).toBeGreaterThanOrEqual(11)
    }
  })

  it('line-heights are safe for Thai (body >= 1.5, heading >= 1.3)', () => {
    const t = read('tokens.css')
    expect(Number(t.match(/--lh-body:\s*([\d.]+)/)[1])).toBeGreaterThanOrEqual(1.5)
    expect(Number(t.match(/--lh-head:\s*([\d.]+)/)[1])).toBeGreaterThanOrEqual(1.3)
  })

  it('control height token is the compact override (38px, System 42px), still a touch target (>= 36px)', () => {
    const h = Number(read('tokens.css').match(/--h-ctl:\s*(\d+)px/)[1])
    expect(h).toBe(38)
    expect(h).toBeGreaterThanOrEqual(36)
  })

  it('every font-size outside tokens.css uses var(--fs-*) (or the empty allowlist)', () => {
    const offenders = []
    for (const f of NON_TOKEN) {
      for (const r of rules(read(f))) {
        for (const m of r.body.matchAll(/font-size\s*:\s*([^;}]+)/g)) {
          const v = m[1].trim()
          if (!/^var\(--fs-[a-z0-9]+\)$/.test(v) && !FONT_SIZE_ALLOW.has(`${f} ${r.sel}`)) offenders.push(`${f}: ${r.sel} { font-size: ${v} }`)
        }
      }
    }
    expect(offenders).toEqual([])
  })

  it('heading-ish line-height is never below 1.3 on font sizes >= --fs-md', () => {
    // กฎที่ตั้ง line-height ต่ำกว่า 1.3 ได้เฉพาะตัวเลขล้วน (ใช้ var(--lh-num)) จึงห้ามมี literal < 1.3 ใน CSS
    const offenders = []
    for (const f of NON_TOKEN) {
      for (const r of rules(read(f))) {
        const m = r.body.match(/line-height\s*:\s*([\d.]+)\s*(;|$)/)
        if (m && Number(m[1]) < 1.3) offenders.push(`${f}: ${r.sel} line-height ${m[1]}`)
      }
    }
    expect(offenders).toEqual([])
  })
})

describe('responsive system', () => {
  it('base.css documents the breakpoint constants', () => {
    const b = read('base.css')
    for (const bp of VIEWPORT_BP) expect(b).toContain(`${bp}px`)
    expect(b).toMatch(/BP-LG/)
    expect(b).toMatch(/BP-MD/)
    expect(b).toMatch(/BP-SM/)
    expect(b).toMatch(/CQ-WIDE/)
    expect(b).toMatch(/CQ-NARROW/)
  })

  it('only the documented @media / @container breakpoints are used', () => {
    const offenders = []
    for (const f of ALL) {
      const css = strip(read(f))
      for (const m of css.matchAll(/@media[^{]*\((?:max|min)-width:\s*(\d+)px\)/g)) {
        if (!VIEWPORT_BP.includes(Number(m[1]))) offenders.push(`${f}: @media ${m[1]}px`)
      }
      for (const m of css.matchAll(/@container[^{]*\((?:max|min)-width:\s*(\d+)px\)/g)) {
        if (!CONTAINER_BP.includes(Number(m[1]))) offenders.push(`${f}: @container ${m[1]}px`)
      }
    }
    expect(offenders).toEqual([])
  })

  it('no fixed width above 600px without max-width: 100% (would overflow phones)', () => {
    const offenders = []
    for (const f of ALL) {
      for (const r of rules(read(f))) {
        for (const m of r.body.matchAll(/(?:^|[;\s])width\s*:\s*(\d+(?:\.\d+)?)px/g)) {
          if (Number(m[1]) > 600 && !/max-width\s*:\s*100%/.test(r.body) && !WIDTH_ALLOW.has(r.sel)) offenders.push(`${f}: ${r.sel} width ${m[1]}px`)
        }
        for (const m of r.body.matchAll(/min-width\s*:\s*(\d+(?:\.\d+)?)px/g)) {
          if (Number(m[1]) > 600 && !MIN_WIDTH_ALLOW.has(r.sel)) offenders.push(`${f}: ${r.sel} min-width ${m[1]}px`)
        }
      }
    }
    expect(offenders).toEqual([])
  })

  it('grid-template-columns never sums fixed px above 640px (use fr/minmax/auto-fit)', () => {
    const offenders = []
    for (const f of ALL) {
      for (const r of rules(read(f))) {
        const m = r.body.match(/grid-template-columns\s*:\s*([^;}]+)/)
        if (!m) continue
        // ตัดฟังก์ชัน (minmax/repeat/clamp/min/max) ออก เหลือเฉพาะ track px ล้วน
        const flat = m[1].replace(/(?:minmax|repeat|clamp|min|max|var|calc)\((?:[^()]|\([^()]*\))*\)/g, ' ')
        const sum = [...flat.matchAll(/(\d+(?:\.\d+)?)px/g)].reduce((s, x) => s + Number(x[1]), 0)
        if (sum > 640) offenders.push(`${f}: ${r.sel} fixed ${sum}px`)
      }
    }
    expect(offenders).toEqual([])
  })

  it('no inline fixed gridTemplateColumns in JSX (use a .tmo- class so it can collapse)', () => {
    const walk = (d) => readdirSync(d).flatMap((n) => {
      const p = join(d, n)
      return statSync(p).isDirectory() ? (n === 'export' ? [] : walk(p)) : /\.jsx$/.test(n) ? [p] : []
    })
    const offenders = walk(join(HERE, '..')).filter((p) => /gridTemplateColumns:\s*'/.test(readFileSync(p, 'utf8')))
    expect(offenders).toEqual([])
  })

  it('touch controls: .tmo-ib and .tmo-mb reach 40px on phones/tablets (BP-MD)', () => {
    const m = strip(read('manage.css'))
    const blk = m.slice(m.lastIndexOf('@media (max-width: 860px)'))
    // .tmo-ib = var(--h-ctl) (42px) ทุกขนาดจอ ไม่มี override ที่เล็กกว่า 40px
    expect(m).toMatch(/\.tmo-ib\s*\{[^}]*width:\s*var\(--h-ctl\);\s*height:\s*var\(--h-ctl\)/)
    expect(blk).not.toMatch(/\.tmo-ib\s*\{[^}]*(width|height):\s*(?:[0-3]\d)px/)
    expect(blk).toMatch(/\.tmo-mb[^{]*\{[^}]*min-height:\s*40px/)
  })
})
