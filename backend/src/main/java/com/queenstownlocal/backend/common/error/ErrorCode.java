package com.queenstownlocal.backend.common.error;

import org.springframework.http.HttpStatus;

/** Error codes of the API, as listed in docs/06-api-specification.md. The name is the value of {@code code}. */
public enum ErrorCode {

	VALIDATION_FAILED(HttpStatus.BAD_REQUEST),
	INVALID_CREDENTIALS(HttpStatus.UNAUTHORIZED),
	INVALID_REFRESH_TOKEN(HttpStatus.UNAUTHORIZED),
	/** A password reset link that is unknown, used or expired. */
	INVALID_RESET_TOKEN(HttpStatus.BAD_REQUEST),
	UNAUTHORIZED(HttpStatus.UNAUTHORIZED),
	FORBIDDEN(HttpStatus.FORBIDDEN),
	/** The password that confirms an account's deletion is wrong. Not 401: the session is still good. */
	WRONG_PASSWORD(HttpStatus.FORBIDDEN),
	NOT_FOUND(HttpStatus.NOT_FOUND),
	METHOD_NOT_ALLOWED(HttpStatus.METHOD_NOT_ALLOWED),
	EMAIL_ALREADY_USED(HttpStatus.CONFLICT),
	TOO_MANY_REQUESTS(HttpStatus.TOO_MANY_REQUESTS),
	INTERNAL_ERROR(HttpStatus.INTERNAL_SERVER_ERROR);

	private final HttpStatus status;

	ErrorCode(HttpStatus status) {
		this.status = status;
	}

	public HttpStatus status() {
		return this.status;
	}

}
