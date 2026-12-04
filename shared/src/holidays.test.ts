import { expect, test } from 'vitest'
import { isNzPublicHoliday, nzPublicHolidays } from './holidays'

const sorted = (year: number) => [...nzPublicHolidays(year)].sort()

test('2026, with ANZAC Day and Boxing Day on a Saturday kept on the Monday', () => {
  expect(sorted(2026)).toEqual([
    '2026-01-01',
    '2026-01-02',
    '2026-02-06',
    '2026-04-03',
    '2026-04-06',
    '2026-04-27',
    '2026-06-01',
    '2026-07-10',
    '2026-10-26',
    '2026-12-25',
    '2026-12-28',
  ])
})

test('Christmas on a Saturday and Boxing Day on a Sunday move to Monday and Tuesday', () => {
  expect(isNzPublicHoliday('2027-12-27')).toBe(true)
  expect(isNzPublicHoliday('2027-12-28')).toBe(true)
  expect(isNzPublicHoliday('2027-12-25')).toBe(false)
})

test('New Year on a Sunday moves to the Tuesday, after the day after on the Monday', () => {
  // 1 January 2023 was a Sunday.
  expect(sorted(2023).slice(0, 2)).toEqual(['2023-01-02', '2023-01-03'])
})

test('Waitangi Day on a Sunday is kept on the Monday', () => {
  expect(isNzPublicHoliday('2022-02-07')).toBe(true)
  expect(isNzPublicHoliday('2022-02-06')).toBe(false)
})

test('Easter moves each year', () => {
  expect(isNzPublicHoliday('2027-03-26')).toBe(true) // Good Friday
  expect(isNzPublicHoliday('2027-03-29')).toBe(true) // Easter Monday
})

test('Matariki is on its set Friday, and not in a year the table does not reach', () => {
  expect(isNzPublicHoliday('2027-06-25')).toBe(true)
  expect([...nzPublicHolidays(2040)].some((day) => day.startsWith('2040-06') || day.startsWith('2040-07'))).toBe(
    true,
  ) // King's Birthday only
  expect(nzPublicHolidays(2040).size).toBe(10)
})

test('an ordinary day is not a holiday', () => {
  expect(isNzPublicHoliday('2026-12-24')).toBe(false)
})
