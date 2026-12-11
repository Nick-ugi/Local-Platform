// Opening hours as OpenStreetMap writes them (the first data, backend/seed/osm), read into a week
// so the apps can show them plainly and say whether a place is open now (PLACE-07). Only the common
// forms are read; anything else (months, "17:00+", sunrise) is left to be shown as written, because
// a wrong "Open now" is worse than none. Times are New Zealand time, wherever the device is.
//
// "PH" rules give the hours of New Zealand's public holidays (shared/src/holidays.ts); without one
// a holiday keeps the hours of its weekday. How long is left before closing is counted in real
// time, so it is right on the nights the clocks change.

import { isNzPublicHoliday } from './holidays'

/** [start, end) in minutes from the start of the day. An end past 1440 runs into the next day. */
export type Interval = [start: number, end: number]

export type WeeklyHours =
  | { kind: 'always' }
  /**
   * Monday first: days[0] is Monday, days[6] Sunday. A day without intervals is closed. `holidays`
   * are the hours of a public holiday, or null when the hours say nothing about holidays.
   */
  | { kind: 'weekly'; days: Interval[][]; holidays: Interval[] | null }

export type OpenStatus =
  | { state: 'open'; closesAt: string | null; soon: boolean }
  /** opensAt.day is null for later today, otherwise 'Mon' … 'Sun'; opensAt is null for never. */
  | { state: 'closed'; opensAt: { day: string | null; time: string } | null }

const OSM_DAYS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su']
const DAY_NAMES = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const DAY_MINUTES = 24 * 60
/** Closing within this many minutes counts as soon. */
const SOON_MINUTES = 30

const DAY = '(?:Mo|Tu|We|Th|Fr|Sa|Su|PH)'
const SELECTOR = new RegExp(`^(${DAY}(?:\\s*[-,]\\s*${DAY})*)\\s+(.+)$`)
// A comma after a time and before a day starts a new rule: "Mo-Fr 08:00-17:00, Sa 09:00-12:00".
const RULE_COMMA = new RegExp(`(?<=\\d)\\s*,\\s*(?=${DAY}\\b)`)
const TIME_RANGE = /^(\d{1,2}):(\d{2})-(\d{1,2}):(\d{2})$/

/**
 * The days a selector such as "Mo,We-Su" or "PH,Mo-Fr" names, and whether it names public
 * holidays, or null when it cannot be read.
 */
function selectDays(selector: string): { days: number[]; holidays: boolean } | null {
  const selected: number[] = []
  let holidays = false
  for (const token of selector.split(',').map((part) => part.trim())) {
    if (token === 'PH') {
      holidays = true
      continue
    }
    const [from, to] = token.split('-').map((part) => part.trim())
    const first = OSM_DAYS.indexOf(from)
    const last = to === undefined ? first : OSM_DAYS.indexOf(to)
    if (first < 0 || last < 0) {
      return null
    }
    for (let day = first; ; day = (day + 1) % 7) {
      selected.push(day)
      if (day === last) break
    }
  }
  return { days: selected, holidays }
}

/** "11:00-14:00,17:00-21:00" or "off" as intervals, or null when it cannot be read. */
function readTimes(text: string): Interval[] | null {
  if (text === 'off' || text === 'closed') {
    return []
  }
  const intervals: Interval[] = []
  for (const part of text.split(',').map((piece) => piece.trim())) {
    const match = TIME_RANGE.exec(part)
    if (!match) {
      return null
    }
    const [startHour, startMinute, endHour, endMinute] = match.slice(1).map(Number)
    if (startHour > 23 || endHour > 24 || startMinute > 59 || endMinute > 59) {
      return null
    }
    const start = startHour * 60 + startMinute
    let end = endHour * 60 + endMinute
    if (end <= start) {
      end += DAY_MINUTES
    }
    intervals.push([start, end])
  }
  return intervals.sort((a, b) => a[0] - b[0])
}

/** The week of an OpenStreetMap opening_hours value, or null when it is not one of the read forms. */
export function parseOpeningHours(text: string | null): WeeklyHours | null {
  const value = text?.trim()
  if (!value) {
    return null
  }
  if (value === '24/7') {
    return { kind: 'always' }
  }
  const days: (Interval[] | null)[] = Array.from({ length: 7 }, () => null)
  let holidays: Interval[] | null = null
  // A semicolon starts a rule that replaces what earlier rules said about its days. A comma before
  // a day starts an additional rule, which adds to them: "Mo-Fr 08:00-12:00, We 14:00-18:00" is
  // open on Wednesday morning and afternoon.
  const rules = value
    .split(';')
    .flatMap((rule) => rule.split(RULE_COMMA).map((part, index) => ({ text: part.trim(), adds: index > 0 })))
    .filter((rule) => rule.text)
  const merge = (before: Interval[] | null, intervals: Interval[], adds: boolean) =>
    adds && before ? [...before, ...intervals].sort((a, b) => a[0] - b[0]) : intervals
  for (const { text: rule, adds } of rules) {
    let selected: { days: number[]; holidays: boolean } | null = { days: [0, 1, 2, 3, 4, 5, 6], holidays: false }
    let times = rule
    if (!/^\d/.test(rule)) {
      const match = SELECTOR.exec(rule)
      if (!match) {
        return null
      }
      selected = selectDays(match[1])
      times = match[2].trim()
    }
    const intervals = readTimes(times)
    if (!selected || !intervals) {
      return null
    }
    for (const day of selected.days) {
      days[day] = merge(days[day], intervals, adds)
    }
    if (selected.holidays) {
      holidays = merge(holidays, intervals, adds)
    }
  }
  // Every day from midnight to midnight is always open, with no closing time to show.
  const allDay = (day: Interval[] | null) => day?.length === 1 && day[0][0] === 0 && day[0][1] === DAY_MINUTES
  if (days.every(allDay) && (holidays === null || allDay(holidays))) {
    return { kind: 'always' }
  }
  return { kind: 'weekly', days: days.map((day) => day ?? []), holidays }
}

/** '5:00 pm', '12:00 am' for midnight, '2:00 am' for an end that runs into the next day. */
function clock(minutes: number): string {
  const inDay = minutes % DAY_MINUTES
  const hour = Math.floor(inDay / 60)
  const minute = String(inDay % 60).padStart(2, '0')
  return `${hour % 12 === 0 ? 12 : hour % 12}:${minute} ${hour < 12 ? 'am' : 'pm'}`
}

function describeDay(intervals: Interval[]): string {
  if (intervals.length === 1 && intervals[0][0] === 0 && intervals[0][1] === DAY_MINUTES) {
    return 'Open 24 hours'
  }
  return intervals.length === 0
    ? 'Closed'
    : intervals.map(([start, end]) => `${clock(start)} - ${clock(end)}`).join(', ')
}

/** One line per run of consecutive days with the same hours: 'Mon - Fri · 8:00 am - 5:00 pm'. */
export function formatWeeklyHours(hours: WeeklyHours): string[] {
  if (hours.kind === 'always') {
    return ['Open 24 hours']
  }
  const lines: string[] = []
  let first = 0
  for (let day = 1; day <= 7; day++) {
    const text = describeDay(hours.days[first])
    if (day === 7 || describeDay(hours.days[day]) !== text) {
      const name = first === day - 1 ? DAY_NAMES[first] : `${DAY_NAMES[first]} - ${DAY_NAMES[day - 1]}`
      lines.push(`${name} · ${text}`)
      first = day
    }
  }
  if (hours.holidays !== null) {
    lines.push(`Public holidays · ${describeDay(hours.holidays)}`)
  }
  return lines
}

const NZ_NOW = new Intl.DateTimeFormat('en-US', {
  timeZone: 'Pacific/Auckland',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  weekday: 'short',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})

type NzNow = {
  /** Monday 0 … Sunday 6. */
  day: number
  /** Minutes from midnight on the clock. */
  minute: number
  /** The calendar day, for public holidays. */
  date: { year: number; month: number; day: number }
  /** Minutes ahead of UTC: 780 in summer (NZDT), 720 in winter (NZST). */
  offset: number
}

/** The day, the time on the clock and the UTC offset in New Zealand at an instant. */
function nzNow(now: Date): NzNow {
  const parts: Record<string, string> = {}
  for (const part of NZ_NOW.formatToParts(now)) {
    parts[part.type] = part.value
  }
  const date = { year: Number(parts.year), month: Number(parts.month), day: Number(parts.day) }
  const minute = Number(parts.hour) * 60 + Number(parts.minute)
  // The clock read as if it were UTC, less the instant: the offset. Worked out from the parts
  // rather than asked for ("longOffset"), which the app's engine (Hermes) may not know.
  const clockAsUtc = Date.UTC(date.year, date.month - 1, date.day) + minute * 60_000
  const instant = Math.floor(now.getTime() / 60_000) * 60_000
  return {
    day: DAY_NAMES.indexOf(parts.weekday),
    minute,
    date,
    offset: Math.round((clockAsUtc - instant) / 60_000),
  }
}

/** The calendar day `ahead` days after (or before) a New Zealand date, as 'YYYY-MM-DD'. */
function dateAhead(date: NzNow['date'], ahead: number): string {
  return new Date(Date.UTC(date.year, date.month - 1, date.day + ahead)).toISOString().slice(0, 10)
}

/** Whether the place is open at `now` in New Zealand, and when that changes. */
export function openStatus(hours: WeeklyHours, now: Date): OpenStatus {
  if (hours.kind === 'always') {
    return { state: 'open', closesAt: null, soon: false }
  }
  const here = nzNow(now)
  const { holidays } = hours
  /** The hours of the day `ahead` days from today: its weekday's, or a holiday's when it is one. */
  const hoursOn = (ahead: number): Interval[] =>
    holidays !== null && isNzPublicHoliday(dateAhead(here.date, ahead))
      ? holidays
      : hours.days[(((here.day + ahead) % 7) + 7) % 7]

  /**
   * When a place open until `end` (minutes from the start of the day `from` days away) really
   * closes: an end at or past midnight that the next day's hours carry on from ("Fr 18:00-24:00;
   * Sa 00:00-02:00") runs on. In minutes from the start of that day; null when it never stops.
   */
  const closingTime = (from: number, end: number): number | null => {
    let closes = end
    for (let ahead = 1; ahead <= 7; ahead++) {
      const midnight = ahead * DAY_MINUTES
      if (closes < midnight) {
        return closes
      }
      const next = hoursOn(from + ahead).find(([start]) => start === closes - midnight)
      if (!next) {
        return closes
      }
      closes = midnight + next[1]
    }
    return null
  }

  /**
   * Real minutes from now until a time on the clock (minutes from the start of today). The clock
   * jumps an hour on the nights daylight saving starts and ends, so the difference on the clock is
   * corrected by how much the UTC offset changes in between.
   */
  const realMinutesUntil = (clockMinute: number): number => {
    const onClock = clockMinute - here.minute
    const then = nzNow(new Date(now.getTime() + onClock * 60_000))
    return onClock - (then.offset - here.offset)
  }

  const open = (from: number, end: number): OpenStatus => {
    const closes = closingTime(from, end)
    if (closes === null) {
      return { state: 'open', closesAt: null, soon: false }
    }
    return {
      state: 'open',
      closesAt: clock(closes),
      soon: realMinutesUntil(closes + from * DAY_MINUTES) <= SOON_MINUTES,
    }
  }

  for (const [start, end] of hoursOn(0)) {
    if (start <= here.minute && here.minute < end) {
      return open(0, end)
    }
  }
  // Yesterday's evening that runs past midnight.
  const atYesterday = here.minute + DAY_MINUTES
  for (const [start, end] of hoursOn(-1)) {
    if (start <= atYesterday && atYesterday < end) {
      return open(-1, end)
    }
  }
  const later = hoursOn(0).find(([start]) => start > here.minute)
  if (later) {
    return { state: 'closed', opensAt: { day: null, time: clock(later[0]) } }
  }
  for (let ahead = 1; ahead <= 7; ahead++) {
    const first = hoursOn(ahead)[0]
    if (first) {
      return { state: 'closed', opensAt: { day: DAY_NAMES[(here.day + ahead) % 7], time: clock(first[0]) } }
    }
  }
  return { state: 'closed', opensAt: null }
}
