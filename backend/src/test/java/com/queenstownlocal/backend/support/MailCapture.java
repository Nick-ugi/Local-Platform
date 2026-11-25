package com.queenstownlocal.backend.support;

import java.util.List;
import java.util.concurrent.CopyOnWriteArrayList;

import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Primary;

import com.queenstownlocal.backend.common.mail.MailMessage;
import com.queenstownlocal.backend.common.mail.MailSender;

/** Keeps the emails the application sends, at once and in the test's thread, for the test to read. */
@TestConfiguration(proxyBeanMethods = false)
public class MailCapture {

	private final List<MailMessage> sent = new CopyOnWriteArrayList<>();

	@Bean
	@Primary
	MailSender capturingMailSender() {
		return new MailSender(this.sent::add, Runnable::run);
	}

	public List<MailMessage> sent() {
		return this.sent;
	}

	public void clear() {
		this.sent.clear();
	}

}
