import { expect, test } from 'vitest'
import { MAX_QUERY_LENGTH, normalizeQuery, openingSearchType, parseSearchType } from './search'

test('a missing search parameter is an empty query', () => {
  expect(normalizeQuery(undefined)).toBe('')
  expect(normalizeQuery('   ')).toBe('')
})

test('normalizeQuery trims the words and the gaps between them', () => {
  expect(normalizeQuery('  pizza   bar ')).toBe('pizza bar')
  expect(normalizeQuery('wood\tfired\npizza')).toBe('wood fired pizza')
})

test('normalizeQuery takes the first of a repeated parameter', () => {
  expect(normalizeQuery(['a', 'b'])).toBe('a')
})

test('normalizeQuery cuts a query the API would refuse', () => {
  expect(MAX_QUERY_LENGTH).toBe(100)
  expect(normalizeQuery('x'.repeat(150))).toBe('x'.repeat(100))
  // Cutting must not leave a space at the end, which the API would not count.
  expect(normalizeQuery(`${'x'.repeat(99)} yy`)).toBe('x'.repeat(99))
})

test('parseSearchType knows the three tabs and nothing else', () => {
  expect(parseSearchType('place')).toBe('place')
  expect(parseSearchType('event')).toBe('event')
  expect(parseSearchType(['notice', 'event'])).toBe('notice')
  expect(parseSearchType('events')).toBeNull()
  expect(parseSearchType('')).toBeNull()
  expect(parseSearchType(undefined)).toBeNull()
})

test('openingSearchType keeps a picked tab, even an empty one', () => {
  expect(openingSearchType('notice', { place: 3, event: 1, notice: 0 })).toBe('notice')
})

test('openingSearchType otherwise opens the first tab with results', () => {
  expect(openingSearchType(null, { place: 3, event: 1, notice: 2 })).toBe('place')
  expect(openingSearchType(null, { place: 0, event: 1, notice: 2 })).toBe('event')
  expect(openingSearchType(null, { place: 0, event: 0, notice: 2 })).toBe('notice')
  expect(openingSearchType(null, { place: 0, event: 0, notice: 0 })).toBe('place')
})
