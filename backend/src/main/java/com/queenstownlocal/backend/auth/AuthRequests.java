package com.queenstownlocal.backend.auth;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/** Request bodies of /auth (docs/06-api-specification.md, section 8). */
public final class AuthRequests {

	private AuthRequests() {
	}

	/**
	 * POST /auth/signup. BCrypt reads at most 72 bytes of a password, so a longer one is refused
	 * rather than cut without a word.
	 */
	public record Signup(@NotBlank @Email @Size(max = 255) String email,
			@NotBlank @Size(min = 8, max = 72) String password) {
	}

	/**
	 * POST /auth/login. The email is bounded like sign up's: AuthRateLimiter keeps it in memory for
	 * the length of its window, before the password is checked.
	 */
	public record Login(@NotBlank @Size(max = 255) String email, @NotBlank String password) {
	}

	/** DELETE /me: the password again, so a phone left signed in cannot delete the account. */
	public record DeleteAccount(@NotBlank String password) {
	}

	/** POST /auth/password-reset: where to send the link. */
	public record PasswordReset(@NotBlank @Email @Size(max = 255) String email) {
	}

	/** POST /auth/password-reset/confirm: the token from the link and the new password, as at sign up. */
	public record PasswordResetConfirm(@NotBlank @Size(max = 100) String token,
			@NotBlank @Size(min = 8, max = 72) String password) {
	}

	/** POST /auth/refresh and POST /auth/logout. */
	public record Refresh(@NotBlank String refreshToken) {
	}

}
