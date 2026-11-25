package com.queenstownlocal.backend.auth;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/v1/auth")
public class AuthController {

	private final AuthService authService;

	private final AuthRateLimiter rateLimiter;

	private final PasswordResetService passwordReset;

	private final ClientAddress clientAddress;

	public AuthController(AuthService authService, AuthRateLimiter rateLimiter, PasswordResetService passwordReset,
			ClientAddress clientAddress) {
		this.authService = authService;
		this.rateLimiter = rateLimiter;
		this.passwordReset = passwordReset;
		this.clientAddress = clientAddress;
	}

	@PostMapping("/signup")
	@ResponseStatus(HttpStatus.CREATED)
	TokenResponse signup(@Valid @RequestBody AuthRequests.Signup request, HttpServletRequest http) {
		this.rateLimiter.acquireSignup(this.clientAddress.of(http));
		return this.authService.signup(request);
	}

	@PostMapping("/login")
	TokenResponse login(@Valid @RequestBody AuthRequests.Login request, HttpServletRequest http) {
		this.rateLimiter.acquireLogin(this.clientAddress.of(http), request.email());
		return this.authService.login(request);
	}

	@PostMapping("/refresh")
	TokenResponse refresh(@Valid @RequestBody AuthRequests.Refresh request) {
		return this.authService.refresh(request.refreshToken());
	}

	@PostMapping("/logout")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	void logout(@Valid @RequestBody AuthRequests.Refresh request) {
		this.authService.logout(request.refreshToken());
	}

	/** Always 204, account or not (docs/06-api-specification.md, section 8). */
	@PostMapping("/password-reset")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	void requestPasswordReset(@Valid @RequestBody AuthRequests.PasswordReset request, HttpServletRequest http) {
		this.rateLimiter.acquirePasswordReset(this.clientAddress.of(http), request.email());
		this.passwordReset.request(request.email());
	}

	@PostMapping("/password-reset/confirm")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	void confirmPasswordReset(@Valid @RequestBody AuthRequests.PasswordResetConfirm request) {
		this.passwordReset.confirm(request.token(), request.password());
	}

}
