import { satisfactionLevel } from './scores.js'

export const SAT_WORD = { good: 'ดีมาก', ok: 'ดี', warn: 'ควรปรับ' }

// คะแนนความพึงพอใจ -> {level, word} หรือ null ถ้าไม่มีคะแนน
export function satChip(score, max) {
  const s = Number(score)
  const m = Number(max)
  if (score == null || !Number.isFinite(s) || !(m > 0)) return null
  const level = satisfactionLevel({ score: s, max: m })
  return { level, word: SAT_WORD[level] }
}

// สีของตัวเลขคะแนนความพึงพอใจ (ใช้ที่เดียวกันทุกหน้า): ดีมาก = เขียว --st-ready, ดี = น้ำเงิน --accent, ควรปรับ = --watch-fg, ไม่มีข้อมูล = --tx2 (muted)
export const satTone = (level) => `tmo-sat-num ${['good', 'ok', 'warn'].includes(level) ? level : 'tmo-sat-none'}`

// อัตราส่วนเป็น % (ปัดหนึ่งตำแหน่ง) หรือ null
export function ratioPct(part, whole) {
  if (part == null || !(whole > 0)) return null
  return Math.round((part / whole) * 1000) / 10
}
