package com.queenstownlocal.backend.common.search;

import java.util.Arrays;
import java.util.List;

import com.queenstownlocal.backend.common.error.ApiException;

/**
 * The search text of the public lists, {@code q} on /places, /events and /notices
 * (docs/06-api-specification.md, section 8): split into words, every one of which has to appear
 * somewhere in the row.
 */
public final class SearchWords {

	public static final int MAX_LENGTH = 100;

	private SearchWords() {
	}

	/**
	 * One ILIKE pattern per word. The characters ILIKE reads as wildcards are escaped, so they are
	 * searched for as text. No words means no search: an empty list.
	 */
	public static List<String> patterns(String q) {
		String text = q == null ? "" : q.strip();
		if (text.length() > MAX_LENGTH) {
			throw ApiException.invalid("q", "must be " + MAX_LENGTH + " characters or fewer");
		}
		if (text.isEmpty()) {
			return List.of();
		}
		return Arrays.stream(text.split("\\s+"))
			.map(word -> "%" + word.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_") + "%")
			.toList();
	}

}
