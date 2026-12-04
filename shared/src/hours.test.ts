import { describe, expect, test } from 'vitest'
import { formatWeeklyHours, openStatus, parseOpeningHours, type WeeklyHours } from './hours'

/** Monday 0 … Sunday 6, each a list of [start, end) in minutes. */
function days(hours: WeeklyHours | null) {
  if (!hours || hours.kind !== 'weekly') throw new Error(`not weekly: ${JSON.stringify(hours)}`)
  return hours.days
}

const h = (hour: number, minute = 0) => hour * 60 + minute

describe('parseOpeningHours', () => {
  test('every day the same', () => {
    const week = days(parseOpeningHours('Mo-Su 10:00-20:30'))
    expect(week).toHaveLength(7)
    for (const day of week) expect(day).toEqual([[h(10), h(20, 30)]])
  })

  test('two rules for weekdays and the weekend', () => {
    const week = days(parseOpeningHours('Mo-Fr 08:00-17:00; Sa-Su 09:00-15:00'))
    expect(week[0]).toEqual([[h(8), h(17)]])
    expect(week[5]).toEqual([[h(9), h(15)]])
  })

  test('a later rule replaces an earlier one for its days', () => {
    const week = days(parseOpeningHours('Mo-Su 10:00-20:00; Su off'))
    expect(week[5]).toEqual([[h(10), h(20)]])
    expect(week[6]).toEqual([])
  })

  test('an evening to midnight ends at midnight', () => {
    expect(days(parseOpeningHours('Fr,Sa 16:00-00:00'))[4]).toEqual([[h(16), h(24)]])
  })

  test('an evening past midnight runs into the next day', () => {
    expect(days(parseOpeningHours('Mo-Th 17:00-02:00'))[3]).toEqual([[h(17), h(26)]])
  })

  test('a day range can wrap round the week', () => {
    const week = days(parseOpeningHours('We-Mo 09:00-17:00'))
    expect(week[1]).toEqual([])
    expect(week[6]).toEqual([[h(9), h(17)]])
    expect(week[0]).toEqual([[h(9), h(17)]])
  })

  test('several times in one rule, and no days for every day', () => {
    for (const day of days(parseOpeningHours('11:00-14:00,17:00-21:00'))) {
      expect(day).toEqual([
        [h(11), h(14)],
        [h(17), h(21)],
      ])
    }
  })

  test('a comma before days starts a new rule', () => {
    const week = days(parseOpeningHours('Mo-Fr 08:00-17:00, Sa 09:00-12:00'))
    expect(week[4]).toEqual([[h(8), h(17)]])
    expect(week[5]).toEqual([[h(9), h(12)]])
    expect(week[6]).toEqual([])
  })

  test('a comma rule for days already given adds to their hours', () => {
    // OpenStreetMap's comma is an additional rule: Wednesday is open in the morning and afternoon.
    const week = days(parseOpeningHours('Mo-Fr 08:00-12:00, We 14:00-18:00'))
    expect(week[2]).toEqual([
      [h(8), h(12)],
      [h(14), h(18)],
    ])
    expect(week[1]).toEqual([[h(8), h(12)]])
  })

  test('midnight to midnight every day is always open', () => {
    expect(parseOpeningHours('Mo-Su 00:00-24:00')).toEqual({ kind: 'always' })
  })

  test('lists with gaps and spaces', () => {
    const week = days(parseOpeningHours('Mo, We 10:00-15:00; Tu 12:00-15:00; Th-Su 10:00-16:00'))
    expect(week[0]).toEqual([[h(10), h(15)]])
    expect(week[1]).toEqual([[h(12), h(15)]])
    expect(week[2]).toEqual([[h(10), h(15)]])
  })

  test('public holidays get hours of their own, apart from the weekdays', () => {
    const shared = parseOpeningHours('PH,Mo-Su 09:00-17:00')
    expect(days(shared)[2]).toEqual([[h(9), h(17)]])
    expect(shared).toMatchObject({ holidays: [[h(9), h(17)]] })

    const off = parseOpeningHours('Mo-Fr 09:00-17:00; PH off')
    expect(days(off)[0]).toEqual([[h(9), h(17)]])
    expect(off).toMatchObject({ holidays: [] })

    expect(parseOpeningHours('Mo-Fr 07:00-18:00; Sa,Su,PH 08:00-18:00')).toMatchObject({ holidays: [[h(8), h(18)]] })
  })

  test('hours that say nothing about holidays have none of their own', () => {
    expect(parseOpeningHours('Mo-Su 09:00-17:00')).toMatchObject({ holidays: null })
  })

  test('closed on holidays is not always open', () => {
    expect(parseOpeningHours('Mo-Su 00:00-24:00; PH off')).toMatchObject({ kind: 'weekly', holidays: [] })
    expect(parseOpeningHours('Mo-Su 00:00-24:00; PH 00:00-24:00')).toEqual({ kind: 'always' })
  })

  test('24/7 is always open', () => {
    expect(parseOpeningHours('24/7')).toEqual({ kind: 'always' })
  })

  test.each([
    'Jun-Oct: Mo-Su 10:00-16:00',
    'Tu-Su 17:00+',
    'Mon - Sun · 8:00 am - 10:00 pm',
    'Mo-Fr sunrise-sunset',
    'Mo-Fr 25:00-26:00',
    '',
    '   ',
  ])('does not guess at %j', (text) => {
    expect(parseOpeningHours(text)).toBeNull()
  })

  test('nothing to read', () => {
    expect(parseOpeningHours(null)).toBeNull()
  })
})

describe('formatWeeklyHours', () => {
  test('one line for a whole week', () => {
    expect(formatWeeklyHours(parseOpeningHours('Mo-Su 10:00-20:30')!)).toEqual(['Mon - Sun · 10:00 am - 8:30 pm'])
  })

  test('consecutive days with the same hours share a line; days without hours are closed', () => {
    expect(formatWeeklyHours(parseOpeningHours('Mo-Fr 08:00-17:00; Sa off')!)).toEqual([
      'Mon - Fri · 8:00 am - 5:00 pm',
      'Sat - Sun · Closed',
    ])
  })

  test('a single day, two times, midnight and noon', () => {
    expect(formatWeeklyHours(parseOpeningHours('Mo-Sa 12:00-14:00,17:00-00:00; Su 09:00-12:00')!)).toEqual([
      'Mon - Sat · 12:00 pm - 2:00 pm, 5:00 pm - 12:00 am',
      'Sun · 9:00 am - 12:00 pm',
    ])
  })

  test('an evening past midnight shows its closing time', () => {
    expect(formatWeeklyHours(parseOpeningHours('Mo-Su 17:00-02:00')!)).toEqual(['Mon - Sun · 5:00 pm - 2:00 am'])
  })

  test('always open', () => {
    expect(formatWeeklyHours({ kind: 'always' })).toEqual(['Open 24 hours'])
  })

  test('hours for public holidays come last', () => {
    expect(formatWeeklyHours(parseOpeningHours('Mo-Fr 09:00-17:00; PH off')!)).toEqual([
      'Mon - Fri · 9:00 am - 5:00 pm',
      'Sat - Sun · Closed',
      'Public holidays · Closed',
    ])
    expect(formatWeeklyHours(parseOpeningHours('Mo-Fr 07:00-18:00; Sa,Su,PH 08:00-18:00')!)).toEqual([
      'Mon - Fri · 7:00 am - 6:00 pm',
      'Sat - Sun · 8:00 am - 6:00 pm',
      'Public holidays · 8:00 am - 6:00 pm',
    ])
  })
})

describe('openStatus', () => {
  // Tuesday 20 October 2026 is daylight saving time in New Zealand (UTC+13).
  const nz = (iso: string) => new Date(iso)

  test('open, closing within half an hour', () => {
    expect(openStatus(parseOpeningHours('Mo-Su 09:00-17:00')!, nz('2026-10-20T16:45:00+13:00'))).toEqual({
      state: 'open',
      closesAt: '5:00 pm',
      soon: true,
    })
  })

  test('the same instant written in UTC gives the same answer', () => {
    expect(openStatus(parseOpeningHours('Mo-Su 09:00-17:00')!, nz('2026-10-20T03:45:00Z'))).toEqual({
      state: 'open',
      closesAt: '5:00 pm',
      soon: true,
    })
  })

  test('open with time to spare', () => {
    expect(openStatus(parseOpeningHours('Mo-Su 09:00-17:00')!, nz('2026-10-20T10:00:00+13:00'))).toEqual({
      state: 'open',
      closesAt: '5:00 pm',
      soon: false,
    })
  })

  test('closed until later today', () => {
    expect(openStatus(parseOpeningHours('Mo-Su 09:00-17:00')!, nz('2026-10-20T07:30:00+13:00'))).toEqual({
      state: 'closed',
      opensAt: { day: null, time: '9:00 am' },
    })
  })

  test('closed on Sunday evening until Monday morning', () => {
    // Sunday 25 October 2026, 20:00.
    expect(openStatus(parseOpeningHours('Mo-Fr 09:00-17:00')!, nz('2026-10-25T20:00:00+13:00'))).toEqual({
      state: 'closed',
      opensAt: { day: 'Mon', time: '9:00 am' },
    })
  })

  test("still open after midnight from the evening before", () => {
    // Friday 23 October 2026, 01:00, after Thursday's 17:00-02:00.
    expect(openStatus(parseOpeningHours('Mo-Th 17:00-02:00')!, nz('2026-10-23T01:00:00+13:00'))).toEqual({
      state: 'open',
      closesAt: '2:00 am',
      soon: false,
    })
  })

  test('closed at one on Saturday morning when Friday ended at midnight', () => {
    expect(openStatus(parseOpeningHours('Fr,Sa 16:00-00:00')!, nz('2026-10-24T01:00:00+13:00'))).toEqual({
      state: 'closed',
      opensAt: { day: null, time: '4:00 pm' },
    })
  })

  test('always open, and never open', () => {
    expect(openStatus({ kind: 'always' }, nz('2026-10-20T03:00:00+13:00'))).toEqual({
      state: 'open',
      closesAt: null,
      soon: false,
    })
    expect(openStatus(parseOpeningHours('Mo off')!, nz('2026-10-20T03:00:00+13:00'))).toEqual({
      state: 'closed',
      opensAt: null,
    })
  })

  test('hours that carry on past midnight close when the hours of the next day end', () => {
    // Friday 23:45: open until Saturday 2:00, not "closes soon" at midnight.
    expect(
      openStatus(parseOpeningHours('Fr 18:00-24:00; Sa 00:00-02:00')!, nz('2026-10-23T23:45:00+13:00')),
    ).toEqual({ state: 'open', closesAt: '2:00 am', soon: false })
  })

  test('a day that is open all day shows as such', () => {
    expect(formatWeeklyHours(parseOpeningHours('Mo-Fr 00:00-24:00; Sa-Su 09:00-17:00')!)).toEqual([
      'Mon - Fri · Open 24 hours',
      'Sat - Sun · 9:00 am - 5:00 pm',
    ])
    // Thursday 23:45 runs on into Friday, which is open all day too.
    expect(
      openStatus(parseOpeningHours('Mo-Fr 00:00-24:00; Sa-Su 09:00-17:00')!, nz('2026-10-22T23:45:00+13:00')),
    ).toEqual({ state: 'open', closesAt: '12:00 am', soon: false })
  })
})

describe('openStatus on public holidays', () => {
  const weekdays = parseOpeningHours('Mo-Fr 09:00-17:00; PH off')!

  test('closed on Christmas Day, and the next day open is after the Boxing Day holiday on Monday', () => {
    // Friday 25 December 2026; Boxing Day falls on the Saturday and is kept on Monday the 28th.
    expect(openStatus(weekdays, new Date('2026-12-25T10:00:00+13:00'))).toEqual({
      state: 'closed',
      opensAt: { day: 'Tue', time: '9:00 am' },
    })
  })

  test('open on an ordinary weekday', () => {
    expect(openStatus(weekdays, new Date('2026-12-24T10:00:00+13:00'))).toMatchObject({ state: 'open' })
  })

  test('holiday hours on a Monday holiday', () => {
    const cafe = parseOpeningHours('Mo-Fr 07:00-18:00; Sa,Su,PH 08:00-18:00')!
    // Labour Day, Monday 26 October 2026.
    expect(openStatus(cafe, new Date('2026-10-26T07:30:00+13:00'))).toEqual({
      state: 'closed',
      opensAt: { day: null, time: '8:00 am' },
    })
    expect(openStatus(cafe, new Date('2026-10-27T07:30:00+13:00'))).toMatchObject({ state: 'open' })
  })

  test('without a PH rule a holiday keeps its weekday hours', () => {
    expect(openStatus(parseOpeningHours('Mo-Fr 09:00-17:00')!, new Date('2026-12-25T10:00:00+13:00'))).toMatchObject({
      state: 'open',
    })
  })

  test('closing time runs on into a holiday only with its hours', () => {
    // Open to midnight, and from midnight on the next day; Christmas Day is off.
    const bar = parseOpeningHours('Mo-Su 00:00-02:00,18:00-24:00; PH off')!
    expect(openStatus(bar, new Date('2026-12-24T23:00:00+13:00'))).toMatchObject({ state: 'open', closesAt: '12:00 am' })
    // On an ordinary night it runs on to 2:00 am.
    expect(openStatus(bar, new Date('2026-12-22T23:00:00+13:00'))).toMatchObject({ state: 'open', closesAt: '2:00 am' })
  })
})

describe('openStatus on the nights the clocks change', () => {
  test('when daylight saving ends, the repeated hour counts: 20 minutes on the clock is 80 real ones', () => {
    // Sunday 4 April 2027: at 3:00 am NZDT the clocks go back to 2:00 am NZST. 13:40 UTC is the first 2:40 am.
    const bar = parseOpeningHours('Sa 20:00-03:00')!
    expect(openStatus(bar, new Date('2027-04-03T13:40:00Z'))).toEqual({ state: 'open', closesAt: '3:00 am', soon: false })
    // The second 2:40 am, an hour later, is 20 real minutes before closing.
    expect(openStatus(bar, new Date('2027-04-03T14:40:00Z'))).toEqual({ state: 'open', closesAt: '3:00 am', soon: true })
  })

  test('when daylight saving starts, the missing hour does not count: 90 minutes on the clock is 30 real ones', () => {
    // Sunday 27 September 2026: at 2:00 am NZST the clocks go forward to 3:00 am NZDT. 13:45 UTC is 1:45 am.
    const bar = parseOpeningHours('Sa 20:00-03:15')!
    expect(openStatus(bar, new Date('2026-09-26T13:45:00Z'))).toEqual({ state: 'open', closesAt: '3:15 am', soon: true })
  })
})
