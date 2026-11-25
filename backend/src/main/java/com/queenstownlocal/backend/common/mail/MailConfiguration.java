package com.queenstownlocal.backend.common.mail;

import java.util.Arrays;
import java.util.concurrent.Executor;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.env.Environment;
import org.springframework.web.client.RestClient;

/** The mail service, and the thread mail is sent from so that no request waits for it. */
@Configuration(proxyBeanMethods = false)
@EnableConfigurationProperties(MailProperties.class)
public class MailConfiguration {

	private static final Logger log = LoggerFactory.getLogger(MailConfiguration.class);

	@Bean
	Mailer mailer(MailProperties properties, Environment environment) {
		if (properties.configured()) {
			return new BrevoMailer(RestClient.builder(), properties);
		}
		boolean production = Arrays.asList(environment.getActiveProfiles()).contains("prod");
		if (production) {
			log.warn("BREVO_API_KEY is not set: password reset emails will not be sent");
		}
		return new LoggingMailer(production);
	}

	/** One thread, created when first needed: the service sends a few emails a day. */
	@Bean(destroyMethod = "shutdown")
	ExecutorService mailExecutor() {
		return Executors.newSingleThreadExecutor(Thread.ofVirtual().name("mail").factory());
	}

	/** Sends without making the caller wait, and only logs a failure. */
	@Bean
	MailSender mailSender(Mailer mailer, @Qualifier("mailExecutor") Executor mailExecutor) {
		return new MailSender(mailer, mailExecutor);
	}

}
