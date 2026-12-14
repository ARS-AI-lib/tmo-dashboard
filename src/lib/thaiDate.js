// Thai date labels. Input 'yyyy-mm-dd' (or 'yyyy-mm'). Gregorian year by default; *BE adds 543.
export const MONTH_SHORT = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.']
export const MONTH_FULL = ['มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน', 'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม']

const parts = (s) => {
  const m = /^(\d{4})-(\d{2})(?:-(\d{2}))?/.exec(s || '')
  return m ? { y: +m[1], m: +m[2] - 1, d: m[3] ? +m[3] : null } : null
}

// '2026-11-30' -> '30 พ.ย. 2026'
export function thaiShort(s) {
  const p = parts(s)
  return p && p.d ? `${p.d} ${MONTH_SHORT[p.m]} ${p.y}` : ''
}
// '2026-08-15' -> 'ส.ค. 2026'
export function thaiMonthYear(s) {
  const p = parts(s)
  return p ? `${MONTH_SHORT[p.m]} ${p.y}` : ''
}
// '2026-12' -> 'พฤศจิกายน 2569' style (full month, Buddhist era)
export function thaiMonthFullBE(s) {
  const p = parts(s)
  return p ? `${MONTH_FULL[p.m]} ${p.y + 543}` : ''
}
// '2026-12' -> 'ธ.ค. 69' (short month, 2-digit Buddhist era) as in the schedule slide footer
export function thaiMonthShortBE(s) {
  const p = parts(s)
  return p ? `${MONTH_SHORT[p.m]} ${String(p.y + 543).slice(-2)}` : ''
}
// '2026-11-30' -> '30 พ.ย. 2569' (Buddhist era) for the slide meta line
export function thaiShortBE(s) {
  const p = parts(s)
  return p && p.d ? `${p.d} ${MONTH_SHORT[p.m]} ${p.y + 543}` : ''
}

// '2026-10-07' -> '7 ต.ค. 69' (day, short month, 2-digit Buddhist year) as in the PPTX mockup meta lines
export function thaiShortBE2(s) {
  const p = parts(s)
  return p && p.d ? `${p.d} ${MONTH_SHORT[p.m]} ${String(p.y + 543).slice(-2)}` : ''
}

const WD = ['จันทร์', 'อังคาร', 'พุธ', 'พฤหัสบดี', 'ศุกร์', 'เสาร์', 'อาทิตย์']
// [1,2,3] -> 'จันทร์ถึงพุธ'; [1,3,5] -> 'จันทร์ พุธ ศุกร์'; [] -> ''
export function weekdayText(days) {
  const d = [...new Set(days || [])].filter((n) => n >= 1 && n <= 7).sort((a, b) => a - b)
  if (!d.length) return ''
  const contiguous = d.every((n, i) => i === 0 || n === d[i - 1] + 1)
  if (d.length >= 3 && contiguous) return `${WD[d[0] - 1]}ถึง${WD[d[d.length - 1] - 1]}`
  return d.map((n) => WD[n - 1]).join(' ')
}

const WD_SHORT = ['อา.', 'จ.', 'อ.', 'พ.', 'พฤ.', 'ศ.', 'ส.']
// '2026-11-30' -> 'จ.'; invalid / non-existent date -> ''
export function thaiWeekdayShort(s) {
  const p = parts(s)
  if (!p || p.d == null) return ''
  const t = new Date(Date.UTC(p.y, p.m, p.d))
  if (t.getUTCMonth() !== p.m || t.getUTCDate() !== p.d) return ''
  return WD_SHORT[t.getUTCDay()]
}
