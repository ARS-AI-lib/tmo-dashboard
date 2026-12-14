import { bangkokDate } from '../import/stamp.js'

// Training schedule calendars. Today = Asia/Bangkok calendar date (UTC+7 fixed), injectable for tests.
export const bangkokMonthKey = (now = new Date()) => bangkokDate(now).slice(0, 7)

// monthKeys: 'yyyy-mm' of the calendars shown together.
// focus   = the current month is shown: render it larger + highlighted, today's date marked
// uniform = not shown: every month the same fixed size (no stretching to fill the row)
export function calendarLayout(monthKeys, now = new Date()) {
  const key = bangkokMonthKey(now)
  if (!(monthKeys || []).includes(key)) return { mode: 'uniform', currentKey: null, todayDay: null }
  return { mode: 'focus', currentKey: key, todayDay: Number(bangkokDate(now).slice(8, 10)) }
}
