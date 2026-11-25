package com.queenstownlocal.backend.auth;

import java.security.SecureRandom;
import java.time.Clock;
import java.time.Duration;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.Base64;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import com.queenstownlocal.backend.common.error.ApiException;
import com.queenstownlocal.backend.common.error.ErrorCode;
import com.queenstownlocal.backend.common.mail.MailMessage;
import com.queenstownlocal.backend.common.mail.MailSender;

/**
 * Setting a new password from a link sent by email. A link holds a token of 32 random bytes; only
 * its SHA-256 hash is kept. It works once, for app.password-reset.ttl (30 minutes), and a newer link
 * ends the older ones. Asking for a link answers the same whether or not the email has an account,
 * and the email goes out after the answer, so neither tells which emails are signed up.
 */
@Service
public class PasswordResetService {

	private final UserMapper users;

	private final PasswordResetMapper resets;

	private final RefreshTokenMapper refreshTokens;

	private final PasswordEncoder passwords;

	private final MailSender mail;

	private final Clock clock;

	private final Duration ttl;

	private final String webUrl;

	private final SecureRandom random = new SecureRandom();

	public PasswordResetService(UserMapper users, PasswordResetMapper resets, RefreshTokenMapper refreshTokens,
			PasswordEncoder passwords, MailSender mail, Clock clock, @Value("${app.password-reset.ttl}") Duration ttl,
			@Value("${app.web-url}") String webUrl) {
		this.users = users;
		this.resets = resets;
		this.refreshTokens = refreshTokens;
		this.passwords = passwords;
		this.mail = mail;
		this.clock = clock;
		this.ttl = ttl;
		this.webUrl = webUrl.replaceAll("/+$", "");
	}

	/** Emails a link to the account with this email, if there is one. */
	@Transactional
	public void request(String email) {
		this.users.findByEmail(email.strip()).ifPresent(account -> {
			OffsetDateTime now = now();
			this.resets.useAllOf(account.id(), now);
			byte[] bytes = new byte[32];
			this.random.nextBytes(bytes);
			String token = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
			this.resets.insert(account.id(), AuthService.hash(token), now.plus(this.ttl));
			MailMessage message = message(account.email(), this.webUrl + "/reset-password?token=" + token);
			// Only once the link is saved: a rolled back request sends nothing.
			TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
				@Override
				public void afterCommit() {
					PasswordResetService.this.mail.sendLater(message);
				}
			});
		});
	}

	/**
	 * Sets the new password for the link's account, ends its other links and signs it out on every
	 * device (its refresh tokens). An access token already issued lasts until it expires (15 minutes).
	 */
	@Transactional
	public void confirm(String token, String password) {
		OffsetDateTime now = now();
		long userId = this.resets.useIfActive(AuthService.hash(token), now)
			.orElseThrow(() -> new ApiException(ErrorCode.INVALID_RESET_TOKEN,
					"This link has expired or was already used. Ask for a new one."));
		this.users.updatePassword(userId, this.passwords.encode(password));
		this.resets.useAllOf(userId, now);
		this.refreshTokens.revokeAllOf(userId, now);
	}

	private MailMessage message(String to, String link) {
		long minutes = this.ttl.toMinutes();
		String text = """
				Someone asked to set a new password for your Queenstown Local account.

				Set a new password: %s

				The link works once, for %d minutes. If you did not ask, ignore this email: your password stays as it is.
				""".formatted(link, minutes);
		String html = """
				<p>Someone asked to set a new password for your Queenstown Local account.</p>
				<p><a href="%s">Set a new password</a></p>
				<p>The link works once, for %d minutes. If you did not ask, ignore this email: your password stays as it is.</p>
				""".formatted(link, minutes);
		return new MailMessage(to, "Set a new password for Queenstown Local", text, html);
	}

	private OffsetDateTime now() {
		return this.clock.instant().atOffset(ZoneOffset.UTC);
	}

}
