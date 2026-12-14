// Generates src/export/brandAssets.js: data URLs for the PPTX export (brand logos + decorative rasters).
// Run: node scripts/gen-pptx-assets.mjs   (pure node, no dependencies; PNG encoder written by hand)
// pptxgenjs cannot draw radial/linear gradients, so the soft brand glow, the cover background and the footer
// accent line are rendered here once and embedded as small PNGs.
import { deflateSync } from 'node:zlib'
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')

const crcTable = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0 })
const crc32 = (buf) => { let c = 0xffffffff; for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0 }
const chunk = (type, data) => {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length)
  const td = Buffer.concat([Buffer.from(type), data])
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td))
  return Buffer.concat([len, td, crc])
}
// rgba: Uint8Array w*h*4 (alpha=false drops the channel -> RGB PNG)
function png(w, h, rgba, alpha) {
  const ch = alpha ? 4 : 3
  const raw = Buffer.alloc((w * ch + 1) * h)
  for (let y = 0; y < h; y++) {
    raw[y * (w * ch + 1)] = 0
    for (let x = 0; x < w; x++) for (let c = 0; c < ch; c++) raw[y * (w * ch + 1) + 1 + x * ch + c] = rgba[(y * w + x) * 4 + c]
  }
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = alpha ? 6 : 2
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))])
}
const url = (buf) => `data:image/png;base64,${buf.toString('base64')}`
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t)
const dither = (x, y) => ((x * 7 + y * 13) % 16) / 16 - 0.5 // tiny ordered dither against banding

// ---- 1. glow: top-right corner of every content slide (slide 13.33x7.5in, 1cqw = 0.1333in) ----
// CSS: circle 42cqw at right:-14cqw top:-18cqw, radial-gradient(rgba(79,141,247,.13) 0, rgba(107,79,216,.06) 45%, transparent 70%), farthest-corner
function glow() {
  const PXI = 120 // px per inch
  const X0 = 9.6, W_IN = 13.333 - X0, H_IN = 3.2 // visible part of the circle, inches
  const w = Math.round(W_IN * PXI), h = Math.round(H_IN * PXI)
  const cq = 13.333 / 100
  const cx = (93 * cq - X0) * PXI, cy = 3 * cq * PXI // circle centre (93cqw, 3cqw)
  const R = 21 * cq * PXI * Math.SQRT2 // farthest-corner radius of the gradient
  const px = new Uint8Array(w * h * 4)
  const c1 = hex('#4F8DF7'), c2 = hex('#6B4FD8')
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const t = Math.hypot(x + 0.5 - cx, y + 0.5 - cy) / R
    let a, c
    if (t >= 0.7) { a = 0; c = c2 } else if (t >= 0.45) { const u = (t - 0.45) / 0.25; a = 0.06 * (1 - u); c = c2 } else { const u = t / 0.45; a = 0.13 + (0.06 - 0.13) * u; c = mix(c1, c2, u) }
    // inside the circle only (the CSS circle is clipped by border-radius 50%)
    if (Math.hypot(x + 0.5 - cx, y + 0.5 - cy) > 21 * cq * PXI) a = 0
    const o = (y * w + x) * 4
    px[o] = c[0]; px[o + 1] = c[1]; px[o + 2] = c[2]
    px[o + 3] = Math.max(0, Math.min(255, Math.round(a * 255 + dither(x, y))))
  }
  return { buf: png(w, h, px, true), x: X0, w: W_IN, h: H_IN }
}

// ---- 2. cover background: linear-gradient(155deg,#FFF 0%,#EEF4FF 46%,#F2EDFE 100%) ----
function coverBg() {
  const w = 480, h = 270
  const px = new Uint8Array(w * h * 4)
  const ang = (155 * Math.PI) / 180
  const dx = Math.sin(ang), dy = -Math.cos(ang)
  const len = Math.abs(w * dx) + Math.abs(h * dy)
  const stops = [[0, hex('#FFFFFF')], [0.46, hex('#EEF4FF')], [1, hex('#F2EDFE')]]
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const t = Math.max(0, Math.min(1, ((x - w / 2) * dx + (y - h / 2) * dy) / len + 0.5))
    const i = t < stops[1][0] ? 0 : 1
    const u = (t - stops[i][0]) / (stops[i + 1][0] - stops[i][0])
    const c = mix(stops[i][1], stops[i + 1][1], u)
    const o = (y * w + x) * 4
    for (let k = 0; k < 3; k++) px[o + k] = Math.max(0, Math.min(255, Math.round(c[k] + dither(x, y) * 0.8)))
    px[o + 3] = 255
  }
  return png(w, h, px, false)
}

// ---- 3. cover rings: 4 concentric circles + 3 dots, gradient stroke 4F8DF7 -> 6B4FD8, svg opacity .55 ----
function rings() {
  const cq = 13.333 / 100
  const PXI = 150
  const rx0 = 59 * cq, ry0 = 7 * cq, rx1 = 100 * cq, ry1 = 56.25 * cq // region of the slide covered by this image (inches)
  const w = Math.round((rx1 - rx0) * PXI), h = Math.round((ry1 - ry0) * PXI)
  const unit = (52 / 600) * cq * PXI
  const ox = 56 * cq, oy = 6 * cq // svg origin (right:-8cqw width 52cqw -> x from 56cqw; top 6cqw)
  const toPx = (sx, sy) => [(ox + sx * (52 / 600) * cq - rx0) * PXI, (oy + sy * (52 / 600) * cq - ry0) * PXI]
  const px = new Uint8Array(w * h * 4)
  const [ccx, ccy] = toPx(330, 300)
  const c1 = hex('#4F8DF7'), c2 = hex('#6B4FD8')
  const put = (x, y, rgb, a) => {
    const o = (y * w + x) * 4
    const a0 = px[o + 3] / 255
    const a1 = a + a0 * (1 - a)
    if (a1 <= 0) return
    for (let k = 0; k < 3; k++) px[o + k] = Math.round((rgb[k] * a + px[o + k] * a0 * (1 - a)) / a1)
    px[o + 3] = Math.round(a1 * 255)
  }
  const OP = 0.55
  ;[[120, 1.5], [175, 1], [230, 1], [285, 1]].forEach(([r, sw], i) => {
    const op = (0.55 - i * 0.11) * OP
    const rpx = r * unit, half = Math.max(0.5, (sw * unit) / 2)
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const dx = x + 0.5 - ccx, dy = y + 0.5 - ccy
      const d = Math.abs(Math.hypot(dx, dy) - rpx)
      if (d > half + 1) continue
      const cover = Math.max(0, Math.min(1, half + 0.5 - d))
      if (!cover) continue
      // objectBoundingBox gradient: top-left -> bottom-right of the circle's box
      const t = Math.max(0, Math.min(1, ((dx + rpx) + (dy + rpx)) / (4 * rpx)))
      put(x, y, mix(c1, c2, t), op * cover)
    }
  })
  ;[[330, 180, 6, c1, 1], [505, 300, 5, c2, 1], [215, 465, 4, c1, 0.6]].forEach(([sx, sy, r, col, o]) => {
    const [cx, cy] = toPx(sx, sy)
    const rp = r * unit
    for (let y = Math.floor(cy - rp - 2); y <= cy + rp + 2; y++) for (let x = Math.floor(cx - rp - 2); x <= cx + rp + 2; x++) {
      if (x < 0 || y < 0 || x >= w || y >= h) continue
      const cover = Math.max(0, Math.min(1, rp + 0.5 - Math.hypot(x + 0.5 - cx, y + 0.5 - cy)))
      if (cover) put(x, y, col, OP * o * cover)
    }
  })
  return { buf: png(w, h, px, true), x: rx0, y: ry0, w: rx1 - rx0, h: ry1 - ry0 }
}

// ---- 4. footer accent line: 90deg accent -> purple, rounded ends (3cqw x .25cqw) ----
function accentLine() {
  const w = 240, h = 20
  const px = new Uint8Array(w * h * 4)
  const a = hex('#1F5BE0'), b = hex('#6B4FD8')
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const c = mix(a, b, x / (w - 1))
    const r = h / 2
    const ex = x < r ? r - x - 0.5 : x > w - r ? x - (w - r) + 0.5 : 0
    const d = Math.hypot(ex, y + 0.5 - r)
    const cover = ex ? Math.max(0, Math.min(1, r + 0.5 - d)) : 1
    const o = (y * w + x) * 4
    px[o] = c[0]; px[o + 1] = c[1]; px[o + 2] = c[2]; px[o + 3] = Math.round(255 * cover)
  }
  return png(w, h, px, true)
}

const dims = (file) => { const b = readFileSync(file); return { w: b.readUInt32BE(16), h: b.readUInt32BE(20), buf: b } }
const arise = dims(join(root, 'src/export/brand/arise.png'))
const infin = dims(join(root, 'src/export/brand/infinitas.png'))
const g = glow()
const r = rings()
const out = `// GENERATED by scripts/gen-pptx-assets.mjs. Do not edit by hand (run: node scripts/gen-pptx-assets.mjs).
// Brand logos (src/export/brand/*.png) and decorative rasters for the PPTX export as data URLs.
export const ARISE_LOGO = { data: '${url(arise.buf)}', w: ${arise.w}, h: ${arise.h} }
export const INFINITAS_LOGO = { data: '${url(infin.buf)}', w: ${infin.w}, h: ${infin.h} }
// soft brand glow, top-right corner of content slides: placed at x, y=0 (inches)
export const GLOW = { data: '${url(g.buf)}', x: ${g.x.toFixed(3)}, y: 0, w: ${g.w.toFixed(3)}, h: ${g.h.toFixed(3)} }
// cover: gradient background (full slide) and concentric rings (placed at x, y in inches)
export const COVER_BG = '${url(coverBg())}'
export const COVER_RINGS = { data: '${url(r.buf)}', x: ${r.x.toFixed(3)}, y: ${r.y.toFixed(3)}, w: ${r.w.toFixed(3)}, h: ${r.h.toFixed(3)} }
// footer accent line (accent -> purple), 3cqw x .25cqw
export const ACCENT_LINE = '${url(accentLine())}'
`
writeFileSync(join(root, 'src/export/brandAssets.js'), out)
console.log('brandAssets.js', (out.length / 1024).toFixed(0), 'KB')
