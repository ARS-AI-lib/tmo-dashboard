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
