import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const HERE = dirname(fileURLToPath(import.meta.url))
const STYLES = join(HERE, '..', 'styles')
const read = (f) => readFileSync(join(STYLES, f), 'utf8')

const TOKENS = 'tokens.css'
// ไฟล์ CSS ที่ใช้ token + ต้องตามกฎ class prefix (ยกเว้น tokens.css เอง)
const CLASS_FILES = ['base', 'pages', 'report', 'training', 'manage', 'import', 'export']

// var ที่ถูก set จาก inline style ใน JSX (ไม่ได้ประกาศใน tokens.css) — ยกเว้นจาก test 1
const INLINE_VARS = new Set([])

// class ที่ประกาศซ้ำข้ามไฟล์ได้ (ควรว่างเสมอ — ย้ายไป base.css หรือเปลี่ยนชื่อแทน)
export const DUP_ALLOW = new Set([])

// selector ที่ใส่ letter-spacing ได้ (ข้อความอังกฤษคงที่เท่านั้น ห้ามใช้กับข้อความที่อาจเป็นไทย)
export const TRACKING_ALLOW = new Set(['.tmo-eyebrow-en'])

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
  report: ['.on', '.cmp'],
  training: [
    '.b', '.badge', '.big', '.cal', '.cals', '.cg', '.cgh', '.d', '.day', '.e',
    '.ft', '.gate', '.grow', '.h', '.hd', '.hl', '.holders', '.k', '.lg', '.n',
    '.nm', '.no', '.none', '.on', '.pic', '.pm', '.prog', '.proof', '.rel',
    '.rmh', '.sfoot', '.st', '.sub', '.top', '.ttl', '.tx', '.v', '.ver', '.wide', '.x',
  ],
  import: ['.add', '.del', '.err', '.info', '.k', '.link', '.mod', '.off', '.ok', '.over', '.pri', '.v'],
  export: ['.off'],
  manage: [
    '.bad', '.ct', '.danger', '.dl', '.has-err', '.i', '.jf', '.link', '.n',
    '.off', '.on', '.ov', '.pri', '.sm', '.sub', '.two', '.wf',
  ],
}

// hex ที่ยังอนุญาตต่อไฟล์ — เริ่มต้น = hex เดิมทั้งหมด (baseline แช่แข็ง)
// แต่ละ task ที่ restyle ไฟล์นั้นต้องหดรายการของไฟล์นั้นจนว่าง; hex ใหม่ห้ามเข้า allowlist
export const HEX_ALLOW = {
  base: [],
  pages: [],
  report: [],
  training: [],
  manage: [],
  import: [],
  export: [],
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

  it('no letter-spacing outside the English-only allowlist (Thai text must not be tracked)', () => {
    const offenders = []
    for (const f of [TOKENS, ...CLASS_FILES.map((n) => n + '.css')]) {
      const bare = read(f).replace(/\/\*[\s\S]*?\*\//g, '')
      for (const m of bare.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
        const decl = m[2].match(/letter-spacing\s*:\s*([^;}]+)/i)
        if (!decl || /^0(px|em)?$/.test(decl[1].trim())) continue
        const sels = m[1].split(',').map((x) => x.trim())
        if (!sels.every((x) => TRACKING_ALLOW.has(x))) offenders.push(`${f}: ${m[1].trim()}`)
      }
    }
    expect(offenders).toEqual([])
  })

  it('a .tmo- class is defined in only one CSS file (no cross-file collisions)', () => {
    const seen = {}
    for (const f of CLASS_FILES) {
      const css = read(f + '.css').replace(/\/\*[\s\S]*?\*\//g, '')
      let depth = 0
      let buf = ''
      for (const ch of css) {
        if (ch === '{') {
          if (depth === 0 && !buf.trim().startsWith('@')) {
            for (const sel of buf.split(',')) {
              // กำหนดนิยามเฉพาะ .tmo-x เปล่า (+ descendant/child); modifier เช่น .tmo-x.on ไม่นับ
              const m = sel.trim().match(/^(\.tmo-[\w-]+)(?=$|[\s>+~])/)
              if (m) (seen[m[1]] ??= new Set()).add(f)
            }
          }
          depth++
          buf = ''
        } else if (ch === '}') {
          depth--
          buf = ''
        } else if (depth === 0) buf += ch
      }
    }
    const dups = Object.entries(seen)
      .filter(([cls, files]) => files.size > 1 && !DUP_ALLOW.has(cls))
      .map(([cls, files]) => `${cls}: ${[...files].join(', ')}`)
    expect(dups).toEqual([])
  })

  const hexOf = (name) => {
    const m = read(TOKENS).match(new RegExp('--' + name + '\\s*:\\s*(#[0-9a-fA-F]{6})\\b'))
    if (!m) throw new Error('token not found: --' + name)
    return m[1]
  }
  const lum = (hex) => {
    const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
      .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]
  }
  const ratio = (a, b) => {
    const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p)
    return (x + 0.05) / (y + 0.05)
  }
  // คู่สีข้อความจริงที่แอปใช้ (ค่าสีเป็นค่า System ตรงตัว; คู่ที่ System เองไม่ผ่าน AA ถูกจัดการด้วยการเลือก token ข้อความ ดู CLAUDE.md ข้อ 7)
  const PAIRS = [
    // ink / secondary text บนทุกพื้น
    ['tx', 'sf'], ['tx', 'bg'], ['tx', 'sf2'], ['tx', 'accent-soft'], ['tx', 'h0'], ['tx', 'h3'], ['tx', 'ok-bg'], ['tx', 'bad-bg'], ['tx', 'watch-bg'],
    ['tx2', 'sf'], ['tx2', 'bg'], ['tx2', 'sf2'], ['tx2', 'h0'], ['tx2', 'accent-soft'],
    // heat bins ที่ผ่าน 4.5 ตาม System
    ['hf1', 'h1'], ['hf2', 'h2'], ['hf4', 'h4'],
    // semantic บนพื้นขาว (ข้อความดีขึ้น = --st-ready, ข้อความ error = --bad)
    ['st-ready', 'sf'], ['st-ready', 'sf2'], ['st-ready', 'bg'], ['bad', 'sf'],
    ['accent', 'sf'], ['accent', 'accent-soft'], ['accent', 'bg'], ['watch-fg', 'watch-bg'], ['watch-fg', 'sf'], ['watch-fg', 'gate-bg'],
    ['chip-new-fg', 'chip-new-bg'], ['chip-new-fg', 'accent-soft'],
    ['purple-deep', 'purple-bg'], ['purple-tx', 'purple-bg'], ['purple', 'sf'], ['purple-deep', 'sf'],
    ['sf', 'accent'], ['sf', 'navy'], ['navy', 'accent-soft'], ['navy', 'sf'], ['sf', 'st-ready'], ['sf', 'st-pilot'],
  ]
  it.each(PAIRS)('contrast --%s on --%s is at least 4.5:1 (WCAG AA)', (fg, bg) => {
    expect(ratio(hexOf(fg), hexOf(bg))).toBeGreaterThanOrEqual(4.5)
  })

  // คู่ที่ System กำหนดแต่ไม่ถึง 4.5: ใช้ได้กับ large text เท่านั้น (>= 18.66px ตัวหนา หรือ >= 24px = ต้องถึง 3:1)
  // .tmo-cell ใช้ --fs-2xl (20px) + --fw-bold สำหรับค่าในช่อง heatmap
  const LARGE_PAIRS = [['hf0', 'h0'], ['hf3', 'h3']]
  it.each(LARGE_PAIRS)('large-text contrast --%s on --%s is at least 3:1 (heat cell value, 20px bold)', (fg, bg) => {
    expect(ratio(hexOf(fg), hexOf(bg))).toBeGreaterThanOrEqual(3)
    const css = read('pages.css')
    expect(css).toMatch(/\.tmo-cell\s*\{[^}]*font-size:\s*var\(--fs-2xl\)/)
    expect(Number(read(TOKENS).match(/--fs-2xl:\s*(\d+)px/)[1])).toBeGreaterThanOrEqual(19)
  })

  // ค่า System ที่ห้ามใช้เป็นข้อความเลย เพราะต่ำกว่า 3:1 แม้เป็น large text (--mu บนพื้นขาว 3.16, --hna-fg ถูกตัดออก)
  it('--mu is documented as non-text: below 4.5:1 on every surface', () => {
    for (const bg of ['sf', 'bg', 'sf2', 'accent-soft']) expect(ratio(hexOf('mu'), hexOf(bg))).toBeLessThan(4.5)
  })

  // ตรวจทุกกฎ CSS ที่ประกาศทั้ง background และ color เป็น token สีเรียบ: ต้อง >= 4.5 (large-text ที่ประกาศไว้ข้างบนได้ 3)
  it('every rule that sets both background and color as tokens meets AA', () => {
    const tok = {}
    for (const m of read(TOKENS).matchAll(/(--[a-z0-9-]+)\s*:\s*(#[0-9a-fA-F]{6})\s*;/g)) tok[m[1]] = m[2]
    const LARGE_OK = new Set(['.tmo-cell.b0', '.tmo-cell.b3', '.tmo-wchip-rel']) // wchip-rel = ไอคอนล้วน (non-text 3:1)
    const bad = []
    for (const f of CLASS_FILES) {
      const bare = read(f + '.css').replace(/\/\*[\s\S]*?\*\//g, '')
      for (const m of bare.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
        const bg = m[2].match(/background(?:-color)?:\s*var\((--[a-z0-9-]+)\)\s*[;}]?/)
        const fg = m[2].match(/(?:^|[;\s])color:\s*var\((--[a-z0-9-]+)\)/)
        if (!bg || !fg || !tok[bg[1]] || !tok[fg[1]]) continue
        const sel = m[1].trim()
        const r = ratio(tok[fg[1]], tok[bg[1]])
        if (r < (LARGE_OK.has(sel) ? 3 : 4.5)) bad.push(`${f}.css ${sel}: ${fg[1]} on ${bg[1]} = ${r.toFixed(2)}`)
      }
    }
    expect(bad).toEqual([])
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
