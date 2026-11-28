/** The longest search text the API accepts. */
export const MAX_QUERY_LENGTH = 100

/**
 * The search words of a ?q= value: trimmed, with single spaces between them, and cut to what the
 * API accepts. A missing or blank value is the empty string, which means "no search".
 */
export function normalizeQuery(value: string | string[] | undefined | null): string {
  const text = (Array.isArray(value) ? value[0] : value) ?? ''
  return text.trim().replace(/\s+/g, ' ').slice(0, MAX_QUERY_LENGTH).trim()
}

/** The tabs of a search (SEARCH-04), in the order a screen shows them. */
export const SEARCH_TYPES = ['place', 'event', 'notice'] as const

export type SearchType = (typeof SEARCH_TYPES)[number]

/** How many of each kind a search found. */
export type SearchTotals = Record<SearchType, number>

/** The tab a ?type= value names, or null when it is missing or not a tab. */
export function parseSearchType(value: string | string[] | undefined | null): SearchType | null {
  const text = Array.isArray(value) ? value[0] : value
  return SEARCH_TYPES.find((type) => type === text) ?? null
}

/**
 * The tab a search opens on. A tab the person picked stays picked, even when it is empty. Otherwise
 * it is the first tab with results, so a search that finds only an event shows that event, and
 * Places when nothing matches at all.
 */
export function openingSearchType(requested: SearchType | null, totals: SearchTotals): SearchType {
  if (requested) {
    return requested
  }
  return SEARCH_TYPES.find((type) => totals[type] > 0) ?? 'place'
}
