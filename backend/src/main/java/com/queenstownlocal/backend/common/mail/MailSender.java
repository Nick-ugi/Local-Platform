package com.queenstownlocal.backend.common.mail;

import java.util.concurrent.Executor;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

/**
 * Hands a message to the mail service on {@code mailExecutor} and returns at once. A request that
 * sends mail then takes as long whether or not it sent one, and a slow or failing mail service does
 * not fail the request; the failure is logged.
 */
public class MailSender {

	private static final Logger log = LoggerFactory.getLogger(MailSender.class);

	private final Mailer mailer;

	private final Executor executor;

	public MailSender(Mailer mailer, Executor executor) {
		this.mailer = mailer;
		this.executor = executor;
	}

	public void sendLater(MailMessage message) {
		this.executor.execute(() -> {
			try {
				this.mailer.send(message);
			}
			catch (RuntimeException ex) {
				log.error("An email could not be sent", ex);
			}
		});
	}

}
