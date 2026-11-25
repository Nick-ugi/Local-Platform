package com.queenstownlocal.backend.common.mail;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

/**
 * Stands in for a mail service that is not set up. On a developer's machine it logs the whole
 * message, so a reset link can be followed from the log. In production (profile prod) the log would
 * keep a link that signs into someone's account, so it says only that a message was not sent.
 */
public class LoggingMailer implements Mailer {

	private static final Logger log = LoggerFactory.getLogger(LoggingMailer.class);

	private final boolean production;

	public LoggingMailer(boolean production) {
		this.production = production;
	}

	@Override
	public void send(MailMessage message) {
		if (this.production) {
			log.warn("No mail service is set up (BREVO_API_KEY): an email was not sent");
			return;
		}
		log.info("Email to {} (no mail service set up): {}\n{}", message.to(), message.subject(), message.text());
	}

}
