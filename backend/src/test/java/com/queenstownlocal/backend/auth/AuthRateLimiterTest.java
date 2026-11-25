package com.queenstownlocal.backend.auth;

import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.Duration;
import java.time.Instant;

import org.junit.jupiter.api.Test;

import com.queenstownlocal.backend.common.error.TooManyRequestsException;
import com.queenstownlocal.backend.support.MutableClock;

/**
 * The limiter's memory stays bounded: requests with a new email each time (a new count each) cannot
 * grow it without end on a small server.
 */
class AuthRateLimiterTest {

	private static final Instant START = Instant.parse("2026-10-13T21:00:00Z");

	private final MutableClock clock = new MutableClock(START);

	@Test
	void refusesNewCountsWhenItRemembersTooMany() {
		AuthRateLimiter limiter = new AuthRateLimiter(this.clock, 3);
		limiter.acquireLogin("198.51.100.1", "a@example.com");
		limiter.acquireLogin("198.51.100.1", "b@example.com");
		limiter.acquireLogin("198.51.100.1", "c@example.com");

		assertThatThrownBy(() -> limiter.acquireLogin("198.51.100.1", "d@example.com"))
			.isInstanceOf(TooManyRequestsException.class);
		assertThatCode(() -> limiter.acquireLogin("198.51.100.1", "a@example.com")).doesNotThrowAnyException();
	}

	@Test
	void forgetsFinishedWindowsToMakeRoom() {
		AuthRateLimiter limiter = new AuthRateLimiter(this.clock, 3);
		limiter.acquireLogin("198.51.100.1", "a@example.com");
		limiter.acquireLogin("198.51.100.1", "b@example.com");
		limiter.acquireLogin("198.51.100.1", "c@example.com");

		this.clock.set(START.plus(Duration.ofMinutes(10)));

		assertThatCode(() -> limiter.acquireLogin("198.51.100.1", "d@example.com")).doesNotThrowAnyException();
	}

	@Test
	void spellingsThatReachTheSameAccountShareOneCount() {
		AuthRateLimiter limiter = new AuthRateLimiter(this.clock);
		// AuthService finds the account with strip() and any case, so these are one account.
		String[] spellings = { "victim@example.com", " Victim@example.com", "\u2003victim@EXAMPLE.com\u3000" };
		for (int i = 0; i < AuthRateLimiter.MAX_ATTEMPTS; i++) {
			limiter.acquireLogin("198.51.100.1", spellings[i % spellings.length]);
		}

		assertThatThrownBy(() -> limiter.acquireLogin("198.51.100.1", "\u2000victim@example.com"))
			.isInstanceOf(TooManyRequestsException.class);
	}

	@Test
	void eachKindOfTryHasItsOwnCount() {
		AuthRateLimiter limiter = new AuthRateLimiter(this.clock);
		for (int i = 0; i < AuthRateLimiter.MAX_ATTEMPTS; i++) {
			// A log in whose "email" looks like another kind's key.
			limiter.acquireLogin("198.51.100.1", "delete|198.51.100.1|42");
		}

		assertThatCode(() -> limiter.acquireAccountDeletion("198.51.100.1", 42)).doesNotThrowAnyException();
		assertThatCode(() -> limiter.acquireSignup("198.51.100.1")).doesNotThrowAnyException();
	}

}
