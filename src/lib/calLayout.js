import { bangkokDate } from '../import/stamp.js'

// Training schedule calendars. Today = Asia/Bangkok calendar date (UTC+7 fixed), injectable for tests.
export const bangkokMonthKey = (now = new Date()) => bangkokDate(now).slice(0, 7)

// Grid: equal-width month columns, at most CAL_MAX_COLS per row, wrapping to the next row.
// CSS (training.css .cals) mirrors calendarColumns(): each track is max(CAL_MIN_PX, one third of the width), auto-fill.
export const CAL_MIN_PX = 272
export const CAL_GAP_PX = 20
export const CAL_MAX_COLS = 3

// Columns that fit a container of this width (1..3).
export function calendarColumns(containerPx) {
  const w = Number(containerPx) || 0
  const n = Math.floor((w + CAL_GAP_PX) / (CAL_MIN_PX + CAL_GAP_PX))
  return Math.max(1, Math.min(CAL_MAX_COLS, n))
}

// monthKeys: 'yyyy-mm' of the calendars shown together.
// The current month (if shown) is highlighted and today's date marked; it keeps the same size as the others.
export function calendarLayout(monthKeys, now = new Date()) {
  const key = bangkokMonthKey(now)
  if (!(monthKeys || []).includes(key)) return { currentKey: null, todayDay: null }
  return { currentKey: key, todayDay: Number(bangkokDate(now).slice(8, 10)) }
}
