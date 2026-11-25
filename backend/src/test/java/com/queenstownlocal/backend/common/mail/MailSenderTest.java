package com.queenstownlocal.backend.common.mail;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;

import java.util.ArrayList;
import java.util.List;

import org.junit.jupiter.api.Test;

class MailSenderTest {

	private final MailMessage message = new MailMessage("kiri@example.com", "Hello", "Text", "<p>Text</p>");

	@Test
	void sendsOnTheExecutorAndReturnsAtOnce() {
		List<Runnable> queued = new ArrayList<>();
		List<MailMessage> sent = new ArrayList<>();

		new MailSender(sent::add, queued::add).sendLater(this.message);

		assertThat(sent).isEmpty();
		queued.forEach(Runnable::run);
		assertThat(sent).containsExactly(this.message);
	}

	@Test
	void aFailingMailServiceDoesNotFailTheCaller() {
		Mailer failing = message -> {
			throw new IllegalStateException("Brevo is down");
		};

		assertThatCode(() -> new MailSender(failing, Runnable::run).sendLater(this.message)).doesNotThrowAnyException();
	}

}
