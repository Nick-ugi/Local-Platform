package com.queenstownlocal.backend.common.mail;

/**
 * Sends one email. MailConfiguration picks the implementation: Brevo when BREVO_API_KEY is set, a
 * log line otherwise. Implementations may block; callers that answer a request send through
 * {@code mailExecutor} so the answer does not wait for the mail service.
 */
public interface Mailer {

	void send(MailMessage message);

}
