// New Zealand's national public holidays, for opening hours that say "PH" (shared/src/hours.ts).
// Holidays that fall on a weekend move to the next weekday as the Holidays Act says
// (employment.govt.nz, "Public holidays and anniversary dates"). Regional anniversary days are
// left out: which one a business keeps differs, and a wrong "Closed" is no better than a wrong
// "Open".

/**
 * Matariki, set by the Te Kāhui o Matariki Public Holiday Act 2022 (always a Friday). Years after
 * the last one here have no Matariki holiday until it is added.
 */
const MATARIKI: Record<number, string> = {
  2022: '06-24',
  2023: '07-14',
  2024: '06-28',
  2025: '06-20',
  2026: '07-10',
  2027: '06-25',
  2028: '07-14',
  2029: '07-06',
  2030: '06-21',
  2031: '07-11',
  2032: '07-02',
  2033: '06-24',
  2034: '07-07',
  2035: '06-29',
}

/** A calendar day as 'YYYY-MM-DD'. Months are 1 to 12. */
function key(year: number, month: number, day: number): string {
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

/** 0 Sunday … 6 Saturday. */
function weekday(year: number, month: number, day: number): number {
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay()
}

function addDays(year: number, month: number, day: number, days: number): string {
  const date = new Date(Date.UTC(year, month - 1, day + days))
  return key(date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate())
}

/** The day of the month of the nth given weekday (0 Sunday … 6 Saturday) in a month. */
function nthWeekday(year: number, month: number, wanted: number, n: number): number {
  const first = weekday(year, month, 1)
  return 1 + ((wanted - first + 7) % 7) + (n - 1) * 7
}

/** Easter Sunday (Gregorian), as [month, day]. */
function easter(year: number): [number, number] {
  const a = year % 19
  const b = Math.floor(year / 100)
  const c = year % 100
  const d = Math.floor(b / 4)
  const e = b % 4
  const f = Math.floor((b + 8) / 25)
  const g = Math.floor((b - f + 1) / 3)
  const h = (19 * a + b - d - g + 15) % 30
  const i = Math.floor(c / 4)
  const k = c % 4
  const l = (32 + 2 * e + 2 * i - h - k) % 7
  const m = Math.floor((a + 11 * h + 22 * l) / 451)
  const month = Math.floor((h + l - 7 * m + 114) / 31)
  const day = ((h + l - 7 * m + 114) % 31) + 1
  return [month, day]
}

/** A holiday that moves to Monday when it falls on a Saturday or a Sunday (Waitangi, ANZAC). */
function mondayised(year: number, month: number, day: number): string {
  const wd = weekday(year, month, day)
  return wd === 6 ? addDays(year, month, day, 2) : wd === 0 ? addDays(year, month, day, 1) : key(year, month, day)
}

/**
 * A pair of days such as Christmas and Boxing Day: each that falls on a weekend is kept on the next
 * weekday that the other is not kept on.
 */
function mondayisedPair(year: number, month: number, first: number): string[] {
  const wd = weekday(year, month, first)
  if (wd === 5) {
    // Friday and Saturday: the second moves to Monday.
    return [key(year, month, first), addDays(year, month, first, 3)]
  }
  if (wd === 6) {
    // Saturday and Sunday: Monday and Tuesday.
    return [addDays(year, month, first, 2), addDays(year, month, first, 3)]
  }
  if (wd === 0) {
    // Sunday and Monday: the first moves to Tuesday.
    return [addDays(year, month, first, 2), key(year, month, first + 1)]
  }
  return [key(year, month, first), key(year, month, first + 1)]
}

const cache = new Map<number, Set<string>>()

/** The days New Zealand keeps as national public holidays in a year, as 'YYYY-MM-DD'. */
export function nzPublicHolidays(year: number): Set<string> {
  const known = cache.get(year)
  if (known) {
    return known
  }
  const [easterMonth, easterDay] = easter(year)
  const days = new Set<string>([
    ...mondayisedPair(year, 1, 1),
    mondayised(year, 2, 6),
    addDays(year, easterMonth, easterDay, -2),
    addDays(year, easterMonth, easterDay, 1),
    mondayised(year, 4, 25),
    key(year, 6, nthWeekday(year, 6, 1, 1)),
    key(year, 10, nthWeekday(year, 10, 1, 4)),
    ...mondayisedPair(year, 12, 25),
  ])
  if (MATARIKI[year]) {
    days.add(`${year}-${MATARIKI[year]}`)
  }
  cache.set(year, days)
  return days
}

/** Whether a calendar day ('YYYY-MM-DD') is a national public holiday in New Zealand. */
export function isNzPublicHoliday(day: string): boolean {
  return nzPublicHolidays(Number(day.slice(0, 4))).has(day)
}
