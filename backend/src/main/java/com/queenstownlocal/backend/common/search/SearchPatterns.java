package com.queenstownlocal.backend.common.search;

import java.util.Arrays;
import java.util.List;

import com.queenstownlocal.backend.common.error.ApiException;

/**
 * The search text of a public list (Place, Event, Notice) as ILIKE patterns: one per word, and a row
 * has to match every one (docs/06-api-specification.md, GET /places).
 */
public final class SearchPatterns {

	/** The longest search text a request may carry. */
	public static final int MAX_QUERY_LENGTH = 100;

	private SearchPatterns() {
	}

	/**
	 * Turns the search text into one ILIKE pattern per word. The characters ILIKE reads as wildcards
	 * are escaped, so they are searched for as text. No words means no search: an empty list.
	 */
	public static List<String> of(String q) {
		String text = q == null ? "" : q.strip();
		if (text.length() > MAX_QUERY_LENGTH) {
			throw ApiException.invalid("q", "must be " + MAX_QUERY_LENGTH + " characters or fewer");
		}
		if (text.isEmpty()) {
			return List.of();
		}
		return Arrays.stream(text.split("\\s+"))
			.map(word -> "%" + word.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_") + "%")
			.toList();
	}

}
